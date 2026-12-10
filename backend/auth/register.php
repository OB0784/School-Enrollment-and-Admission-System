<?php
/**
 * Public staff registration request
 * POST /auth/register.php
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db_connect.php';

$input = get_json_input();
$fullName = preg_replace('/\s+/u', ' ', trim((string)($input['full_name'] ?? '')));
$username = strtolower(trim((string)($input['username'] ?? '')));
$email = strtolower(trim((string)($input['email'] ?? '')));
$password = $input['password'] ?? '';
$confirmPassword = $input['confirm_password'] ?? '';
$errors = [];

if ($fullName === '' || !preg_match('/^[\pL\pM][\pL\pM\s\'.-]{1,98}[\pL\pM.]$/u', $fullName)) {
    $errors['full_name'] = 'Enter a full name of 3-100 characters using letters, spaces, apostrophes, periods, or hyphens.';
}
if (!preg_match('/^(?![._-])[A-Za-z0-9._-]{3,50}(?<![._-])$/', $username)) {
    $errors['username'] = 'Username must be 3-50 characters and start/end with a letter or number.';
}
if (strlen($email) > 100 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    $errors['email'] = 'Enter a valid email address of no more than 100 characters.';
}
if (!is_string($password) || strlen($password) < 10 || strlen($password) > 72) {
    $errors['password'] = 'Password must be 10-72 characters.';
} elseif (
    !preg_match('/[a-z]/', $password) ||
    !preg_match('/[A-Z]/', $password) ||
    !preg_match('/[0-9]/', $password) ||
    !preg_match('/[^A-Za-z0-9]/', $password)
) {
    $errors['password'] = 'Password must include uppercase, lowercase, number, and symbol characters.';
}
if (!is_string($confirmPassword) || !hash_equals((string)$password, (string)$confirmPassword)) {
    $errors['confirm_password'] = 'The passwords do not match.';
}

if ($errors !== []) {
    send_error('Registration details are invalid. Correct the highlighted fields.', 422, $errors);
}

try {
    $stmt = $pdo->prepare("
        INSERT INTO users (full_name, username, email, password_hash, role, is_active)
        VALUES (:full_name, :username, :email, :password_hash, 'Admissions Officer', 0)
    ");
    $stmt->execute([
        ':full_name' => $fullName,
        ':username' => $username,
        ':email' => $email,
        ':password_hash' => password_hash($password, PASSWORD_DEFAULT),
    ]);

    send_response(201, [], 'Registration submitted. An administrator must approve your account before you can sign in.');
} catch (PDOException $e) {
    if ($e->getCode() === '23000') {
        send_error('That username or email address is already registered.', 409);
    }
    error_log('Staff registration failed: ' . $e->getMessage());
    send_error('Unable to submit the registration request. Please try again later.', 500);
}
