<?php
/**
 * Active Intakes, Classes, and Vacancy Counters Endpoint
 * GET /intakes/get_active_intakes.php
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db_connect.php';

try {
    // 1. Fetch current open intake(s) with term details
    $intakesStmt = $pdo->prepare("
        SELECT 
            i.intake_id,
            i.intake_name,
            i.term_id,
            i.opening_date,
            i.closing_date,
            i.status,
            t.academic_year,
            t.term_name,
            t.start_date AS term_start,
            t.end_date AS term_end,
            t.is_current AS term_is_current
        FROM intakes i
        JOIN terms t ON i.term_id = t.term_id
        ORDER BY (i.status = 'Open') DESC, i.intake_id DESC
    ");
    $intakesStmt->execute();
    $allIntakes = $intakesStmt->fetchAll();

    // Default to the first open intake
    $activeIntake = null;
    foreach ($allIntakes as $item) {
        if ($item['status'] === 'Open') {
            $activeIntake = $item;
            break;
        }
    }
    if (!$activeIntake && count($allIntakes) > 0) {
        $activeIntake = $allIntakes[0];
    }

    $activeIntakeId = $activeIntake ? (int)$activeIntake['intake_id'] : 0;

    // 2. Fetch vacancies per class for active intake
    $vacancies = [];
    if ($activeIntakeId > 0) {
        $vacStmt = $pdo->prepare("
            SELECT 
                iv.vacancy_id,
                iv.intake_id,
                iv.class_id,
                iv.total_vacancies,
                iv.allocated_vacancies,
                (iv.total_vacancies - iv.allocated_vacancies) AS remaining_vacancies,
                c.class_name,
                c.stream,
                c.school_level,
                c.class_teacher,
                c.capacity,
                (SELECT COUNT(*) FROM applicants a WHERE a.intake_id = iv.intake_id AND a.applied_class_id = iv.class_id) AS total_applicants,
                (SELECT COUNT(*) FROM waiting_list w WHERE w.intake_id = iv.intake_id AND w.class_id = iv.class_id AND w.status = 'Active') AS waitlist_count
            FROM intake_vacancies iv
            JOIN classes c ON iv.class_id = c.class_id
            WHERE iv.intake_id = :intake_id
            ORDER BY 
                FIELD(c.school_level, 'Nursery', 'Primary', 'Secondary'),
                c.class_name ASC,
                c.stream ASC
        ");
        $vacStmt->execute([':intake_id' => $activeIntakeId]);
        $vacancies = $vacStmt->fetchAll();
    }

    // 3. Fetch all classes for general dropdown selectors
    $classesStmt = $pdo->query("
        SELECT 
            c.class_id,
            c.class_name,
            c.stream,
            c.school_level,
            c.class_teacher,
            c.capacity,
            CONCAT(c.class_name, IF(c.stream IS NOT NULL AND c.stream != '', CONCAT(' (', c.stream, ')'), '')) AS display_name
        FROM classes c
        ORDER BY 
            FIELD(c.school_level, 'Nursery', 'Primary', 'Secondary'),
            c.class_name ASC,
            c.stream ASC
    ");
    $classes = $classesStmt->fetchAll();

    // Group classes by level
    $classesByLevel = [
        'Nursery'   => [],
        'Primary'   => [],
        'Secondary' => []
    ];
    foreach ($classes as $c) {
        $level = $c['school_level'];
        if (isset($classesByLevel[$level])) {
            $classesByLevel[$level][] = $c;
        }
    }

    // Overall vacancy metrics
    $totalVacancies = 0;
    $allocatedVacancies = 0;
    foreach ($vacancies as $v) {
        $totalVacancies += (int)$v['total_vacancies'];
        $allocatedVacancies += (int)$v['allocated_vacancies'];
    }

    send_response(200, [
        'active_intake'      => $activeIntake,
        'all_intakes'        => $allIntakes,
        'vacancies'          => $vacancies,
        'classes'            => $classes,
        'classes_by_level'   => $classesByLevel,
        'summary'            => [
            'total_vacancies'      => $totalVacancies,
            'allocated_vacancies'  => $allocatedVacancies,
            'remaining_vacancies'  => max(0, $totalVacancies - $allocatedVacancies),
            'occupancy_percentage' => $totalVacancies > 0 ? round(($allocatedVacancies / $totalVacancies) * 100, 1) : 0
        ]
    ], 'Active intake and vacancies retrieved successfully');

} catch (Exception $e) {
    send_error('Error retrieving active intakes: ' . $e->getMessage(), 500);
}
