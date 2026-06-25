<?php
declare(strict_types=1);

namespace App\Http;

use App\Database\Connection;
use App\Repository\AppStateRepository;
use App\Repository\UserRepository;
use App\Service\AuthService;
use App\Support\JsonResponse;
use Throwable;

final class ApiController
{
    private array $config;
    private AppStateRepository $states;
    private UserRepository $users;
    private AuthService $auth;

    public function __construct(array $container)
    {
        $this->config = $container['config'] ?? [];
        $pdo = Connection::make($this->config);
        $this->states = new AppStateRepository($pdo);
        $this->users = new UserRepository($pdo);
        $this->auth = new AuthService($this->users, $this->states);
    }

    public function handle(): void
    {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            JsonResponse::send(['ok' => false, 'error' => 'Metodo nao permitido.'], 405);
        }

        try {
            $input = $this->readInput();
            $action = (string) ($input['action'] ?? '');

            match ($action) {
                'load' => $this->load(),
                'save' => $this->save($input),
                'login' => $this->login($input),
                'logout' => $this->logout(),
                'me' => $this->me(),
                'users.list' => $this->listUsers(),
                'users.upsert_teacher' => $this->upsertTeacherUser($input),
                'users.change_password' => $this->changePassword($input),
                'users.prevent_duplicate_admin' => $this->preventDuplicateAdmin(),
                default => JsonResponse::send(['ok' => false, 'error' => 'Acao desconhecida.'], 400),
            };
        } catch (Throwable $exception) {
            error_log('[EWK API] ' . $exception->getMessage());
            JsonResponse::send([
                'ok' => false,
                'error' => $exception->getMessage(),
            ], max(400, min(599, (int) $exception->getCode() ?: 500)));
        }
    }

    private function readInput(): array
    {
        $raw = file_get_contents('php://input') ?: '';
        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : [];
    }

    private function load(): void
    {
        JsonResponse::send(['ok' => true, 'state' => $this->states->loadState()]);
    }

    private function save(array $input): void
    {
        if (($this->config['security']['require_login_for_state_write'] ?? false) && !$this->auth->currentUser()) {
            JsonResponse::send(['ok' => false, 'error' => 'Login obrigatorio.'], 401);
        }

        $state = $input['state'] ?? null;
        if (!is_array($state)) {
            JsonResponse::send(['ok' => false, 'error' => 'Estado ausente ou invalido.'], 422);
        }

        $actor = $this->auth->currentUser()['name'] ?? null;
        $this->states->saveState($state, $actor);
        JsonResponse::send(['ok' => true, 'saved' => true]);
    }

    private function login(array $input): void
    {
        $user = $this->auth->login((string) ($input['username'] ?? ''), (string) ($input['password'] ?? ''));
        if (!$user) {
            JsonResponse::send(['ok' => false, 'error' => 'Usuario ou senha invalidos.'], 401);
        }
        JsonResponse::send(['ok' => true, 'user' => $user]);
    }

    private function requireAdmin(): ?array
    {
        $user = $this->auth->currentUser();
        if (!$user || ($user['role'] ?? '') !== 'admin') {
            JsonResponse::send(['ok' => false, 'error' => 'Acesso restrito ao administrador.'], 403);
            return null;
        }
        return $user;
    }

    private function listUsers(): void
    {
        if (!$this->requireAdmin()) return;
        JsonResponse::send(['ok' => true, 'users' => array_map(fn($row) => $this->users->publicUser($row), $this->users->listSafe())]);
    }

    private function upsertTeacherUser(array $input): void
    {
        $actor = $this->requireAdmin();
        if (!$actor) return;

        $teacherId = (string) ($input['teacherId'] ?? '');
        $name = (string) ($input['name'] ?? '');
        $username = (string) ($input['username'] ?? '');
        $role = (string) ($input['role'] ?? 'teacher');
        $status = (string) ($input['status'] ?? 'active');
        $password = array_key_exists('password', $input) ? (string) $input['password'] : null;

        // Prevenir duplicacao de admin
        if ($role === 'admin') {
            $existingAdmins = $this->users->listSafe();
            $adminCount = count(array_filter($existingAdmins, fn($u) => $u['role'] === 'admin' && $u['status'] === 'active'));
            if ($adminCount > 0) {
                // Se ja existe admin, so permite atualizar o existente, nao criar novo
                $existingAdmin = array_values(array_filter($existingAdmins, fn($u) => $u['role'] === 'admin'))[0] ?? null;
                if ($existingAdmin && $existingAdmin['teacher_id'] !== $teacherId) {
                    JsonResponse::send(['ok' => false, 'error' => 'Ja existe um administrador no sistema. Use o existente ou altere o atual.'], 422);
                    return;
                }
            }
        }

        $row = $this->users->upsertForTeacher($teacherId, $name, $username, $role, $status, $password);
        $this->states->audit('users.upsert_teacher', $actor['name'] ?? null);
        JsonResponse::send(['ok' => true, 'user' => $this->users->publicUser($row)]);
    }

    private function changePassword(array $input): void
    {
        $current = $this->auth->currentUser();
        if (!$current) {
            JsonResponse::send(['ok' => false, 'error' => 'Login obrigatorio.'], 401);
            return;
        }

        $teacherId = (string) ($input['teacherId'] ?? '');
        $password = (string) ($input['password'] ?? '');

        if (($current['role'] ?? '') !== 'admin' && $teacherId !== (string) ($current['teacherId'] ?? '')) {
            JsonResponse::send(['ok' => false, 'error' => 'Permissao negada.'], 403);
            return;
        }

        $this->users->changePasswordByTeacherId($teacherId, $password);
        $this->states->audit('users.change_password', $current['name'] ?? null);
        JsonResponse::send(['ok' => true]);
    }

    private function preventDuplicateAdmin(): void
    {
        $current = $this->auth->currentUser();
        if (!$current) {
            JsonResponse::send(['ok' => false, 'error' => 'Login obrigatorio.'], 401);
            return;
        }
        $allUsers = $this->users->listSafe();
        $admins = array_filter($allUsers, fn($u) => $u['role'] === 'admin' && $u['status'] === 'active');
        JsonResponse::send(['ok' => true, 'adminCount' => count($admins), 'hasDuplicate' => count($admins) > 1]);
    }

    private function logout(): void
    {
        $this->auth->logout();
        JsonResponse::send(['ok' => true]);
    }

    private function me(): void
    {
        JsonResponse::send(['ok' => true, 'user' => $this->auth->currentUser()]);
    }
}