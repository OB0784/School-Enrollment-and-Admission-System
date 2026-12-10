/**
 * Login Screen
 * Role-Based Authentication with Demo Role Switcher & Server IP Configurator
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { authApi, getBaseUrl, setBaseUrl, setStoredAuth } from '../../api/client';

const REGISTRATION_RULES = {
  fullName: /^[\p{L}\p{M}][\p{L}\p{M}\s'.-]{1,98}[\p{L}\p{M}.]$/u,
  username: /^(?![._-])[A-Za-z0-9._-]{3,50}(?<![._-])$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
};

const DEMO_ROLES = [
  { label: 'Admin', user: 'admin', pass: 'admin123', role: 'Full System Control' },
  { label: 'Admissions', user: 'admissions', pass: 'admissions123', role: 'Review & Enroll' },
  { label: 'Headteacher', user: 'headteacher', pass: 'head123', role: 'Executive Oversight' },
  { label: 'Bursar', user: 'bursar', pass: 'bursar123', role: 'Fee Verification' },
  { label: 'Examiner', user: 'examiner', pass: 'exam123', role: 'Assessment Scoring' },
];

export default function LoginScreen({ navigation, onLoginSuccess }) {
  const [username, setUsername] = useState('admissions');
  const [password, setPassword] = useState('admissions123');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [authModalVisible, setAuthModalVisible] = useState(false);
  const [authMode, setAuthMode] = useState('register');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authNotice, setAuthNotice] = useState('');
  const [authError, setAuthError] = useState('');
  const [registerForm, setRegisterForm] = useState({
    fullName: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [registerErrors, setRegisterErrors] = useState({});

  // Server IP Config Modal
  const [serverUrl, setServerUrl] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [customIp, setCustomIp] = useState('');

  useEffect(() => {
    getBaseUrl().then((url) => {
      setServerUrl(url);
      setCustomIp(url);
    });
  }, []);

  const handleLogin = async () => {
    if (!username.trim() || !password.trim()) {
      setErrorMessage('Please provide both username and password.');
      return;
    }

    setLoading(true);
    setErrorMessage('');

    try {
      const response = await authApi.login(username.trim(), password);
      if (response && response.success && response.data) {
        const { user, token } = response.data;
        await setStoredAuth(user, token);
        onLoginSuccess?.(user);
        navigation.replace('Main', { userRole: user.role });
      } else {
        setErrorMessage(response?.message || 'Login failed.');
      }
    } catch (err) {
      setErrorMessage(
        err.message || 'Unable to connect to server. Check local LAN IP in settings.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSaveServerUrl = async () => {
    if (!customIp.trim()) {
      Alert.alert('Server URL required', 'Enter the backend address reachable from this device.');
      return;
    }
    try {
      const saved = await setBaseUrl(customIp.trim());
      setServerUrl(saved);
      setModalVisible(false);
      Alert.alert('Server Updated', `Connecting to: ${saved}`);
    } catch (err) {
      Alert.alert('Invalid server URL', err.message || 'Failed to save server URL.');
    }
  };

  const openAuthModal = (mode) => {
    setAuthMode(mode);
    setAuthNotice('');
    setAuthError('');
    setRegisterErrors({});
    setAuthModalVisible(true);
  };

  const validateRegistration = () => {
    const fullName = registerForm.fullName.trim();
    const username = registerForm.username.trim().toLowerCase();
    const email = registerForm.email.trim().toLowerCase();
    const { password, confirmPassword } = registerForm;
    const errors = {};

    if (!REGISTRATION_RULES.fullName.test(fullName)) {
      errors.full_name = 'Enter a valid full name of 3-100 characters.';
    }
    if (!REGISTRATION_RULES.username.test(username)) {
      errors.username = 'Use 3-50 letters/numbers; dots, underscores, or hyphens may be included.';
    }
    if (!REGISTRATION_RULES.email.test(email) || email.length > 100) {
      errors.email = 'Enter a valid email address.';
    }
    if (password.length < 10 || password.length > 72) {
      errors.password = 'Password must be 10-72 characters.';
    } else if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
      errors.password = 'Include uppercase, lowercase, number, and symbol characters.';
    }
    if (confirmPassword !== password) {
      errors.confirm_password = 'The passwords do not match.';
    }

    setRegisterErrors(errors);
    return errors;
  };

  const handleRegister = async () => {
    const validationErrors = validateRegistration();
    if (Object.keys(validationErrors).length > 0) {
      setAuthError('Correct the highlighted registration details.');
      return;
    }

    const fullName = registerForm.fullName.trim();
    const username = registerForm.username.trim().toLowerCase();
    const email = registerForm.email.trim().toLowerCase();

    setAuthSubmitting(true);
    setAuthError('');
    setAuthNotice('');
    try {
      const response = await authApi.register({
        full_name: fullName,
        username,
        email,
        password: registerForm.password,
        confirm_password: registerForm.confirmPassword,
      });
      setRegisterErrors({});
      setRegisterForm({
        fullName: '',
        username: '',
        email: '',
        password: '',
        confirmPassword: '',
      });
      setAuthNotice(response.message || 'Your request was sent for administrator approval.');
    } catch (err) {
      setRegisterErrors(err.errors || {});
      setAuthError(err.message || 'Unable to submit the registration request.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handlePasswordResetRequest = async () => {
    if (!recoveryEmail.trim()) {
      setAuthError('Enter the email address on your account.');
      return;
    }

    setAuthSubmitting(true);
    setAuthError('');
    setAuthNotice('');
    try {
      const response = await authApi.requestPasswordReset(recoveryEmail.trim());
      setAuthNotice(
        response.message ||
          'If the address matches an account, a password reset link will be sent.'
      );
    } catch (err) {
      setAuthError(err.message || 'Unable to request a password reset.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const selectDemoRole = (role) => {
    setUsername(role.user);
    setPassword(role.pass);
    setErrorMessage('');
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Brand Header */}
        <View style={styles.brandHeader}>
          <View style={styles.logoBadge}>
            <Ionicons name="school" size={40} color="#2563EB" />
          </View>
          <Text style={styles.schoolName}>KINGSWAY ACADEMY</Text>
          <Text style={styles.systemTitle}>
            School Admission & Enrollment Management System (AEMS)
          </Text>
          <Text style={styles.academicYearBadge}>Academic Year 2026/2027</Text>
        </View>

        {/* Server IP Pill */}
        <TouchableOpacity
          style={styles.serverPill}
          onPress={() => setModalVisible(true)}
          activeOpacity={0.7}
        >
         
        </TouchableOpacity>

        {/* Card */}
        <View style={styles.card}>
          <Text style={styles.cardHeading}>Sign In to Staff Portal</Text>
          <Text style={styles.cardSubheading}>
            Enter credentials to manage admissions, assessments, and enrollments
          </Text>

          {errorMessage ? (
            <View style={styles.errorAlert}>
              <Ionicons name="alert-circle" size={18} color="#BE123C" />
              <Text style={styles.errorAlertText}>{errorMessage}</Text>
            </View>
          ) : null}

          {/* Username Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Username or Email</Text>
            <View style={styles.inputWrapper}>
              <Ionicons
                name="person-outline"
                size={18}
                color="#64748B"
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="e.g. admin or admissions"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                value={username}
                onChangeText={(v) => {
                  setUsername(v);
                  setErrorMessage('');
                }}
              />
            </View>
          </View>

          {/* Password Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Password</Text>
            <View style={styles.inputWrapper}>
              <Ionicons
                name="lock-closed-outline"
                size={18}
                color="#64748B"
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="Enter password"
                placeholderTextColor="#94A3B8"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  setErrorMessage('');
                }}
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeBtn}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={18}
                  color="#64748B"
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* Login Button */}
          <TouchableOpacity
            style={[styles.loginBtn, loading && styles.loginBtnDisabled]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <>
                <Text style={styles.loginBtnText}>Access Dashboard</Text>
                <Ionicons name="arrow-forward" size={18} color="#FFFFFF" style={{ marginLeft: 6 }} />
              </>
            )}
          </TouchableOpacity>

          <View style={styles.authLinks}>
            <TouchableOpacity onPress={() => openAuthModal('forgot')}>
              <Text style={styles.authLink}>Forgot password?</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => openAuthModal('register')}>
              <Text style={styles.authLink}>Register staff account</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Demo Fast Switcher */}
       
      </ScrollView>

      {/* Server IP Config Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Backend Server LAN IP</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={22} color="#0F172A" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalDesc}>
              Use the computer's LAN address, not localhost. Keep the phone and computer on the same
              Wi-Fi and include the backend folder path.
            </Text>

            <TextInput
              style={styles.modalInput}
              value={customIp}
              onChangeText={setCustomIp}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="http://192.168.1.10/School%20enrollment%20and%20admission/backend"
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalSaveBtn}
                onPress={handleSaveServerUrl}
              >
                <Text style={styles.modalSaveText}>Save Endpoint</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={authModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAuthModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.authModalScroll}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  {authMode === 'register' ? 'Register Staff Account' : 'Reset Password'}
                </Text>
                <TouchableOpacity onPress={() => setAuthModalVisible(false)}>
                  <Ionicons name="close" size={22} color="#0F172A" />
                </TouchableOpacity>
              </View>
              <Text style={styles.modalDesc}>
                {authMode === 'register'
                  ? 'New accounts are created as Admissions Officers and need administrator approval before sign-in.'
                  : 'Enter your account email and we will send a time-limited password reset link.'}
              </Text>

              {authError ? (
                <View style={styles.errorAlert}>
                  <Ionicons name="alert-circle" size={18} color="#BE123C" />
                  <Text style={styles.errorAlertText}>{authError}</Text>
                </View>
              ) : null}
              {authNotice ? (
                <View style={styles.successAlert}>
                  <Ionicons name="checkmark-circle" size={18} color="#15803D" />
                  <Text style={styles.successAlertText}>{authNotice}</Text>
                </View>
              ) : null}

              {authMode === 'register' ? (
                <>
                  <TextInput
                    style={[styles.authModalInput, registerErrors.full_name && styles.authModalInputError]}
                    placeholder="Full name"
                    value={registerForm.fullName}
                    onChangeText={(value) => {
                      setRegisterErrors((errors) => ({ ...errors, full_name: undefined }));
                      setRegisterForm((form) => ({ ...form, fullName: value }));
                    }}
                    autoCapitalize="words"
                    maxLength={100}
                    editable={!authSubmitting}
                  />
                  {registerErrors.full_name ? <Text style={styles.fieldError}>{registerErrors.full_name}</Text> : null}
                  <TextInput
                    style={[styles.authModalInput, registerErrors.username && styles.authModalInputError]}
                    placeholder="Username"
                    value={registerForm.username}
                    onChangeText={(value) => {
                      setRegisterErrors((errors) => ({ ...errors, username: undefined }));
                      setRegisterForm((form) => ({ ...form, username: value }));
                    }}
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={50}
                    editable={!authSubmitting}
                  />
                  {registerErrors.username ? <Text style={styles.fieldError}>{registerErrors.username}</Text> : null}
                  <TextInput
                    style={[styles.authModalInput, registerErrors.email && styles.authModalInputError]}
                    placeholder="Email address"
                    value={registerForm.email}
                    onChangeText={(value) => {
                      setRegisterErrors((errors) => ({ ...errors, email: undefined }));
                      setRegisterForm((form) => ({ ...form, email: value }));
                    }}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={100}
                    editable={!authSubmitting}
                  />
                  {registerErrors.email ? <Text style={styles.fieldError}>{registerErrors.email}</Text> : null}
                  <TextInput
                    style={[styles.authModalInput, registerErrors.password && styles.authModalInputError]}
                    placeholder="Password (10+ characters)"
                    value={registerForm.password}
                    onChangeText={(value) => {
                      setRegisterErrors((errors) => ({ ...errors, password: undefined }));
                      setRegisterForm((form) => ({ ...form, password: value }));
                    }}
                    secureTextEntry
                    autoCapitalize="none"
                    maxLength={72}
                    editable={!authSubmitting}
                  />
                  {registerErrors.password ? <Text style={styles.fieldError}>{registerErrors.password}</Text> : null}
                  <TextInput
                    style={[styles.authModalInput, registerErrors.confirm_password && styles.authModalInputError]}
                    placeholder="Confirm password"
                    value={registerForm.confirmPassword}
                    onChangeText={(value) => {
                      setRegisterErrors((errors) => ({ ...errors, confirm_password: undefined }));
                      setRegisterForm((form) => ({ ...form, confirmPassword: value }));
                    }}
                    secureTextEntry
                    autoCapitalize="none"
                    maxLength={72}
                    editable={!authSubmitting}
                  />
                  {registerErrors.confirm_password ? <Text style={styles.fieldError}>{registerErrors.confirm_password}</Text> : null}
                </>
              ) : (
                <TextInput
                  style={styles.authModalInput}
                  placeholder="Email address"
                  value={recoveryEmail}
                  onChangeText={setRecoveryEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!authSubmitting}
                />
              )}

              <TouchableOpacity
                style={[styles.loginBtn, authSubmitting && styles.loginBtnDisabled]}
                onPress={
                  authMode === 'register' ? handleRegister : handlePasswordResetRequest
                }
                disabled={authSubmitting}
              >
                {authSubmitting ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.loginBtnText}>
                    {authMode === 'register' ? 'Submit for Approval' : 'Send Reset Link'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A', // Premium Navy Slate
  },
  authLinks: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  authLink: {
    color: '#2563EB',
    fontSize: 13,
    fontWeight: '600',
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 40,
    justifyContent: 'center',
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logoBadge: {
    width: 76,
    height: 76,
    borderRadius: 22,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  schoolName: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 1.5,
  },
  systemTitle: {
    fontSize: 13,
    fontWeight: '500',
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 4,
    maxWidth: 280,
  },
  academicYearBadge: {
    marginTop: 10,
    backgroundColor: 'rgba(37, 99, 235, 0.18)',
    borderColor: 'rgba(59, 130, 246, 0.4)',
    borderWidth: 1,
    color: '#93C5FD',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  serverPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: '#1E293B',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 18,
    maxWidth: '95%',
  },
  serverPillText: {
    fontSize: 11,
    color: '#94A3B8',
    marginHorizontal: 8,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    flexShrink: 1,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8,
  },
  cardHeading: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F172A',
  },
  cardSubheading: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
    marginBottom: 16,
  },
  errorAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFE4E6',
    borderWidth: 1,
    borderColor: '#FECDD3',
    padding: 10,
    borderRadius: 10,
    marginBottom: 14,
  },
  errorAlertText: {
    color: '#BE123C',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 8,
    flex: 1,
  },
  successAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    padding: 10,
    borderRadius: 10,
    marginBottom: 14,
  },
  successAlertText: {
    color: '#166534',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 8,
    flex: 1,
  },
  authModalScroll: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  authModalInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 46,
    fontSize: 14,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
    marginBottom: 4,
  },
  authModalInputError: {
    borderColor: '#BE123C',
    backgroundColor: '#FFF1F2',
  },
  fieldError: {
    color: '#BE123C',
    fontSize: 11,
    lineHeight: 15,
    marginBottom: 7,
  },
  inputGroup: {
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  inputIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    height: 46,
    fontSize: 14,
    color: '#0F172A',
  },
  eyeBtn: {
    padding: 8,
  },
  loginBtn: {
    backgroundColor: '#2563EB',
    height: 48,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  loginBtnDisabled: {
    opacity: 0.7,
  },
  loginBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  demoSection: {
    marginTop: 22,
  },
  demoHeading: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 1,
    marginBottom: 10,
    textAlign: 'center',
  },
  demoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  demoPill: {
    width: '48%',
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  demoPillSelected: {
    borderColor: '#2563EB',
    backgroundColor: 'rgba(37, 99, 235, 0.15)',
  },
  demoPillTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#E2E8F0',
  },
  demoPillTitleSelected: {
    color: '#60A5FA',
  },
  demoPillSub: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 2,
  },

  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
  },
  modalDesc: {
    fontSize: 13,
    color: '#64748B',
    marginVertical: 10,
    lineHeight: 18,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
    marginBottom: 16,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  modalCancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginRight: 8,
  },
  modalCancelText: {
    color: '#64748B',
    fontWeight: '600',
  },
  modalSaveBtn: {
    backgroundColor: '#2563EB',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  modalSaveText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
