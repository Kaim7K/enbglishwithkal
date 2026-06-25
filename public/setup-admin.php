<?php
declare(strict_types=1);

require __DIR__ . '/../app/bootstrap.php';

use App\Database\Connection;
use App\Repository\UserRepository;

$config = $container['config'] ?? [];
$allowedEnv = $config['security']['setup_allowed_env'] ?? ['local', 'development'];
$currentEnv = getenv('APP_ENV') ?: 'production';


$pdo = Connection::make($config);
$users = new UserRepository($pdo);

$message = '';
$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $name = trim($_POST['name'] ?? '');
    $username = strtolower(trim($_POST['username'] ?? ''));
    $password = $_POST['password'] ?? '';

    if ($name === '' || $username === '' || strlen($password) < 6) {
        $error = 'Preencha todos os campos. Senha minima: 6 caracteres.';
    } else {
        try {
            $teacherId = 'admin_' . bin2hex(random_bytes(4));
            $users->upsertForTeacher($teacherId, $name, $username, 'admin', 'active', $password);
            $message = 'Admin criado com sucesso. APAGUE este arquivo do servidor AGORA.';
        } catch (\Throwable $exception) {
            $error = $exception->getMessage();
        }
    }
}
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Criar Admin - English With Kal</title>
    <style>
        body{font-family:system-ui,sans-serif;max-width:420px;margin:60px auto;padding:20px;background:#f8fafc}
        .card{background:#fff;padding:28px;border-radius:20px;box-shadow:0 10px 30px rgba(0,0,0,.08)}
        h2{margin:0 0 8px;font-size:22px}
        p{color:#64748b;margin:0 0 20px}
        label{display:block;margin:14px 0 6px;font-size:13px;font-weight:600;color:#374151}
        input{width:100%;padding:12px;border:1px solid #e5e7eb;border-radius:12px;font-size:14px;box-sizing:border-box}
        button{width:100%;padding:14px;margin-top:20px;background:#2563eb;color:#fff;border:0;border-radius:12px;font-size:14px;font-weight:700;cursor:pointer}
        .msg{padding:12px;border-radius:10px;margin-bottom:16px;font-size:13px;font-weight:600}
        .msg.ok{background:#d1fae5;color:#065f46}
        .msg.err{background:#fee2e2;color:#991b1b}
    </style>
</head>
<body>
    <div class="card">
        <h2>Criar admin inicial</h2>
        <p>Seguranca: use senha forte. Depois apague este arquivo.</p>
        <?php if ($message): ?><div class="msg ok"><?= htmlspecialchars($message) ?></div><?php endif; ?>
        <?php if ($error): ?><div class="msg err"><?= htmlspecialchars($error) ?></div><?php endif; ?>
        <form method="POST">
            <label>Nome</label>
            <input type="text" name="name" required>
            <label>Usuario</label>
            <input type="text" name="username" required>
            <label>Senha</label>
            <input type="password" name="password" required minlength="6">
            <button type="submit">Criar Admin</button>
        </form>
    </div>
</body>
</html>