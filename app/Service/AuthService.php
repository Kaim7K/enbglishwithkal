<?php
declare(strict_types=1);

namespace App\Service;

use App\Repository\AppStateRepository;
use App\Repository\UserRepository;

final class AuthService
{
    public function __construct(
        private readonly UserRepository $users,
        private readonly AppStateRepository $states
    ) {
    }

    public function currentUser(): ?array
    {
        $session = $_SESSION['ewk_user'] ?? null;
        if (!$session || !is_array($session)) {
            return null;
        }

        $id = (int) ($session['id'] ?? 0);
        $row = $id > 0 ? $this->users->findActiveById($id) : null;
        if (!$row) {
            unset($_SESSION['ewk_user']);
            return null;
        }

        $user = $this->users->publicUser($row);
        $_SESSION['ewk_user'] = $user;
        return $user;
    }

    public function login(string $username, string $password): ?array
    {
        $username = trim($username);
        if ($username === '' || $password === '') {
            return null;
        }

        $row = $this->users->findActiveByUsername($username);
        if (!$row || !password_verify($password, (string) $row['password_hash'])) {
            return null;
        }

        $user = $this->users->publicUser($row);
        $_SESSION['ewk_user'] = $user;
        session_regenerate_id(true);
        $this->states->audit('auth.login', $user['name']);

        return $user;
    }

    public function logout(): void
    {
        $actor = $_SESSION['ewk_user']['name'] ?? null;
        unset($_SESSION['ewk_user']);
        $this->states->audit('auth.logout', $actor);
    }
}