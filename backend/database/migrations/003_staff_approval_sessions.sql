USE `school_admission_db`;

CREATE TABLE IF NOT EXISTS `auth_sessions` (
  `session_id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `token_hash` CHAR(64) NOT NULL UNIQUE,
  `expires_at` DATETIME NOT NULL,
  `revoked_at` DATETIME DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_auth_sessions_user` (`user_id`, `expires_at`),
  CONSTRAINT `fk_auth_sessions_user_migration` FOREIGN KEY (`user_id`)
    REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci;

CREATE TABLE IF NOT EXISTS `staff_approvals` (
  `approval_id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `approved_by_user_id` INT NOT NULL,
  `approved_role` ENUM('Admissions Officer','Headteacher','Bursar','Examiner') NOT NULL,
  `previous_role` ENUM('Admissions Officer','Headteacher','Bursar','Examiner') NOT NULL,
  `decision` ENUM('Approved','Rejected','Deactivated') NOT NULL,
  `decision_notes` VARCHAR(255) DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_staff_approvals_user` (`user_id`, `created_at`),
  CONSTRAINT `fk_staff_approval_user_migration` FOREIGN KEY (`user_id`)
    REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_staff_approval_admin_migration` FOREIGN KEY (`approved_by_user_id`)
    REFERENCES `users` (`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci;
