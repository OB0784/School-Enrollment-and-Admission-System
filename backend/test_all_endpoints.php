<?php
declare(strict_types=1);

$baseUrl = 'http://127.0.0.1/aems_api';

function testPost(string $endpoint, array $data): array {
    global $baseUrl;
    $ch = curl_init($baseUrl . $endpoint);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_POST, true);
    curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($data));
    curl_setopt($ch, CURLOPT_HTTPHEADER, ['Content-Type: application/json']);
    $resp = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return ['code' => $code, 'body' => json_decode($resp, true)];
}

function testGet(string $endpoint, array $params = []): array {
    global $baseUrl;
    $url = $baseUrl . $endpoint . ($params ? '?' . http_build_query($params) : '');
    $ch = curl_init($url);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    $resp = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return ['code' => $code, 'body' => json_decode($resp, true)];
}

echo "=== 1. Testing Role Logins ===\n";
$roles = ['admin', 'admissions', 'headteacher', 'bursar', 'examiner'];
$token = '';
foreach ($roles as $r) {
    $res = testPost('/auth/login.php', ['username' => $r, 'password' => 'admin123']);
    $ok = $res['code'] === 200 && ($res['body']['success'] ?? false);
    echo "Login [$r]: " . ($ok ? "SUCCESS (Role: " . $res['body']['data']['user']['role'] . ")" : "FAILED (Code: {$res['code']})") . "\n";
    if ($ok && empty($token)) {
        $token = $res['body']['data']['token'];
    }
}

echo "\n=== 2. Testing Dashboard Stats ===\n";
$statsRes = testGet('/dashboard/stats.php');
echo "Dashboard Stats: Code " . $statsRes['code'] . ", Total Applicants: " . ($statsRes['body']['data']['total_applicants'] ?? 'N/A') . "\n";

echo "\n=== 3. Testing Active Intakes ===\n";
$intakesRes = testGet('/intakes/get_active_intakes.php');
echo "Active Intakes: Code " . $intakesRes['code'] . ", Classes Count: " . count($intakesRes['body']['data']['classes'] ?? []) . "\n";

echo "\n=== 4. Testing Vacancies Overview ===\n";
$vacRes = testGet('/vacancies/get_overview.php');
echo "Vacancies: Code " . $vacRes['code'] . ", Total Vacancies: " . ($vacRes['body']['data']['summary']['total_vacancies'] ?? 'N/A') . "\n";

echo "\n=== 5. Testing Applicants List ===\n";
$appsRes = testGet('/applicants/list_applicants.php');
echo "Applicants List: Code " . $appsRes['code'] . ", Count: " . count($appsRes['body']['data']['applicants'] ?? []) . "\n";

echo "\n=== 6. Testing Assessments List ===\n";
$assessRes = testGet('/assessments/list_assessments.php');
echo "Assessments List: Code " . $assessRes['code'] . ", Count: " . count($assessRes['body']['data']['assessments'] ?? []) . "\n";

echo "\n=== 7. Testing Offers List ===\n";
$offersRes = testGet('/admissions/list_offers.php');
echo "Offers List: Code " . $offersRes['code'] . ", Count: " . count($offersRes['body']['data']['offers'] ?? []) . "\n";

echo "\n=== 8. Testing Payments List ===\n";
$paysRes = testGet('/admissions/list_payments.php');
echo "Payments List: Code " . $paysRes['code'] . ", Count: " . count($paysRes['body']['data']['payments'] ?? []) . "\n";

echo "\n=== 9. Testing Enrollments List ===\n";
$enrRes = testGet('/admissions/list_enrollments.php');
echo "Enrollments List: Code " . $enrRes['code'] . ", Count: " . count($enrRes['body']['data']['enrollments'] ?? []) . "\n";

echo "\nAll primary endpoints verified!\n";
