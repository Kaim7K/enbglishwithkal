<?php
declare(strict_types=1);

namespace App\Repository;

use PDO;

final class AppStateRepository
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
CREATE TABLE IF NOT EXISTS ewk_app_state (
    id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
    state_json LONGTEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
SQL);

        $this->pdo->exec(<<<SQL
CREATE TABLE IF NOT EXISTS ewk_audit_log (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    action VARCHAR(80) NOT NULL,
    actor VARCHAR(160) NULL,
    ip_address VARCHAR(64) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_ewk_audit_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
SQL);
    }

    public function loadState(): ?array
    {
        $stmt = $this->pdo->prepare('SELECT state_json FROM ewk_app_state WHERE id = 1 LIMIT 1');
        $stmt->execute();
        $row = $stmt->fetch();
        if (!$row || empty($row['state_json'])) {
            return null;
        }

        $decoded = json_decode((string) $row['state_json'], true);
        return is_array($decoded) ? $decoded : null;
    }

    public function saveState(array $state, ?string $actor = null): void
    {
        $json = json_encode($state, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($json === false) {
            throw new \InvalidArgumentException('Estado invalido: nao foi possivel gerar JSON.');
        }

        $this->pdo->beginTransaction();
        try {
            $stmt = $this->pdo->prepare(<<<SQL
INSERT INTO ewk_app_state (id, state_json)
VALUES (1, :state_json)
ON DUPLICATE KEY UPDATE state_json = VALUES(state_json), updated_at = CURRENT_TIMESTAMP
SQL);
            $stmt->execute(['state_json' => $json]);
            $this->audit('state.save', $actor);
            $this->pdo->commit();
        } catch (\Throwable $exception) {
            $this->pdo->rollBack();
            throw $exception;
        }
    }

    public function audit(string $action, ?string $actor = null): void
    {
        try {
            $stmt = $this->pdo->prepare('INSERT INTO ewk_audit_log (action, actor, ip_address) VALUES (:action, :actor, :ip)');
            $stmt->execute([
                'action' => $action,
                'actor' => $actor,
                'ip' => $_SERVER['REMOTE_ADDR'] ?? null,
            ]);
        } catch (\PDOException $e) {
            error_log('[EWK AUDIT FAIL] ' . $e->getMessage());
        }
    }
}