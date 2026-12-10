-- ====================================================================
-- School Admission and Enrollment Management System (AEMS)
-- Database Engine: MySQL / MariaDB (InnoDB, utf8_unicode_ci)
-- Uses legacy utf8 for compatibility with MySQL versions predating utf8mb4.
-- Normalized Schema (15 Tables in 3NF) with Initial Realistic Seed Data
-- ====================================================================

CREATE DATABASE IF NOT EXISTS `school_admission_db` 
  CHARACTER SET utf8
  COLLATE utf8_unicode_ci;

USE `school_admission_db`;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS `staff_approvals`;
DROP TABLE IF EXISTS `auth_sessions`;
DROP TABLE IF EXISTS `password_reset_tokens`;
DROP TABLE IF EXISTS `audit_log`;
DROP TABLE IF EXISTS `waiting_list`;
DROP TABLE IF EXISTS `enrolled_students`;
DROP TABLE IF EXISTS `admission_payments`;
DROP TABLE IF EXISTS `admission_offers`;
DROP TABLE IF EXISTS `entrance_assessments`;
DROP TABLE IF EXISTS `application_documents`;
DROP TABLE IF EXISTS `applicant_parents`;
DROP TABLE IF EXISTS `applicants`;
DROP TABLE IF EXISTS `intake_vacancies`;
DROP TABLE IF EXISTS `intakes`;
DROP TABLE IF EXISTS `classes`;
DROP TABLE IF EXISTS `terms`;
DROP TABLE IF EXISTS `users`;
SET FOREIGN_KEY_CHECKS = 1;

