<?php
/**
 * Issue Admission Offer Letter Endpoint
 * POST /admissions/issue_offer.php
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db_connect.php';

$input = get_json_input();

$applicantId = !empty($input['applicant_id']) ? (int)$input['applicant_id'] : 0;
$classId     = !empty($input['class_id']) ? (int)$input['class_id'] : 0;
$offerDate   = !empty($input['offer_date']) ? trim($input['offer_date']) : date('Y-m-d');
$expiryDate  = !empty($input['expiry_date']) ? trim($input['expiry_date']) : date('Y-m-d', strtotime('+14 days'));
$offerRef    = trim($input['offer_letter_ref'] ?? '');
$userId      = !empty($input['user_id']) ? (int)$input['user_id'] : null;

if ($applicantId <= 0) {
    send_error('Valid applicant_id is required', 422);
}

try {
    $pdo->beginTransaction();

    // Verify applicant
    $stmt = $pdo->prepare("
        SELECT a.applicant_id, a.application_no, a.applied_class_id, a.first_name, a.last_name, a.intake_id, c.school_level
        FROM applicants a
        JOIN classes c ON a.applied_class_id = c.class_id
        WHERE a.applicant_id = :id
    ");
    $stmt->execute([':id' => $applicantId]);
    $applicant = $stmt->fetch();

    if (!$applicant) {
        send_error('Applicant not found', 404);
    }

    if ($classId <= 0) {
        $classId = (int)$applicant['applied_class_id'];
    }

    // Auto-generate offer letter ref if not provided: OFFER-YYYY-[PRI/SEC/NUR]-XXXXX
    if (empty($offerRef)) {
        $year = date('Y');
        $lvlPrefix = strtoupper(substr($applicant['school_level'] ?? 'PRI', 0, 3));
        $randSeq = str_pad((string)random_int(100, 99999), 5, '0', STR_PAD_LEFT);
        $offerRef = "OFFER-{$year}-{$lvlPrefix}-{$randSeq}";
    }

    // Check if offer already issued for this applicant
    $existingOffer = $pdo->prepare("SELECT offer_id FROM admission_offers WHERE applicant_id = :id AND acceptance_status IN ('Pending','Accepted')");
    $existingOffer->execute([':id' => $applicantId]);
    if ($existingOffer->fetch()) {
        send_error('An active admission offer has already been issued for this applicant.', 409);
    }

    // Insert offer
    $insertOffer = $pdo->prepare("
        INSERT INTO admission_offers (
            applicant_id,
            class_id,
            offer_date,
            expiry_date,
            offer_letter_ref,
            acceptance_status
        ) VALUES (
            :applicant_id,
            :class_id,
            :offer_date,
            :expiry_date,
            :offer_letter_ref,
            'Pending'
        )
    ");
    $insertOffer->execute([
        ':applicant_id'      => $applicantId,
        ':class_id'          => $classId,
        ':offer_date'        => $offerDate,
        ':expiry_date'       => $expiryDate,
        ':offer_letter_ref'  => $offerRef
    ]);

    $offerId = (int)$pdo->lastInsertId();

    // Update applicant status to Offered
    $updateApp = $pdo->prepare("UPDATE applicants SET application_status = 'Offered' WHERE applicant_id = :id");
    $updateApp->execute([':id' => $applicantId]);

    // Log audit
    log_audit($pdo, $userId, 'INSERT', 'admission_offers', $offerId, [
        'applicant_id'     => $applicantId,
        'offer_letter_ref' => $offerRef,
        'class_id'         => $classId,
        'expiry_date'      => $expiryDate
    ]);

    $pdo->commit();

    send_response(201, [
        'offer_id'         => $offerId,
        'applicant_id'     => $applicantId,
        'class_id'         => $classId,
        'offer_date'       => $offerDate,
        'expiry_date'      => $expiryDate,
        'offer_letter_ref' => $offerRef,
        'acceptance_status'=> 'Pending'
    ], "Admission offer letter {$offerRef} issued successfully");

} catch (Exception $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    send_error('Failed to issue offer: ' . $e->getMessage(), 500);
}
