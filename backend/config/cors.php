<?php
/**
 * Global CORS Handler & API Utility Helpers
 * School Admission and Enrollment Management System (AEMS)
 */

declare(strict_types=1);

// Set CORS headers for all incoming requests (including LAN IP access from Expo Go)
$origin = $_SERVER['HTTP_ORIGIN'] ?? '*';
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, X-Auth-Token");
header("Access-Control-Max-Age: 86400");
header("Content-Type: application/json; charset=UTF-8");

// Handle preflight OPTIONS request immediately
if (isset($_SERVER['REQUEST_METHOD']) && strtoupper($_SERVER['REQUEST_METHOD']) === 'OPTIONS') {
    http_response_code(200);
    exit;
}

/**
 * Helper to retrieve JSON payload from raw body or $_POST
 */
function get_json_input(): array {
    $raw = file_get_contents('php://input');
    if (!empty($raw)) {
        $decoded = json_decode($raw, true);
        if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
            return $decoded;
        }
    }
    return !empty($_POST) ? $_POST : [];
}

/**
 * Send standard successful JSON response
 */
function send_response(int $statusCode, array $data = [], string $message = ''): void {
    http_response_code($statusCode);
    echo json_encode([
        'success' => true,
        'message' => $message,
        'data'    => $data,
        'timestamp' => date('c')
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

/**
 * Send standard error JSON response
 */
function send_error(string $message, int $statusCode = 400, array $errors = []): void {
    http_response_code($statusCode);
    echo json_encode([
        'success' => false,
        'message' => $message,
        'errors'  => $errors,
        'timestamp' => date('c')
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

/**
 * Helper to record actions into audit_log table
 */
function log_audit(PDO $pdo, ?int $userId, string $actionType, string $tableAffected, ?int $recordId = null, array $details = []): void {
    try {
        $stmt = $pdo->prepare("
            INSERT INTO audit_log (user_id, action_type, table_affected, record_id, details_json) 
            VALUES (:user_id, :action_type, :table_affected, :record_id, :details_json)
        ");
        $stmt->execute([
            ':user_id'        => $userId,
            ':action_type'    => $actionType,
            ':table_affected' => $tableAffected,
            ':record_id'      => $recordId,
            ':details_json'   => json_encode($details, JSON_UNESCAPED_UNICODE)
        ]);
    } catch (Exception $e) {
        // Silently continue or error log so audit failure doesn't break primary transaction
        error_log("Audit log failed: " . $e->getMessage());
    }
}
