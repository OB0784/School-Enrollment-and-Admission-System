<?php
/**
 * Upload Application Document Endpoint
 * POST /documents/upload.php (multipart/form-data)
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db_connect.php';

$applicantId = !empty($_POST['applicant_id']) ? (int)$_POST['applicant_id'] : 0;
$documentType= trim($_POST['document_type'] ?? '');
$userId      = !empty($_POST['user_id']) ? (int)$_POST['user_id'] : null;

$allowedTypes = [
    'Birth Certificate',
    'Previous Report Card',
    'Passport Photo',
    'Immunization Card',
    'Transfer Letter'
];

$errors = [];
if ($applicantId <= 0) $errors['applicant_id'] = 'Valid applicant_id is required';
if (!in_array($documentType, $allowedTypes, true)) {
    $errors['document_type'] = 'Document type must be one of: ' . implode(', ', $allowedTypes);
}

// Check uploaded file
$fileKey = isset($_FILES['file']) ? 'file' : (isset($_FILES['document']) ? 'document' : null);
if (!$fileKey || empty($_FILES[$fileKey]['name'])) {
    $errors['file'] = 'Please upload a file';
}

if (!empty($errors)) {
    send_error('Validation failed', 422, $errors);
}

$uploadedFile = $_FILES[$fileKey];

// Check upload error
if ($uploadedFile['error'] !== UPLOAD_ERR_OK) {
    send_error('Upload error code: ' . $uploadedFile['error'], 400);
}

// Validate file extension
$extension = strtolower(pathinfo($uploadedFile['name'], PATHINFO_EXTENSION));
$allowedExts = ['jpg', 'jpeg', 'png', 'webp', 'pdf', 'doc', 'docx'];
if (!in_array($extension, $allowedExts, true)) {
    send_error('Invalid file extension. Allowed: jpg, jpeg, png, webp, pdf, doc, docx', 400);
}

// Validate file size (max 10MB)
if ($uploadedFile['size'] > 10 * 1024 * 1024) {
    send_error('File size exceeds the 10MB limit', 400);
}

try {
    // Verify applicant
    $checkApp = $pdo->prepare("SELECT applicant_id FROM applicants WHERE applicant_id = :id");
    $checkApp->execute([':id' => $applicantId]);
    if (!$checkApp->fetch()) {
        send_error('Applicant not found', 404);
    }

    $uploadDir = __DIR__ . '/../uploads/documents/';
    if (!is_dir($uploadDir)) {
        mkdir($uploadDir, 0777, true);
    }

    $safeType = preg_replace('/[^a-zA-Z0-9]/', '_', strtolower($documentType));
    $filename = "app_{$applicantId}_{$safeType}_" . time() . '_' . random_int(100, 999) . '.' . $extension;
    $targetPath = $uploadDir . $filename;
    $relativePath = 'uploads/documents/' . $filename;

    if (!move_uploaded_file($uploadedFile['tmp_name'], $targetPath)) {
        send_error('Failed to save uploaded file to disk', 500);
    }

    // Insert into application_documents
    $stmt = $pdo->prepare("
        INSERT INTO application_documents (
            applicant_id,
            document_type,
            file_path,
            verification_status
        ) VALUES (
            :applicant_id,
            :document_type,
            :file_path,
            'Pending'
        )
    ");
    $stmt->execute([
        ':applicant_id'   => $applicantId,
        ':document_type'  => $documentType,
        ':file_path'      => $relativePath
    ]);

    $documentId = (int)$pdo->lastInsertId();

    // Log audit
    log_audit($pdo, $userId, 'INSERT', 'application_documents', $documentId, [
        'applicant_id' => $applicantId,
        'document_type'=> $documentType,
        'file_path'    => $relativePath
    ]);

    send_response(201, [
        'document_id'        => $documentId,
        'applicant_id'       => $applicantId,
        'document_type'      => $documentType,
        'file_path'          => $relativePath,
        'verification_status'=> 'Pending',
        'file_name'          => $uploadedFile['name']
    ], 'Document uploaded successfully');

} catch (Exception $e) {
    send_error('Failed to process document upload: ' . $e->getMessage(), 500);
}
