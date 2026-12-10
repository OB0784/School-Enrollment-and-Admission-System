# School Admission and Enrollment Management System (AEMS)

A production-ready full-stack mobile application and local backend built for **Kingsway Academy** to streamline student admissions, entrance assessments, admission offer generation, fee capture, and official student enrollment.

---

## 🏗️ Architecture & Technology Stack

| Component | Technology | Description |
|---|---|---|
| **Mobile Frontend** | **React Native (Expo CLI)** | Configured for **Expo Go**, 100% pure JavaScript (`.js`, `.jsx`). No TypeScript. |
| **Backend API** | **Native PHP 8 with PDO** | Served from the workspace's `backend/` folder by XAMPP Apache |
| **Database Engine** | **MySQL / MariaDB (InnoDB)** | 15 normalized tables in 3NF (`utf8_unicode_ci`) under `school_admission_db` |
| **Networking** | **LAN IPv4 API Communication** | Uses the Expo development host when available; the login screen lets you configure the backend URL |

---

## 🗄️ Database Architecture (15 Normalized 3NF Tables)

The database schema is defined in `backend/database/schema.sql` and includes realistic seed data:

1. **`users`**: Role-based authentication (Admin, Admissions Officer, Headteacher, Bursar, Examiner) with bcrypt password hashing.
2. **`terms`**: Academic calendar terms (Term 1, Term 2, Term 3) with current term indicators.
3. **`classes`**: Grade streams across Nursery (Baby, Middle, Top), Primary (P1 - P7), and Secondary (S1 - S6) with class teacher and capacity.
4. **`intakes`**: Admission intake periods (e.g. 2026 Term 1 Main Intake) with status (Planned, Open, Closed).
5. **`intake_vacancies`**: Quotas per class for each intake, tracking `total_vacancies` and `allocated_vacancies`.
6. **`applicants`**: Student applications with unique `application_no` (e.g., `APP-2026-00101`) and pipeline status tracking (`Submitted`, `Under Review`, `Assessment Scheduled`, `Offered`, `Waitlisted`, `Accepted`, `Enrolled`, `Rejected`).
7. **`applicant_parents`**: Parent/guardian contact details, relationship type, phone, email, occupation, and primary contact flags.
8. **`application_documents`**: Uploaded birth certificates, report cards, passport photos, and immunization records with verification status.
9. **`entrance_assessments`**: Written exams, oral tests, and interviews with scored percentages, examiner names, remarks, and outcome (`Passed`, `Borderline`, `Failed`).
10. **`admission_offers`**: Official offer letters with unique references (`OFFER-2026-...`), validity expiry dates (14-day window), and acceptance tracking.
11. **`admission_payments`**: Fee verification (`Application Fee`, `Admission Fee`, `Tuition Deposit`) with transaction references, payment methods (Mobile Money, Bank Slip, Cash), and Bursar sign-off.
12. **`enrolled_students`**: Official student enrollments assigning unique Admission Numbers (`KAS/2026/0401`), class stream, and active status.
13. **`waiting_list`**: Priority waitlist ranking for oversubscribed classes with automated promotion capability.
14. **`audit_log`**: Comprehensive security audit trail recording user ID, action type (INSERT, UPDATE, DELETE, AUTH), affected table, and JSON metadata.
15. **`password_reset_tokens`**: Hashed, single-use password reset tokens with a one-hour expiry.

---

## 🔑 Seed User Accounts

All accounts are pre-seeded in `school_admission_db` with bcrypt passwords:

| Role | Username | Password | Access Scope |
|---|---|---|---|
| **Admin** | `admin` | `admin123` | Full system control, diagnostics, user management |
| **Admissions Officer** | `admissions` | `admissions123` | Application review, offer issuance, student enrollment |
| **Headteacher** | `headteacher` | `head123` | Executive dashboard oversight and admission approvals |
| **Bursar** | `bursar` | `bursar123` | Fee payment verification, receipts, and revenue ledgers |
| **Examiner** | `examiner` | `exam123` | Entrance exam scoring and candidate evaluations |

*(Note: The mobile login screen features a 1-tap **Quick Role Selector** for rapid demo switching).*

---

## 📡 Backend API Endpoints (`backend/`)

- **CORS & Utilities**:
  - `config/cors.php`: Global CORS header handler with `OPTIONS` preflight support and JSON helpers.
  - `config/db_connect.php`: Secure PDO database connection.
  - `setup/init_db.php`: Database health check and 15-table diagnostic endpoint.
- **Authentication**:
  - `POST /auth/login.php`: Role-based authentication returning user session and token.
  - `POST /auth/register.php`: Creates an Admissions Officer account request that remains inactive until an administrator approves it.
  - `POST /auth/request_password_reset.php`: Sends a one-hour password reset link by email.
  - `GET /auth/reset_password.php?token=...`: Opens the one-time password reset form from the email.
- **Dashboard & Intakes**:
  - `GET /dashboard/stats.php`: High-level admissions pipeline KPIs, revenue totals, and activity feed.
  - `GET /intakes/get_active_intakes.php`: Current open intake, available classes, and vacancy metrics.
- **Applications**:
  - `POST /applicants/submit_application.php`: Atomic transaction writing to `applicants` and `applicant_parents`.
  - `GET /applicants/list_applicants.php`: Filter applicants by intake, class, status, and search keyword.
  - `GET /applicants/get_applicant_details.php?applicant_id=X`: Full 3NF student profile including parents, documents, assessments, offers, payments, and enrollment.
  - `POST /applicants/update_status.php`: Status transition handler with automated waitlist syncing.
