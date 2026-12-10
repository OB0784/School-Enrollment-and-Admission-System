<?php
/**
 * Vacancies Overview Endpoint
 * GET /vacancies/get_overview.php
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db_connect.php';

try {
    $intakeId = !empty($_GET['intake_id']) ? (int)$_GET['intake_id'] : null;

    // Get active intake if none specified
    if (!$intakeId) {
        $activeIntakeStmt = $pdo->query("SELECT intake_id FROM intakes WHERE status = 'Open' ORDER BY intake_id DESC LIMIT 1");
        $intakeId = (int)$activeIntakeStmt->fetchColumn();
        if (!$intakeId) {
            $intakeId = 1; // Fallback
        }
    }

    // Class vacancies with aggregations
    $sql = "
        SELECT 
            c.class_id,
            c.class_name,
            c.stream,
            c.school_level,
            c.capacity,
            c.class_teacher,
            CONCAT(c.class_name, IF(c.stream IS NOT NULL AND c.stream != '', CONCAT(' (', c.stream, ')'), '')) AS class_display,
            IFNULL(iv.vacancy_id, 0) AS vacancy_id,
            IFNULL(iv.total_vacancies, c.capacity) AS total_vacancies,
            IFNULL(iv.allocated_vacancies, 0) AS allocated_vacancies,
            GREATEST(0, IFNULL(iv.total_vacancies, c.capacity) - IFNULL(iv.allocated_vacancies, 0)) AS remaining_vacancies,
            ROUND((IFNULL(iv.allocated_vacancies, 0) / IFNULL(iv.total_vacancies, c.capacity)) * 100, 1) AS percent_filled,
            (SELECT COUNT(*) FROM applicants a WHERE a.intake_id = :intake_id1 AND a.applied_class_id = c.class_id) AS total_applications,
            (SELECT COUNT(*) FROM waiting_list w WHERE w.intake_id = :intake_id2 AND w.class_id = c.class_id AND w.status = 'Active') AS waitlist_count,
            (SELECT COUNT(*) FROM enrolled_students es WHERE es.class_id = c.class_id AND es.student_status = 'Active') AS total_enrolled
        FROM classes c
        LEFT JOIN intake_vacancies iv ON c.class_id = iv.class_id AND iv.intake_id = :intake_id3
        ORDER BY 
            FIELD(c.school_level, 'Nursery', 'Primary', 'Secondary'),
            c.class_name ASC,
            c.stream ASC
    ";

    $stmt = $pdo->prepare($sql);
    $stmt->execute([
        ':intake_id1' => $intakeId,
        ':intake_id2' => $intakeId,
        ':intake_id3' => $intakeId
    ]);
    $classes = $stmt->fetchAll();

    // Grouping by level
    $levels = [
        'Nursery'   => ['classes' => [], 'total_vacancies' => 0, 'allocated' => 0, 'remaining' => 0],
        'Primary'   => ['classes' => [], 'total_vacancies' => 0, 'allocated' => 0, 'remaining' => 0],
        'Secondary' => ['classes' => [], 'total_vacancies' => 0, 'allocated' => 0, 'remaining' => 0]
    ];

    $totalCapacity = 0;
    $grandTotalVacancies = 0;
    $grandAllocated = 0;

    foreach ($classes as $item) {
        $lvl = $item['school_level'];
        $vac = (int)$item['total_vacancies'];
        $alloc = (int)$item['allocated_vacancies'];
        $rem = (int)$item['remaining_vacancies'];

        if (isset($levels[$lvl])) {
            $levels[$lvl]['classes'][] = $item;
            $levels[$lvl]['total_vacancies'] += $vac;
            $levels[$lvl]['allocated'] += $alloc;
            $levels[$lvl]['remaining'] += $rem;
        }

        $totalCapacity += (int)$item['capacity'];
        $grandTotalVacancies += $vac;
        $grandAllocated += $alloc;
    }

    send_response(200, [
        'intake_id'            => $intakeId,
        'classes'              => $classes,
        'levels'               => $levels,
        'summary'              => [
            'total_capacity'       => $totalCapacity,
            'total_vacancies'      => $grandTotalVacancies,
            'allocated_vacancies'  => $grandAllocated,
            'remaining_vacancies'  => max(0, $grandTotalVacancies - $grandAllocated),
            'occupancy_percentage' => $grandTotalVacancies > 0 ? round(($grandAllocated / $grandTotalVacancies) * 100, 1) : 0
        ]
    ], 'Vacancies overview retrieved successfully');

} catch (Exception $e) {
    send_error('Failed to get vacancy overview: ' . $e->getMessage(), 500);
}
