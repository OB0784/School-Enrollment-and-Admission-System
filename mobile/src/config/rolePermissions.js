export const ROLE_PERMISSIONS = {
  Admin: {
    label: 'Administrator',
    tabs: ['Dashboard', 'Applications', 'Vacancies', 'Enrollment', 'Payments', 'StaffApprovals'],
    screens: ['NewApplication', 'ApplicantDetails', 'Assessment', 'Offers', 'Payment', 'Enrollment', 'Vacancies', 'StaffApprovals'],
  },
  'Admissions Officer': {
    label: 'Admissions Officer',
    tabs: ['Dashboard', 'Applications', 'Vacancies', 'Enrollment'],
    screens: ['NewApplication', 'ApplicantDetails', 'Assessment', 'Offers', 'Enrollment', 'Vacancies'],
  },
  Headteacher: {
    label: 'Headteacher',
    tabs: ['Dashboard', 'Applications', 'Vacancies'],
    screens: ['ApplicantDetails', 'Vacancies'],
  },
  Bursar: {
    label: 'Bursar',
    tabs: ['Dashboard', 'Applications', 'Payments'],
    screens: ['ApplicantDetails', 'Payment'],
  },
  Examiner: {
    label: 'Examiner',
    tabs: ['Dashboard', 'Applications'],
    screens: ['ApplicantDetails', 'Assessment'],
  },
};

export function normalizeRole(role) {
  return ROLE_PERMISSIONS[role] ? role : 'Headteacher';
}

export function getRolePermissions(role) {
  const normalizedRole = normalizeRole(role);
  return ROLE_PERMISSIONS[normalizedRole];
}

export function canAccess(role, capability) {
  return getRolePermissions(role).screens.includes(capability);
}