- **Assessments**:
  - `POST /assessments/record_score.php`: Log exam type, score obtained, percentage, and remarks.
  - `GET /assessments/list_assessments.php`: Assessment history logs.
- **Admissions & Enrollment**:
  - `POST /admissions/issue_offer.php`: Generate admission offer letters with 14-day validity.
  - `GET /admissions/list_offers.php`: List offers with expiration countdown.
  - `POST /admissions/record_payment.php`: Capture fee receipts with verification status.
  - `GET /admissions/list_payments.php`: Payment ledger with revenue aggregations.
  - `POST /admissions/finalize_enrollment.php`: Atomic transaction converting applicant into `enrolled_students`, assigning official `admission_no`, and decrementing class vacancy.
  - `GET /admissions/list_enrollments.php`: Enrolled students directory.
  - `GET /vacancies/get_overview.php`: Real-time class seat capacity and waitlist monitor.
- **Documents**:
  - `POST /documents/upload.php`: Multipart file upload for student documents.

---

## 📱 Mobile Application Architecture (`mobile/`)

```text
mobile/
├── app.json
├── package.json
├── App.js                     # Root container with NavigationContainer and safe areas
└── src/
    ├── api/
    │   └── client.js          # Base LAN IPv4 client with fallback configuration
    ├── navigation/
    │   └── AppNavigator.js    # Stack & Bottom Tabs (Dashboard, Applicants, Vacancies, Enrollment, Payments)
    ├── screens/
    │   ├── Auth/LoginScreen.js
    │   ├── Dashboard/AdmissionsDashboard.js
    │   ├── Applications/
    │   │   ├── ApplicationListScreen.js
    │   │   ├── NewApplicationScreen.js   # 3-step wizard (Student -> Parent -> Class)
    │   │   └── ApplicantDetailsScreen.js # Comprehensive dossier with 5 tabs
    │   ├── Assessments/AssessmentScreen.js
    │   ├── Offers/OffersManagementScreen.js
    │   ├── Payments/PaymentCaptureScreen.js
    │   ├── Enrollment/EnrollmentScreen.js
    │   └── Vacancies/VacancyOverviewScreen.js
    └── components/
        ├── StatusBadge.js      # Color-coded badges with Ionicons
        ├── ClassPicker.js      # Modal class selector with level filters
        └── SummaryCard.js      # KPI metric card with icons & elevation
```

---

## 🚀 Running the System Locally

### 1. Start Apache & MySQL in XAMPP
Start Apache and MySQL in the XAMPP Control Panel. This project requires PHP 8; legacy WAMP installations using PHP 5.2 cannot run its API. If WAMP is occupying port 80, stop WAMP before starting XAMPP Apache.
- phpMyAdmin: `http://localhost/phpmyadmin/` (Database: `school_admission_db`)
- API Test: `http://localhost/School%20enrollment%20and%20admission/backend/setup/init_db.php`

The schema uses MySQL's legacy `utf8` charset for compatibility with older XAMPP/MySQL versions. It supports Unicode text up to three bytes per character; upgrade MySQL/MariaDB and switch to `utf8mb4` if the database needs four-byte characters such as emoji. For compatibility with older MySQL versions that allow only one automatically managed `TIMESTAMP` per table, `updated_at` starts as `NULL`; application updates can set it explicitly.

### Staff account registration and password recovery

Registration requests create inactive Admissions Officer accounts. An administrator must approve each request in phpMyAdmin before the user can sign in:

```sql
UPDATE `users` SET `is_active` = 1 WHERE `username` = 'requested_username';
```

If login reports that `school_admission_db.auth_sessions` does not exist, the existing database is missing the authentication-session table. In phpMyAdmin, select `school_admission_db`, open the **Import** tab, and import `backend/database/migrations/003_staff_approval_sessions.sql`. This migration creates `auth_sessions` (and `staff_approvals`) without dropping application data. You can also open that SQL file and run its contents in phpMyAdmin's **SQL** tab.

For an existing database, apply the non-destructive migrations in order using phpMyAdmin: `backend/database/migrations/001_password_reset_tokens.sql`, `002_secure_seed_passwords.sql`, and `003_staff_approval_sessions.sql`. The full schema also creates these tables, but importing it drops and recreates the application's tables and data.

Password reset emails use PHP's `mail()` function. Configure mail delivery in PHP/XAMPP and set the `AEMS_MAIL_FROM` environment variable to a valid sender address. Set `AEMS_PUBLIC_API_URL` to the API root reachable by staff phones (for example, `http://192.168.1.10/School%20enrollment%20and%20admission/backend`) when the server is behind a proxy or the automatic URL is not reachable.

Migration `002_secure_seed_passwords.sql` only replaces the original demo hashes that match the old seed values, so customized passwords are preserved. The login endpoint verifies stored password hashes instead of accepting shared fallback passwords.

### 2. Launch the Expo Go Mobile App
Open terminal in `mobile/`:
```bash
cd mobile
npx expo start
```
- Open **Expo Go** on your physical phone (iOS / Android) connected to the same Wi-Fi.
- Scan the displayed QR code.
- Ensure XAMPP Apache and the PHP backend are reachable from the phone. The default URL points to this workspace's `backend/` folder under `htdocs`; the login screen displays it. Tap the URL to enter the computer's LAN IP and backend path if needed. Do not use `localhost` from a phone. Use HTTPS outside a trusted development network.
