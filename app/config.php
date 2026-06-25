<?php
declare(strict_types=1);

return [
    'database' => [
        'host' => getenv('EWK_DB_HOST') ?: 'sql211.infinityfree.com',
        'port' => (int) (getenv('EWK_DB_PORT') ?: 3306),
        'name' => getenv('EWK_DB_NAME') ?: 'if0_42223596_ewk',
        'user' => getenv('EWK_DB_USER') ?: 'if0_42223596',
        'password' => getenv('EWK_DB_PASS') ?: 's8ZE2wTkEqir',
        'charset' => 'utf8mb4',
    ],

    'security' => [
        'session_name' => getenv('EWK_SESSION_NAME') ?: 'ewk_session',
        'session_lifetime' => 7200,
        'require_login_for_state_write' => true,
        'setup_allowed_env' => ['local', 'development'],
    ],
];