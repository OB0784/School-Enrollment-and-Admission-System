<?php
/**
 * Record & Verify Admission Payment Endpoint
 * POST /admissions/record_payment.php
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db_connect.php';

$input = get_json_input();

$applicantId     = !empty($input['applicant_id']) ? (int)$input['applicant_id'] : 0;
$paymentType     = trim($input['payment_type'] ?? 'Application Fee');
$amountPaid      = isset($input['amount_paid']) ? (float)$input['amount_paid'] : 0.0;
$paymentRef      = trim($input['payment_reference'] ?? '');
$paymentMethod   = trim($input['payment_method'] ?? 'Mobile Money');
$paymentDate     = !empty($input['payment_date']) ? trim($input['payment_date']) : date('Y-m-d');
$verifiedByUserId= !empty($input['user_id']) ? (int)$input['user_id'] : (!empty($input['verified_by_user_id']) ? (int)$input['verified_by_user_id'] : null);
$verificationStatus = trim($input['verification_status'] ?? 'Confirmed');

// Validation
$errors = [];
if ($applicantId <= 0) $errors['applicant_id'] = 'Valid applicant ID is required';
if (!in_array($paymentType, ['Application Fee', 'Admission Fee', 'Tuition Deposit'])) {
    $errors['payment_type'] = 'Payment type must be Application Fee, Admission Fee, or Tuition Deposit';
}
if ($amountPaid <= 0) {
    $errors['amount_paid'] = 'Amount paid must be greater than zero';
}
if (!in_array($paymentMethod, ['Cash', 'Bank Slip', 'Mobile Money'])) {
    $errors['payment_method'] = 'Payment method must be Cash, Bank Slip, or Mobile Money';
}
if (!in_array($verificationStatus, ['Pending', 'Confirmed', 'Reversed'])) {
    $errors['verification_status'] = 'Verification status must be Pending, Confirmed, or Reversed';
}

// Generate unique payment reference if not provided
if (empty($paymentRef)) {
    $typePrefix = match($paymentType) {
        'Admission Fee'  => 'ADM',
        'Tuition Deposit'=> 'TUI',
        default          => 'APP'
    };
    $year = date('Y');
    $rand = str_pad((string)random_int(1000, 99999), 5, '0', STR_PAD_LEFT);
    $paymentRef = "TXN-{$typePrefix}-{$year}-{$rand}";
}

if (!empty($errors)) {
    send_error('Validation failed', 422, $errors);
}

try {
    $pdo->beginTransaction();

    // Verify applicant
    $checkApp = $pdo->prepare("SELECT applicant_id, application_no, first_name, last_name, application_status FROM applicants WHERE applicant_id = :id");
    $checkApp->execute([':id' => $applicantId]);
    $applicant = $checkApp->fetch();

    if (!$applicant) {
        send_error('Applicant not found', 404);
    }

    // Check duplicate reference
    $checkRef = $pdo->prepare("SELECT payment_id FROM admission_payments WHERE payment_reference = :ref");
    $checkRef->execute([':ref' => $paymentRef]);
    if ($checkRef->fetch()) {
        send_error("Payment reference '{$paymentRef}' already exists", 409);
    }

    // Insert payment
    $stmt = $pdo->prepare("
        INSERT INTO admission_payments (
            applicant_id,
            payment_type,
            amount_paid,
            payment_reference,
            payment_method,
            payment_date,
            verified_by_user_id,
            verification_status
        ) VALUES (
            :applicant_id,
            :payment_type,
            :amount_paid,
            :payment_reference,
            :payment_method,
            :payment_date,
            :verified_by_user_id,
            :verification_status
        )
    ");
    $stmt->execute([
        ':applicant_id'        => $applicantId,
        ':payment_type'        => $paymentType,
        ':amount_paid'         => $amountPaid,
        ':payment_reference'   => $paymentRef,
        ':payment_method'      => $paymentMethod,
        ':payment_date'        => $paymentDate,
        ':verified_by_user_id' => $verifiedByUserId,
        ':verification_status' => $verificationStatus
    ]);

    $paymentId = (int)$pdo->lastInsertId();

    // If payment is Confirmed and type is Admission Fee or Tuition Deposit, promote Offered -> Accepted
    if ($verificationStatus === 'Confirmed' && in_array($paymentType, ['Admission Fee', 'Tuition Deposit'])) {
        if ($applicant['application_status'] === 'Offered') {
            $updStatus = $pdo->prepare("UPDATE applicants SET application_status = 'Accepted' WHERE applicant_id = :id");
            $updStatus->execute([':id' => $applicantId]);

            // Update offer acceptance status if pending
            $updOffer = $pdo->prepare("
                UPDATE admission_offers 
                SET acceptance_status = 'Accepted', responded_at = CURRENT_TIMESTAMP 
                WHERE applicant_id = :id AND acceptance_status = 'Pending'
            ");
            $updOffer->execute([':id' => $applicantId]);
        }
    }

    // Log audit
    log_audit($pdo, $verifiedByUserId, 'INSERT', 'admission_payments', $paymentId, [
        'applicant_id' => $applicantId,
        'amount'       => $amountPaid,
        'type'         => $paymentType,
        'reference'    => $paymentRef,
        'method'       => $paymentMethod,
        'status'       => $verificationStatus
    ]);

    $pdo->commit();

    send_response(201, [
        'payment_id'          => $paymentId,
        'applicant_id'        => $applicantId,
        'payment_type'        => $paymentType,
        'amount_paid'         => $amountPaid,
        'payment_reference'   => $paymentRef,
        'payment_method'      => $paymentMethod,
        'payment_date'        => $paymentDate,
        'verification_status' => $verificationStatus
    ], "Payment of " . number_format($amountPaid, 2) . " recorded and verified successfully (Ref: {$paymentRef})");

} catch (Exception $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    send_error('Failed to record payment: ' . $e->getMessage(), 500);
}