-- --------------------------------------------------------------------
-- 1. USERS TABLE (Roles: Admin, Admissions Officer, Headteacher, Bursar, Examiner)
-- --------------------------------------------------------------------
CREATE TABLE `users` (
  `user_id` INT AUTO_INCREMENT PRIMARY KEY,
  `full_name` VARCHAR(100) NOT NULL,
  `username` VARCHAR(50) NOT NULL UNIQUE,
  `email` VARCHAR(100) NOT NULL UNIQUE,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('Admin','Admissions Officer','Headteacher','Bursar','Examiner') NOT NULL,
  `is_active` BOOLEAN NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci;

CREATE TABLE `auth_sessions` (
  `session_id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `token_hash` CHAR(64) NOT NULL UNIQUE,
  `expires_at` DATETIME NOT NULL,
  `revoked_at` DATETIME DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_auth_sessions_user` (`user_id`, `expires_at`),
  CONSTRAINT `fk_auth_sessions_user` FOREIGN KEY (`user_id`)
    REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci;

CREATE TABLE `staff_approvals` (
  `approval_id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `approved_by_user_id` INT NOT NULL,
  `approved_role` ENUM('Admissions Officer','Headteacher','Bursar','Examiner') NOT NULL,
  `previous_role` ENUM('Admissions Officer','Headteacher','Bursar','Examiner') NOT NULL,
  `decision` ENUM('Approved','Rejected','Deactivated') NOT NULL,
  `decision_notes` VARCHAR(255) DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_staff_approval_user_decision` (`user_id`, `decision`, `created_at`),
  CONSTRAINT `fk_staff_approval_user` FOREIGN KEY (`user_id`) 
    REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_staff_approval_admin` FOREIGN KEY (`approved_by_user_id`) 
    REFERENCES `users` (`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci;

CREATE TABLE `password_reset_tokens` (
  `reset_id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `token_hash` CHAR(64) NOT NULL UNIQUE,
  `expires_at` DATETIME NOT NULL,
  `used_at` DATETIME DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_password_reset_user` (`user_id`),
  CONSTRAINT `fk_password_reset_user` FOREIGN KEY (`user_id`)
    REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci;

-- --------------------------------------------------------------------
-- 2. TERMS TABLE
-- --------------------------------------------------------------------
CREATE TABLE `terms` (
  `term_id` INT AUTO_INCREMENT PRIMARY KEY,
  `academic_year` VARCHAR(20) NOT NULL,
  `term_name` ENUM('Term 1','Term 2','Term 3') NOT NULL,
  `start_date` DATE NOT NULL,
  `end_date` DATE NOT NULL,
  `is_current` BOOLEAN NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci;

-- --------------------------------------------------------------------
-- 3. CLASSES TABLE (Nursery, Primary, Secondary levels)
-- --------------------------------------------------------------------
CREATE TABLE `classes` (
  `class_id` INT AUTO_INCREMENT PRIMARY KEY,
  `class_name` VARCHAR(50) NOT NULL,
  `stream` VARCHAR(20) DEFAULT NULL,
  `school_level` ENUM('Nursery','Primary','Secondary') NOT NULL,
  `class_teacher` VARCHAR(100) DEFAULT NULL,
  `capacity` INT NOT NULL DEFAULT 40,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci;

-- --------------------------------------------------------------------
-- 4. INTAKES TABLE
-- --------------------------------------------------------------------
CREATE TABLE `intakes` (
  `intake_id` INT AUTO_INCREMENT PRIMARY KEY,
  `intake_name` VARCHAR(100) NOT NULL,
  `term_id` INT NOT NULL,
  `opening_date` DATE NOT NULL,
  `closing_date` DATE NOT NULL,
  `status` ENUM('Planned','Open','Closed','Cancelled') NOT NULL DEFAULT 'Planned',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT NULL,
  CONSTRAINT `fk_intakes_term` FOREIGN KEY (`term_id`) 
    REFERENCES `terms` (`term_id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci;

-- --------------------------------------------------------------------
-- 5. INTAKE_VACANCIES TABLE
-- --------------------------------------------------------------------
CREATE TABLE `intake_vacancies` (
  `vacancy_id` INT AUTO_INCREMENT PRIMARY KEY,
  `intake_id` INT NOT NULL,
  `class_id` INT NOT NULL,
  `total_vacancies` INT NOT NULL,
  `allocated_vacancies` INT NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT NULL,
  UNIQUE KEY `uk_intake_class` (`intake_id`, `class_id`),
  CONSTRAINT `fk_vacancies_intake` FOREIGN KEY (`intake_id`) 
    REFERENCES `intakes` (`intake_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_vacancies_class` FOREIGN KEY (`class_id`) 
    REFERENCES `classes` (`class_id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci;

-- --------------------------------------------------------------------
-- 6. APPLICANTS TABLE
-- --------------------------------------------------------------------
CREATE TABLE `applicants` (
  `applicant_id` INT AUTO_INCREMENT PRIMARY KEY,
  `application_no` VARCHAR(50) NOT NULL UNIQUE,
  `intake_id` INT NOT NULL,
  `applied_class_id` INT NOT NULL,
  `first_name` VARCHAR(50) NOT NULL,
  `last_name` VARCHAR(50) NOT NULL,
  `other_names` VARCHAR(50) DEFAULT NULL,
  `date_of_birth` DATE NOT NULL,
  `gender` ENUM('Male','Female') NOT NULL,
  `previous_school` VARCHAR(150) DEFAULT NULL,
  `application_status` ENUM(
    'Submitted',
    'Under Review',
    'Assessment Scheduled',
    'Offered',
    'Waitlisted',
    'Accepted',
    'Enrolled',
    'Rejected'
  ) NOT NULL DEFAULT 'Submitted',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT NULL,
  CONSTRAINT `fk_applicants_intake` FOREIGN KEY (`intake_id`) 
    REFERENCES `intakes` (`intake_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_applicants_class` FOREIGN KEY (`applied_class_id`) 
    REFERENCES `classes` (`class_id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci;

-- --------------------------------------------------------------------
-- 7. APPLICANT_PARENTS TABLE
-- --------------------------------------------------------------------
CREATE TABLE `applicant_parents` (
  `parent_id` INT AUTO_INCREMENT PRIMARY KEY,
  `applicant_id` INT NOT NULL,
  `relationship_type` ENUM('Father','Mother','Guardian','Sponsor') NOT NULL,
  `full_name` VARCHAR(100) NOT NULL,
  `phone_primary` VARCHAR(30) NOT NULL,
  `phone_secondary` VARCHAR(30) DEFAULT NULL,
  `email` VARCHAR(100) DEFAULT NULL,
  `occupation` VARCHAR(100) DEFAULT NULL,
  `residential_address` TEXT DEFAULT NULL,
  `is_primary_contact` BOOLEAN NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_parents_applicant` FOREIGN KEY (`applicant_id`) 
    REFERENCES `applicants` (`applicant_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci;

-- --------------------------------------------------------------------
-- 8. APPLICATION_DOCUMENTS TABLE
-- --------------------------------------------------------------------
CREATE TABLE `application_documents` (
  `document_id` INT AUTO_INCREMENT PRIMARY KEY,
  `applicant_id` INT NOT NULL,
  `document_type` ENUM(
    'Birth Certificate',
    'Previous Report Card',
    'Passport Photo',
    'Immunization Card',
    'Transfer Letter'
  ) NOT NULL,
  `file_path` VARCHAR(255) NOT NULL,
  `verification_status` ENUM('Pending','Verified','Rejected') NOT NULL DEFAULT 'Pending',
  `uploaded_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_documents_applicant` FOREIGN KEY (`applicant_id`) 
    REFERENCES `applicants` (`applicant_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci;

-- --------------------------------------------------------------------
-- 9. ENTRANCE_ASSESSMENTS TABLE
-- --------------------------------------------------------------------
CREATE TABLE `entrance_assessments` (
  `assessment_id` INT AUTO_INCREMENT PRIMARY KEY,
  `applicant_id` INT NOT NULL,
  `assessment_date` DATE NOT NULL,
  `assessment_type` ENUM('Written Exam','Interview','Oral Test') NOT NULL,
  `score_obtained` DECIMAL(5,2) NOT NULL,
  `max_score` DECIMAL(5,2) NOT NULL DEFAULT 100.00,
  `examiner_name` VARCHAR(100) NOT NULL,
  `remarks` TEXT DEFAULT NULL,
  `assessment_result` ENUM('Passed','Failed','Borderline') NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_assessments_applicant` FOREIGN KEY (`applicant_id`) 
    REFERENCES `applicants` (`applicant_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci;

-- --------------------------------------------------------------------
-- 10. ADMISSION_OFFERS TABLE
-- --------------------------------------------------------------------
CREATE TABLE `admission_offers` (
  `offer_id` INT AUTO_INCREMENT PRIMARY KEY,
  `applicant_id` INT NOT NULL,
  `class_id` INT NOT NULL,
  `offer_date` DATE NOT NULL,
  `expiry_date` DATE NOT NULL,
  `offer_letter_ref` VARCHAR(100) NOT NULL UNIQUE,
  `acceptance_status` ENUM('Pending','Accepted','Declined','Expired') NOT NULL DEFAULT 'Pending',
  `responded_at` TIMESTAMP NULL DEFAULT NULL,
  CONSTRAINT `fk_offers_applicant` FOREIGN KEY (`applicant_id`) 
    REFEREN  CES `applicants` (`applicant_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_offers_class` FOREIGN KEY (`class_id`) 
    REFERENCES `classes` (`class_id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci;

-- --------------------------------------------------------------------
-- 11. ADMISSION_PAYMENTS TABLE
-- --------------------------------------------------------------------
CREATE TABLE `admission_payments` (
  `payment_id` INT AUTO_INCREMENT PRIMARY KEY,
  `applicant_id` INT NOT NULL,
  `payment_type` ENUM('Application Fee','Admission Fee','Tuition Deposit') NOT NULL,
  `amount_paid` DECIMAL(12,2) NOT NULL,
  `payment_reference` VARCHAR(100) NOT NULL UNIQUE,
  `payment_method` ENUM('Cash','Bank Slip','Mobile Money') NOT NULL,
  `payment_date` DATE NOT NULL,
  `verified_by_user_id` INT DEFAULT NULL,
  `verification_status` ENUM('Pending','Confirmed','Reversed') NOT NULL DEFAULT 'Pending',
  CONSTRAINT `fk_payments_applicant` FOREIGN KEY (`applicant_id`) 
    REFERENCES `applicants` (`applicant_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_payments_verifier` FOREIGN KEY (`verified_by_user_id`) 
    REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci;

-- --------------------------------------------------------------------
-- 12. ENROLLED_STUDENTS TABLE
-- --------------------------------------------------------------------
CREATE TABLE `enrolled_students` (
  `enrollment_id` INT AUTO_INCREMENT PRIMARY KEY,
  `applicant_id` INT NOT NULL UNIQUE,
  `admission_no` VARCHAR(50) NOT NULL UNIQUE,
  `class_id` INT NOT NULL,
  `enrollment_date` DATE NOT NULL,
  `student_status` ENUM('Active','Transferred','Withdrawn') NOT NULL DEFAULT 'Active',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_enrollments_applicant` FOREIGN KEY (`applicant_id`) 
    REFERENCES `applicants` (`applicant_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_enrollments_class` FOREIGN KEY (`class_id`) 
    REFERENCES `classes` (`class_id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci;

-- --------------------------------------------------------------------
-- 13. WAITING_LIST TABLE
-- --------------------------------------------------------------------
CREATE TABLE `waiting_list` (
  `waitlist_id` INT AUTO_INCREMENT PRIMARY KEY,
  `intake_id` INT NOT NULL,
  `class_id` INT NOT NULL,
  `applicant_id` INT NOT NULL,
  `priority_rank` INT NOT NULL,
  `notes` TEXT DEFAULT NULL,
  `status` ENUM('Active','Offered','Withdrawn') NOT NULL DEFAULT 'Active',
  `listed_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_waitlist_intake` FOREIGN KEY (`intake_id`) 
    REFERENCES `intakes` (`intake_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_waitlist_class` FOREIGN KEY (`class_id`) 
    REFERENCES `classes` (`class_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_waitlist_applicant` FOREIGN KEY (`applicant_id`) 
    REFERENCES `applicants` (`applicant_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci;

-- --------------------------------------------------------------------
-- 14. AUDIT_LOG TABLE
-- --------------------------------------------------------------------
CREATE TABLE `audit_log` (
  `log_id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT DEFAULT NULL,
  `action_type` ENUM('INSERT','UPDATE','DELETE','AUTH') NOT NULL,
  `table_affected` VARCHAR(50) NOT NULL,
  `record_id` INT DEFAULT NULL,
  `details_json` TEXT DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_audit_user` FOREIGN KEY (`user_id`) 
    REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci;

-- ====================================================================
-- REALISTIC SEED DATA
-- Default Passwords:
-- admin: admin123
-- admissions: admissions123
-- headteacher: head123
-- bursar: bursar123
-- examiner: exam123
-- ====================================================================

-- 1. USERS
INSERT INTO `users` (`user_id`, `full_name`, `username`, `email`, `password_hash`, `role`, `is_active`) VALUES
(1, 'System Administrator', 'admin', 'admin@kingsway.edu', '$2y$10$wu2kAj6gYD.nH2RDSumQPOWJyxZH3TPRUl/2/gLGRqDh2uHjQUVTK', 'Admin', 1),
(2, 'Sarah Namubiru', 'admissions', 'admissions@kingsway.edu', '$2y$10$NWJKbup9JIgTwqbzs3XjPeUMqiOkS59/7rwUdLIBntbDZ8rQhbuxC', 'Admissions Officer', 1),
(3, 'Dr. Patrick Ochieng', 'headteacher', 'headteacher@kingsway.edu', '$2y$10$QrIHNaQqhf72L/a.RC5uMOZakGl1dnUNP0eGxyLfPzi7gtGkEAnQ6', 'Headteacher', 1),
(4, 'Grace Nakawunde', 'bursar', 'bursar@kingsway.edu', '$2y$10$MD3iFw.lSre9EoBIfAFtU.a6rjYquX4DwSYdeGWN.vGLo5aEcDI7u', 'Bursar', 1),
(5, 'David Mukasa', 'examiner', 'examiner@kingsway.edu', '$2y$10$zPbGKtPVZ/uOXLh2CYitZedVM8mpU21dYlZQj2BFlAjltNS/ydKZu', 'Examiner', 1);

-- 2. TERMS
INSERT INTO `terms` (`term_id`, `academic_year`, `term_name`, `start_date`, `end_date`, `is_current`) VALUES
(1, '2026/2027', 'Term 1', '2026-09-01', '2026-12-15', 1),
(2, '2026/2027', 'Term 2', '2027-01-10', '2027-04-05', 0),
(3, '2026/2027', 'Term 3', '2027-04-26', '2027-07-20', 0);

-- 3. CLASSES (Nursery, Primary, Secondary)
INSERT INTO `classes` (`class_id`, `class_name`, `stream`, `school_level`, `class_teacher`, `capacity`) VALUES
-- Nursery
(1, 'Baby Class', 'Sunflowers', 'Nursery', 'Teacher Brenda Nalwanga', 30),
(2, 'Middle Class', 'Lilies', 'Nursery', 'Teacher Judith Auma', 30),
(3, 'Top Class', 'Roses', 'Nursery', 'Teacher Christine Kato', 35),
-- Primary
(4, 'Primary 1', 'East Stream', 'Primary', 'Mr. Samuel Opio', 45),
(5, 'Primary 1', 'West Stream', 'Primary', 'Ms. Florence Nabirye', 45),
(6, 'Primary 2', 'Blue', 'Primary', 'Mr. Alex Kanyike', 45),
(7, 'Primary 3', 'Gold', 'Primary', 'Mrs. Rebecca Birungi', 45),
(8, 'Primary 4', 'Emerald', 'Primary', 'Mr. Daniel Mugisha', 45),
(9, 'Primary 5', 'Sapphire', 'Primary', 'Ms. Catherine Laker', 45),
(10, 'Primary 6', 'Ruby', 'Primary', 'Mr. Joseph Ssekyanzi', 45),
(11, 'Primary 7', 'Candidate A', 'Primary', 'Mr. Moses Wandera', 50),
-- Secondary
(12, 'Senior 1', 'Science Track', 'Secondary', 'Dr. Emmanuel Musoke', 50),
(13, 'Senior 1', 'Arts Track', 'Secondary', 'Mrs. Agnes Tumusiime', 50),
(14, 'Senior 2', 'Stream A', 'Secondary', 'Mr. Paul Kafeero', 50),
(15, 'Senior 3', 'Stream A', 'Secondary', 'Ms. Evelyn Nakandi', 50),
(16, 'Senior 4', 'Candidate Stream', 'Secondary', 'Mr. Brian Kintu', 50),
(17, 'Senior 5', 'Science Class', 'Secondary', 'Mr. Peter Wamala', 40),
(18, 'Senior 6', 'Advanced Class', 'Secondary', 'Dr. Ronald Kasule', 40);

-- 4. INTAKES
INSERT INTO `intakes` (`intake_id`, `intake_name`, `term_id`, `opening_date`, `closing_date`, `status`) VALUES
(1, '2026 Term 1 Main Admission Intake', 1, '2026-08-01', '2026-10-31', 'Open'),
(2, '2026 Mid-Year Intake (Term 2)', 2, '2026-12-01', '2027-01-20', 'Planned');

-- 5. INTAKE_VACANCIES
INSERT INTO `intake_vacancies` (`vacancy_id`, `intake_id`, `class_id`, `total_vacancies`, `allocated_vacancies`) VALUES
(1, 1, 1, 25, 8),
(2, 1, 2, 20, 5),
(3, 1, 3, 20, 6),
(4, 1, 4, 35, 14),
(5, 1, 5, 35, 12),
(6, 1, 6, 20, 4),
(7, 1, 7, 15, 3),
(8, 1, 8, 15, 2),
(9, 1, 12, 40, 18),
(10, 1, 13, 40, 15),
(11, 1, 14, 15, 4),
(12, 1, 17, 30, 9);

-- 6. APPLICANTS
INSERT INTO `applicants` (`applicant_id`, `application_no`, `intake_id`, `applied_class_id`, `first_name`, `last_name`, `other_names`, `date_of_birth`, `gender`, `previous_school`, `application_status`) VALUES
(1, 'APP-2026-00101', 1, 4, 'Liam', 'Kato', 'Kibuuka', '2019-04-12', 'Male', 'Bright Kids Kindergarten', 'Enrolled'),
(2, 'APP-2026-00102', 1, 4, 'Maya', 'Nalubega', 'Joy', '2019-07-25', 'Female', 'St. Anne Daycare', 'Accepted'),
(3, 'APP-2026-00103', 1, 12, 'Ethan', 'Okello', 'David', '2013-02-14', 'Male', 'Greenhill Academy Primary', 'Offered'),
(4, 'APP-2026-00104', 1, 12, 'Zahra', 'Mbabazi', 'Faith', '2013-05-19', 'Female', 'Kampala Parents School', 'Assessment Scheduled'),
(5, 'APP-2026-00105', 1, 1, 'Noah', 'Ssempala', 'Jesse', '2022-09-08', 'Male', NULL, 'Under Review'),
(6, 'APP-2026-00106', 1, 5, 'Chloe', 'Acan', 'Grace', '2019-11-03', 'Female', 'Sunshine Academy', 'Submitted'),
(7, 'APP-2026-00107', 1, 4, 'Jeremiah', 'Lule', 'Mark', '2019-01-30', 'Male', 'Mothercare Infant School', 'Waitlisted'),
(8, 'APP-2026-00108', 1, 13, 'Daniel', 'Kigozi', 'Paul', '2013-08-11', 'Male', 'Sir Apollo Kaggwa Primary', 'Rejected');

-- 7. APPLICANT_PARENTS
INSERT INTO `applicant_parents` (`parent_id`, `applicant_id`, `relationship_type`, `full_name`, `phone_primary`, `phone_secondary`, `email`, `occupation`, `residential_address`, `is_primary_contact`) VALUES
(1, 1, 'Father', 'Arthur Kato', '+256 701 445 889', '+256 772 110 334', 'arthur.kato@gmail.com', 'Civil Engineer', 'Plot 14, Ntinda Ministers Village', 1),
(2, 1, 'Mother', 'Hellen Kato', '+256 752 998 112', NULL, 'hellen.kato@yahoo.com', 'Pediatrician', 'Plot 14, Ntinda Ministers Village', 0),
(3, 2, 'Mother', 'Immaculate Nalubega', '+256 774 556 221', '+256 700 882 119', 'immac.nalubega@gmail.com', 'Senior Accountant', 'Kiwatule Estates, House 29', 1),
(4, 3, 'Father', 'Moses Okello', '+256 782 334 991', NULL, 'm.okello@telecom.ug', 'IT Systems Director', 'Muyenga Tank Hill Road', 1),
(5, 4, 'Guardian', 'Hon. Beatrice Mbabazi', '+256 776 123 456', '+256 702 987 654', 'beatrice.mbabazi@gov.ug', 'Public Administrator', 'Kololo Hill Drive', 1),
(6, 5, 'Mother', 'Patricia Ssempala', '+256 754 883 201', NULL, 'patricia.s@outlook.com', 'Architect', 'Naalya Estates, Block C', 1),
(7, 6, 'Father', 'Denis Acan', '+256 773 440 192', '+256 701 552 830', 'denis.acan@unhcr.org', 'Logistics Coordinator', 'Bugolobi Spring Road', 1),
(8, 7, 'Father', 'Godfrey Lule', '+256 781 662 339', NULL, 'glule@bankofuganda.org', 'Financial Analyst', 'Bukoto White Flats', 1),
(9, 8, 'Father', 'Charles Kigozi', '+256 772 884 112', NULL, 'charles.kigozi@gmail.com', 'Businessman', 'Najeera 2', 1);

-- 8. APPLICATION_DOCUMENTS
INSERT INTO `application_documents` (`document_id`, `applicant_id`, `document_type`, `file_path`, `verification_status`) VALUES
(1, 1, 'Birth Certificate', 'uploads/documents/app_1_birth_cert.pdf', 'Verified'),
(2, 1, 'Immunization Card', 'uploads/documents/app_1_immunization.jpg', 'Verified'),
(3, 1, 'Passport Photo', 'uploads/documents/app_1_photo.jpg', 'Verified'),
(4, 2, 'Birth Certificate', 'uploads/documents/app_2_birth_cert.pdf', 'Verified'),
(5, 2, 'Previous Report Card', 'uploads/documents/app_2_report.pdf', 'Verified'),
(6, 3, 'Birth Certificate', 'uploads/documents/app_3_birth_cert.pdf', 'Verified'),
(7, 3, 'Previous Report Card', 'uploads/documents/app_3_ple_slip.pdf', 'Verified'),
(8, 4, 'Previous Report Card', 'uploads/documents/app_4_report.pdf', 'Pending'),
(9, 5, 'Birth Certificate', 'uploads/documents/app_5_birth_cert.pdf', 'Pending');

-- 9. ENTRANCE_ASSESSMENTS
INSERT INTO `entrance_assessments` (`assessment_id`, `applicant_id`, `assessment_date`, `assessment_type`, `score_obtained`, `max_score`, `examiner_name`, `remarks`, `assessment_result`) VALUES
(1, 1, '2026-08-15', 'Oral Test', 88.50, 100.00, 'Teacher Brenda Nalwanga', 'Excellent communication, quick letter and number recognition.', 'Passed'),
(2, 2, '2026-08-16', 'Written Exam', 92.00, 100.00, 'Mr. Samuel Opio', 'Exceptional phonics and early arithmetic skills.', 'Passed'),
(3, 3, '2026-08-18', 'Written Exam', 84.00, 100.00, 'Dr. Emmanuel Musoke', 'Strong foundation in Science and Integrated Math.', 'Passed'),
(4, 7, '2026-08-20', 'Written Exam', 51.50, 100.00, 'Ms. Florence Nabirye', 'Borderline in literacy; recommended for waitlist pending vacancy.', 'Borderline'),
(5, 8, '2026-08-21', 'Written Exam', 34.00, 100.00, 'Mrs. Agnes Tumusiime', 'Did not meet minimum entrance threshold for Senior 1 Arts.', 'Failed');

-- 10. ADMISSION_OFFERS
INSERT INTO `admission_offers` (`offer_id`, `applicant_id`, `class_id`, `offer_date`, `expiry_date`, `offer_letter_ref`, `acceptance_status`, `responded_at`) VALUES
(1, 1, 4, '2026-08-22', '2026-09-10', 'OFFER-2026-PRI-00101', 'Accepted', '2026-08-25 10:30:00'),
(2, 2, 4, '2026-08-22', '2026-09-10', 'OFFER-2026-PRI-00102', 'Accepted', '2026-08-28 14:15:00'),
(3, 3, 12, '2026-08-25', '2026-09-15', 'OFFER-2026-SEC-00103', 'Pending', NULL);

-- 11. ADMISSION_PAYMENTS
INSERT INTO `admission_payments` (`payment_id`, `applicant_id`, `payment_type`, `amount_paid`, `payment_reference`, `payment_method`, `payment_date`, `verified_by_user_id`, `verification_status`) VALUES
(1, 1, 'Application Fee', 50000.00, 'TXN-APP-2026-0891', 'Mobile Money', '2026-08-05', 4, 'Confirmed'),
(2, 1, 'Admission Fee', 250000.00, 'TXN-ADM-2026-0112', 'Bank Slip', '2026-08-26', 4, 'Confirmed'),
(3, 1, 'Tuition Deposit', 600000.00, 'TXN-TUI-2026-0449', 'Bank Slip', '2026-08-27', 4, 'Confirmed'),
(4, 2, 'Application Fee', 50000.00, 'TXN-APP-2026-0902', 'Mobile Money', '2026-08-08', 4, 'Confirmed'),
(5, 2, 'Admission Fee', 250000.00, 'TXN-ADM-2026-0155', 'Cash', '2026-08-29', 4, 'Confirmed'),
(6, 3, 'Application Fee', 50000.00, 'TXN-APP-2026-0934', 'Mobile Money', '2026-08-10', 4, 'Confirmed');

-- 12. ENROLLED_STUDENTS
INSERT INTO `enrolled_students` (`enrollment_id`, `applicant_id`, `admission_no`, `class_id`, `enrollment_date`, `student_status`) VALUES
(1, 1, 'KAS/2026/0401', 4, '2026-08-28', 'Active');

-- 13. WAITING_LIST
INSERT INTO `waiting_list` (`waitlist_id`, `intake_id`, `class_id`, `applicant_id`, `priority_rank`, `notes`, `status`) VALUES
(1, 1, 4, 7, 1, 'Candidate scored 51.5% in assessment. Offered next seat if any Primary 1 vacancy arises.', 'Active');

-- 14. AUDIT_LOG
INSERT INTO `audit_log` (`log_id`, `user_id`, `action_type`, `table_affected`, `record_id`, `details_json`) VALUES
(1, 1, 'AUTH', 'users', 1, '{"message":"System Administrator logged in","ip":"127.0.0.1"}'),
(2, 2, 'INSERT', 'applicants', 1, '{"application_no":"APP-2026-00101","class":"Primary 1"}'),
(3, 5, 'INSERT', 'entrance_assessments', 1, '{"applicant_id":1,"score":88.5,"result":"Passed"}'),
(4, 2, 'INSERT', 'admission_offers', 1, '{"ref":"OFFER-2026-PRI-00101","status":"Accepted"}'),
(5, 4, 'INSERT', 'admission_payments', 2, '{"ref":"TXN-ADM-2026-0112","amount":250000,"status":"Confirmed"}'),
(6, 2, 'INSERT', 'enrolled_students', 1, '{"admission_no":"KAS/2026/0401","status":"Active"}');
