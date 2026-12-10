/**
 * API Client Configuration & Networking Layer
 * Connects the Expo app to the PHP backend on the local network.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const expoHost = Constants.expoConfig?.hostUri
  ?.replace(/^https?:\/\//, '')
  .replace(/:\d+$/, '');
export const DEFAULT_BASE_URL = expoHost
  ? `http://${expoHost}/School%20enrollment%20and%20admission/backend`
  : 'http://localhost/School%20enrollment%20and%20admission/backend';
const STORAGE_KEYS = {
  BASE_URL: '@aems_base_url',
  AUTH_USER: '@aems_auth_user',
  AUTH_TOKEN: '@aems_auth_token',
};

// --- Configuration & Storage Helpers ---

export async function getBaseUrl() {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEYS.BASE_URL);
    if (saved && saved.trim().length > 0) {
      const cleanSaved = saved.trim().replace(/\/+$/, '');
      if (cleanSaved === 'http://10.140.52.230/aems_api') {
        await AsyncStorage.removeItem(STORAGE_KEYS.BASE_URL);
        return DEFAULT_BASE_URL;
      }
      return cleanSaved;
    }
  } catch (err) {
    console.warn('Failed to load saved base URL', err);
  }
  return DEFAULT_BASE_URL;
}

export async function setBaseUrl(newUrl) {
  const clean = newUrl.trim().replace(/\/+$/, '');
  let parsedUrl;
  try {
    parsedUrl = new URL(clean);
  } catch {
    throw new Error('Enter a valid server URL, for example http://192.168.1.10/aems_api.');
  }
  if (
    !['http:', 'https:'].includes(parsedUrl.protocol) ||
    !parsedUrl.hostname ||
    parsedUrl.username ||
    parsedUrl.password ||
    parsedUrl.search ||
    parsedUrl.hash
  ) {
    throw new Error('Use an http or https URL without a username, password, query, or fragment.');
  }
  await AsyncStorage.setItem(STORAGE_KEYS.BASE_URL, clean);
  return clean;
}

export async function getStoredAuth() {
  try {
    const [userJson, token] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.AUTH_USER),
      AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKEN),
    ]);
    return {
      user: userJson ? JSON.parse(userJson) : null,
      token: token || null,
    };
  } catch {
    return { user: null, token: null };
  }
}

export async function setStoredAuth(user, token) {
  await Promise.all([
    AsyncStorage.setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(user)),
    AsyncStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, token || ''),
  ]);
}

export async function clearStoredAuth() {
  await Promise.all([
    AsyncStorage.removeItem(STORAGE_KEYS.AUTH_USER),
    AsyncStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN),
  ]);
}

// --- Core HTTP Fetch Wrapper ---

export async function apiRequest(endpoint, options = {}) {
  const baseUrl = await getBaseUrl();
  const url = `${baseUrl}/${endpoint.replace(/^\/+/, '')}`;
  const { token } = await getStoredAuth();

  const headers = {
    Accept: 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
    headers['X-Auth-Token'] = token;
  }

  // Handle FormData vs JSON
  let body = options.body;
  if (body && !(body instanceof FormData) && typeof body === 'object') {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }

  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 30000);

  try {
    const response = await fetch(url, {
      ...options,
      headers,
      body,
      signal: controller.signal,
    });

    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('json')) {
        throw new Error(
          `The server at ${baseUrl} did not return the AEMS API (HTTP ${response.status}). ` +
            'Check the backend URL path and make sure it is served by PHP 8 or newer.'
        );
      }
      throw new Error(`The AEMS API returned invalid JSON (HTTP ${response.status}).`);
    }

    if (!response.ok || (data && data.success === false)) {
      const errorMsg = data?.message || `Request failed with status ${response.status}`;
      const err = new Error(errorMsg);
      err.errors = data?.errors || {};
      err.status = response.status;
      throw err;
    }

    return data;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (timedOut || err?.name === 'AbortError' || /cancel(?:ed|led)?|abort/i.test(message)) {
      throw new Error(
        `The request to ${baseUrl} timed out or was canceled. Check that Apache is running, ` +
          'your phone and computer are on the same Wi-Fi, and the API address uses the computer LAN IP.'
      );
    }
    if (/network request failed|fetch failed|failed to fetch/i.test(message)) {
      throw new Error(
        `Cannot reach ${baseUrl}. Check that Apache is running, the API address and path are correct, ` +
          'and your phone and computer are on the same Wi-Fi.'
      );
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

// --- Specific Module Endpoints ---

export const authApi = {
  login: (username, password) =>
    apiRequest('auth/login.php', {
      method: 'POST',
      body: { username, password },
    }),
  register: (payload) =>
    apiRequest('auth/register.php', {
      method: 'POST',
      body: payload,
    }),
  requestPasswordReset: (email) =>
    apiRequest('auth/request_password_reset.php', {
      method: 'POST',
      body: { email },
    }),
  logout: () => apiRequest('auth/logout.php', { method: 'POST' }),
  listPendingStaff: () => apiRequest('auth/list_pending_staff.php'),
  approveStaff: (payload) =>
    apiRequest('auth/approve_staff.php', {
      method: 'POST',
      body: payload,
    }),
};

export const intakesApi = {
  getActiveIntakes: () => apiRequest('intakes/get_active_intakes.php'),
};

export const applicantsApi = {
  list: (params = {}) => {
    const query = new URLSearchParams();
    if (params.intake_id) query.append('intake_id', params.intake_id);
    if (params.class_id) query.append('class_id', params.class_id);
    if (params.status && params.status !== 'All') query.append('status', params.status);
    if (params.search) query.append('search', params.search);
    const qs = query.toString();
    return apiRequest(`applicants/list_applicants.php${qs ? `?${qs}` : ''}`);
  },

  getDetails: (applicantId) =>
    apiRequest(`applicants/get_applicant_details.php?applicant_id=${applicantId}`),

  submit: (payload) =>
    apiRequest('applicants/submit_application.php', {
      method: 'POST',
      body: payload,
    }),

  updateStatus: (payload) =>
    apiRequest('applicants/update_status.php', {
      method: 'POST',
      body: payload,
    }),
};

export const assessmentsApi = {
  list: (params = {}) => {
    const query = new URLSearchParams();
    if (params.applicant_id) query.append('applicant_id', params.applicant_id);
    if (params.result && params.result !== 'All') query.append('result', params.result);
    const qs = query.toString();
    return apiRequest(`assessments/list_assessments.php${qs ? `?${qs}` : ''}`);
  },

  recordScore: (payload) =>
    apiRequest('assessments/record_score.php', {
      method: 'POST',
      body: payload,
    }),
};

export const admissionsApi = {
  listOffers: (params = {}) => {
    const query = new URLSearchParams();
    if (params.status && params.status !== 'All') query.append('status', params.status);
    const qs = query.toString();
    return apiRequest(`admissions/list_offers.php${qs ? `?${qs}` : ''}`);
  },

  issueOffer: (payload) =>
    apiRequest('admissions/issue_offer.php', {
      method: 'POST',
      body: payload,
    }),

  listPayments: (params = {}) => {
    const query = new URLSearchParams();
    if (params.applicant_id) query.append('applicant_id', params.applicant_id);
    if (params.payment_type && params.payment_type !== 'All') query.append('payment_type', params.payment_type);
    if (params.status && params.status !== 'All') query.append('status', params.status);
    const qs = query.toString();
    return apiRequest(`admissions/list_payments.php${qs ? `?${qs}` : ''}`);
  },

  recordPayment: (payload) =>
    apiRequest('admissions/record_payment.php', {
      method: 'POST',
      body: payload,
    }),

  listEnrollments: (params = {}) => {
    const query = new URLSearchParams();
    if (params.class_id) query.append('class_id', params.class_id);
    if (params.search) query.append('search', params.search);
    const qs = query.toString();
    return apiRequest(`admissions/list_enrollments.php${qs ? `?${qs}` : ''}`);
  },

  finalizeEnrollment: (payload) =>
    apiRequest('admissions/finalize_enrollment.php', {
      method: 'POST',
      body: payload,
    }),
};

export const vacanciesApi = {
  getOverview: (intakeId) => {
    const qs = intakeId ? `?intake_id=${intakeId}` : '';
    return apiRequest(`vacancies/get_overview.php${qs}`);
  },
};

export const dashboardApi = {
  getStats: () => apiRequest('dashboard/stats.php'),
};

export const documentsApi = {
  upload: (formData) =>
    apiRequest('documents/upload.php', {
      method: 'POST',
      body: formData,
    }),
};

export const systemApi = {
  checkDb: () => apiRequest('setup/init_db.php'),
};
