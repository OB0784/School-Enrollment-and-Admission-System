<?php
/**
 * Submit New Application (Transactional: applicants + applicant_parents)
 * POST /applicants/submit_application.php
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db_connect.php';

$input = get_json_input();

// Validate required applicant fields
$intakeId      = !empty($input['intake_id']) ? (int)$input['intake_id'] : 0;
$appliedClassId= !empty($input['applied_class_id']) ? (int)$input['applied_class_id'] : 0;
$firstName     = trim($input['first_name'] ?? '');
$lastName      = trim($input['last_name'] ?? '');
$otherNames    = trim($input['other_names'] ?? '');
$dateOfBirth   = trim($input['date_of_birth'] ?? '');
$gender        = trim($input['gender'] ?? '');
$previousSchool= trim($input['previous_school'] ?? '');
$parents       = $input['parents'] ?? [];
$userId        = !empty($input['user_id']) ? (int)$input['user_id'] : null;

// Validation rules
$errors = [];
if ($intakeId <= 0) $errors['intake_id'] = 'Valid intake ID is required';
if ($appliedClassId <= 0) $errors['applied_class_id'] = 'Valid applied class ID is required';
if (empty($firstName)) $errors['first_name'] = 'First name is required';
if (empty($lastName)) $errors['last_name'] = 'Last name is required';
if (empty($dateOfBirth) || !strtotime($dateOfBirth)) $errors['date_of_birth'] = 'Valid date of birth (YYYY-MM-DD) is required';
if (!in_array($gender, ['Male', 'Female'])) $errors['gender'] = 'Gender must be Male or Female';

// Support single parent fields flattened in input if parents array not provided
if (empty($parents) && !empty($input['parent_name'])) {
    $parents = [
        [
            'relationship_type'   => $input['parent_relationship'] ?? 'Father',
            'full_name'           => trim($input['parent_name']),
            'phone_primary'       => trim($input['parent_phone'] ?? ''),
            'phone_secondary'     => trim($input['parent_phone_secondary'] ?? ''),
            'email'               => trim($input['parent_email'] ?? ''),
            'occupation'          => trim($input['parent_occupation'] ?? ''),
            'residential_address' => trim($input['parent_address'] ?? ''),
            'is_primary_contact'  => 1
        ]
    ];
}

if (empty($parents) || !is_array($parents)) {
    $errors['parents'] = 'At least one parent / guardian contact is required';
}

if (!empty($errors)) {
    send_error('Validation failed. Please correct the highlighted errors.', 422, $errors);
}

try {
    $pdo->beginTransaction();

    // 1. Generate unique application_no: APP-YYYY-XXXXX
    $year = date('Y');
    $isUnique = false;
    $applicationNo = '';
    while (!$isUnique) {
        $randNum = str_pad((string)random_int(100, 99999), 5, '0', STR_PAD_LEFT);
        $candidateNo = "APP-{$year}-{$randNum}";
        $checkStmt = $pdo->prepare("SELECT COUNT(*) FROM applicants WHERE application_no = :app_no");
        $checkStmt->execute([':app_no' => $candidateNo]);
        if ((int)$checkStmt->fetchColumn() === 0) {
            $applicationNo = $candidateNo;
            $isUnique = true;
        }
    }

    // 2. Insert into applicants
    $appStmt = $pdo->prepare("
        INSERT INTO applicants (
            application_no,
            intake_id,
            applied_class_id,
            first_name,
            last_name,
            other_names,
            date_of_birth,
            gender,
            previous_school,
            application_status
        ) VALUES (
            :application_no,
            :intake_id,
            :applied_class_id,
            :first_name,
            :last_name,
            :other_names,
            :date_of_birth,
            :gender,
            :previous_school,
            'Submitted'
        )
    ");
    $appStmt->execute([
        ':application_no'   => $applicationNo,
        ':intake_id'        => $intakeId,
        ':applied_class_id' => $appliedClassId,
        ':first_name'       => $firstName,
        ':last_name'        => $lastName,
        ':other_names'      => !empty($otherNames) ? $otherNames : null,
        ':date_of_birth'    => $dateOfBirth,
        ':gender'           => $gender,
        ':previous_school'  => !empty($previousSchool) ? $previousSchool : null
    ]);

    $applicantId = (int)$pdo->lastInsertId();

    // 3. Insert into applicant_parents
    $parentStmt = $pdo->prepare("
        INSERT INTO applicant_parents (
            applicant_id,
            relationship_type,
            full_name,
            phone_primary,
            phone_secondary,
            email,
            occupation,
            residential_address,
            is_primary_contact
        ) VALUES (
            :applicant_id,
            :relationship_type,
            :full_name,
            :phone_primary,
            :phone_secondary,
            :email,
            :occupation,
            :residential_address,
            :is_primary_contact
        )
    ");

    $hasPrimary = false;
    foreach ($parents as $idx => $p) {
        $fullName = trim($p['full_name'] ?? '');
        $phonePrimary = trim($p['phone_primary'] ?? '');
        if (empty($fullName) || empty($phonePrimary)) {
            continue;
        }

        $rel = $p['relationship_type'] ?? 'Guardian';
        if (!in_array($rel, ['Father', 'Mother', 'Guardian', 'Sponsor'])) {
            $rel = 'Guardian';
        }

        $isPrimary = !empty($p['is_primary_contact']) ? 1 : ($idx === 0 && !$hasPrimary ? 1 : 0);
        if ($isPrimary) $hasPrimary = true;

        $parentStmt->execute([
            ':applicant_id'        => $applicantId,
            ':relationship_type'   => $rel,
            ':full_name'           => $fullName,
            ':phone_primary'       => $phonePrimary,
            ':phone_secondary'     => !empty($p['phone_secondary']) ? trim($p['phone_secondary']) : null,
            ':email'               => !empty($p['email']) ? trim($p['email']) : null,
            ':occupation'          => !empty($p['occupation']) ? trim($p['occupation']) : null,
            ':residential_address' => !empty($p['residential_address']) ? trim($p['residential_address']) : null,
            ':is_primary_contact'  => $isPrimary
        ]);
    }

    // 4. Log Audit
    log_audit($pdo, $userId, 'INSERT', 'applicants', $applicantId, [
        'application_no'   => $applicationNo,
        'applicant_name'   => "{$firstName} {$lastName}",
        'applied_class_id' => $appliedClassId,
        'intake_id'        => $intakeId,
        'action'           => 'APPLICATION_SUBMITTED'
    ]);

    $pdo->commit();

    send_response(201, [
        'applicant_id'    => $applicantId,
        'application_no'  => $applicationNo,
        'first_name'      => $firstName,
        'last_name'       => $lastName,
        'application_status' => 'Submitted'
    ], "Application {$applicationNo} submitted successfully!");

} catch (Exception $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    send_error('Failed to submit application: ' . $e->getMessage(), 500);
}
