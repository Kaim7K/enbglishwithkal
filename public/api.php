<?php
declare(strict_types=1);

require __DIR__ . '/../app/bootstrap.php';

use App\Http\ApiController;
use App\Support\JsonResponse;

try {
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
        if (!str_contains($contentType, 'application/json')) {
            JsonResponse::send(['ok' => false, 'error' => 'Content-Type deve ser application/json'], 400);
        }
    }

    $controller = new ApiController($container);
    $controller->handle();
} catch (\Throwable $exception) {
    error_log('[EWK API ERROR] ' . $exception->getMessage());
    $status = $exception->getCode() >= 400 && $exception->getCode() < 600 
        ? $exception->getCode() 
        : 500;
    JsonResponse::send([
        'ok' => false,
        'error' => 'Erro interno no servidor.',
        'debug' => (getenv('APP_ENV') === 'development') ? $exception->getMessage() : null,
    ], $status);
}