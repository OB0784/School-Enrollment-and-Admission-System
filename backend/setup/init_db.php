<?php
/**
 * Database Diagnostic & Initialization Helper
 * GET /setup/init_db.php
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db_connect.php';

try {
    $tables = [
        'users', 'auth_sessions', 'terms', 'classes', 'intakes', 'intake_vacancies',
        'applicants', 'applicant_parents', 'application_documents',
        'entrance_assessments', 'admission_offers', 'admission_payments',
        'enrolled_students', 'waiting_list', 'audit_log', 'password_reset_tokens'
    ];
    $databaseName = (string)$pdo->query('SELECT DATABASE()')->fetchColumn();

    $statusReport = [];
    $allPresent = true;

    foreach ($tables as $t) {
        $stmt = $pdo->prepare("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = :tbl");
        $stmt->execute([':tbl' => $t]);
        $exists = (int)$stmt->fetchColumn() > 0;
        
        $rowCount = 0;
        if ($exists) {
            $countStmt = $pdo->query("SELECT COUNT(*) FROM `{$t}`");
            $rowCount = (int)$countStmt->fetchColumn();
        } else {
            $allPresent = false;
        }

        $statusReport[$t] = [
            'exists'    => $exists,
            'row_count' => $rowCount
        ];
    }

    send_response(200, [
        'status'         => $allPresent ? 'HEALTHY' : 'INCOMPLETE',
        'database_name'  => $databaseName,
        'server_time'    => date('Y-m-d H:i:s'),
        'tables_count'   => count($tables),
        'table_details'  => $statusReport
    ], 'Database diagnostic completed');

} catch (Exception $e) {
    send_error('Database diagnostic failed: ' . $e->getMessage(), 500);
}
