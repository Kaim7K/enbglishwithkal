<?php
declare(strict_types=1);

namespace App\Repository;

use PDO;

final class UserRepository
{
    private static bool $schemaEnsured = false;

    public function __construct(private readonly PDO $pdo)
    {
        if (!self::$schemaEnsured) {
            $this->ensureSchema();
            self::$schemaEnsured = true;
        }
    }

    private function ensureSchema(): void
    {
        $this->pdo->exec(<<<SQL
CREATE TABLE IF NOT EXISTS ewk_users (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    teacher_id VARCHAR(80) NULL,
    name VARCHAR(160) NOT NULL,
    username VARCHAR(80) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('admin','teacher') NOT NULL DEFAULT 'teacher',
    status ENUM('active','inactive') NOT NULL DEFAULT 'active',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_ewk_users_username (username),
    UNIQUE KEY uq_ewk_users_teacher_id (teacher_id),
    INDEX idx_ewk_users_role_status (role, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
SQL);
    }

    public function findActiveById(int $id): ?array
    {
        $stmt = $this->pdo->prepare("SELECT * FROM ewk_users WHERE id = :id AND status = 'active' LIMIT 1");
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch();
        return is_array($row) ? $row : null;
    }

    public function findActiveByUsername(string $username): ?array
    {
        $stmt = $this->pdo->prepare("SELECT * FROM ewk_users WHERE LOWER(username) = LOWER(:username) AND status = 'active' LIMIT 1");
        $stmt->execute(['username' => trim($username)]);
        $row = $stmt->fetch();
        return is_array($row) ? $row : null;
    }

    public function findByTeacherId(string $teacherId): ?array
    {
        $stmt = $this->pdo->prepare('SELECT * FROM ewk_users WHERE teacher_id = :teacher_id LIMIT 1');
        $stmt->execute(['teacher_id' => $teacherId]);
        $row = $stmt->fetch();
        return is_array($row) ? $row : null;
    }

    public function listSafe(): array
    {
        $stmt = $this->pdo->query("SELECT id, teacher_id, name, username, role, status, created_at, updated_at FROM ewk_users ORDER BY name ASC");
        $rows = $stmt->fetchAll();
        return is_array($rows) ? $rows : [];
    }

    public function upsertForTeacher(string $teacherId, string $name, string $username, string $role, string $status = 'active', ?string $plainPassword = null): array
    {
        $teacherId = trim($teacherId);
        $name = trim($name) ?: 'Professor';
        $username = strtolower(trim($username));
        $role = $role === 'admin' ? 'admin' : 'teacher';
        $status = $status === 'inactive' ? 'inactive' : 'active';

        if ($teacherId === '') {
            throw new \InvalidArgumentException('teacher_id obrigatorio.', 422);
        }
        if ($username === '') {
            throw new \InvalidArgumentException('Usuario obrigatorio.', 422);
        }

        $existing = $this->findByTeacherId($teacherId);
        if ($existing) {
            if ($plainPassword !== null && $plainPassword !== '') {
                $stmt = $this->pdo->prepare('UPDATE ewk_users SET name=:name, username=:username, role=:role, status=:status, password_hash=:password_hash WHERE teacher_id=:teacher_id');
                $stmt->execute([
                    'name' => $name,
                    'username' => $username,
                    'role' => $role,
                    'status' => $status,
                    'password_hash' => password_hash($plainPassword, PASSWORD_DEFAULT),
                    'teacher_id' => $teacherId,
                ]);
            } else {
                $stmt = $this->pdo->prepare('UPDATE ewk_users SET name=:name, username=:username, role=:role, status=:status WHERE teacher_id=:teacher_id');
                $stmt->execute([
                    'name' => $name,
                    'username' => $username,
                    'role' => $role,
                    'status' => $status,
                    'teacher_id' => $teacherId,
                ]);
            }
        } else {
            if ($plainPassword === null || $plainPassword === '') {
                throw new \InvalidArgumentException('Senha obrigatoria para criar novo usuario.', 422);
            }
            $stmt = $this->pdo->prepare('INSERT INTO ewk_users (teacher_id, name, username, password_hash, role, status) VALUES (:teacher_id, :name, :username, :password_hash, :role, :status)');
            $stmt->execute([
                'teacher_id' => $teacherId,
                'name' => $name,
                'username' => $username,
                'password_hash' => password_hash($plainPassword, PASSWORD_DEFAULT),
                'role' => $role,
                'status' => $status,
            ]);
        }

        return $this->findByTeacherId($teacherId) ?: [];
    }

    public function changePassword(int $id, string $plainPassword): void
    {
        if (strlen($plainPassword) < 6) {
            throw new \InvalidArgumentException('A senha precisa ter pelo menos 6 caracteres.', 422);
        }
        $stmt = $this->pdo->prepare('UPDATE ewk_users SET password_hash = :password_hash WHERE id = :id');
        $stmt->execute(['password_hash' => password_hash($plainPassword, PASSWORD_DEFAULT), 'id' => $id]);
    }

    public function changePasswordByTeacherId(string $teacherId, string $plainPassword): void
    {
        $user = $this->findByTeacherId($teacherId);
        if (!$user) {
            throw new \RuntimeException('Usuario vinculado ao professor nao encontrado.', 404);
        }
        $this->changePassword((int) $user['id'], $plainPassword);
    }

    public function publicUser(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'teacherId' => (string) ($row['teacher_id'] ?? ''),
            'name' => (string) ($row['name'] ?? ''),
            'username' => (string) ($row['username'] ?? ''),
            'role' => (string) ($row['role'] ?? 'teacher'),
            'status' => (string) ($row['status'] ?? 'active'),
        ];
    }
}