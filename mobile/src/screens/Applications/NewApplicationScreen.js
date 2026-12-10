/**
 * New Application Screen (3-Step Wizard: Student -> Parent -> Class & Submit)
 */

import React, { useState, useEffect } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { applicantsApi, intakesApi } from '../../api/client';
import ClassPicker from '../../components/ClassPicker';

const STEPS = ['Student', 'Parent/Guardian', 'Class & Submit'];

export default function NewApplicationScreen({ navigation }) {
  const [currentStep, setCurrentStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // Intakes and Classes
  const [activeIntake, setActiveIntake] = useState(null);
  const [classes, setClasses] = useState([]);

  // Form State - Step 1: Student
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [otherNames, setOtherNames] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('Male');
  const [previousSchool, setPreviousSchool] = useState('');

  // Form State - Step 2: Parent
  const [relationshipType, setRelationshipType] = useState('Father');
  const [parentName, setParentName] = useState('');
  const [phonePrimary, setPhonePrimary] = useState('');
  const [phoneSecondary, setPhoneSecondary] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [occupation, setOccupation] = useState('');
  const [address, setAddress] = useState('');

  // Form State - Step 3: Class
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedClassObj, setSelectedClassObj] = useState(null);

  // Errors
  const [errors, setErrors] = useState({});

  useEffect(() => {
    intakesApi.getActiveIntakes().then((res) => {
      if (res?.data) {
        setActiveIntake(res.data.active_intake);
        setClasses(res.data.classes || []);
      }
    });
  }, []);

  const validateStep = (step) => {
    const errs = {};
    if (step === 0) {
      if (!firstName.trim()) errs.firstName = 'First name is required';
      if (!lastName.trim()) errs.lastName = 'Last name is required';
      if (!dateOfBirth.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth.trim())) {
        errs.dateOfBirth = 'Date of birth is required (format: YYYY-MM-DD)';
      }
    } else if (step === 1) {
      if (!parentName.trim()) errs.parentName = 'Parent/Guardian full name is required';
      if (!phonePrimary.trim()) errs.phonePrimary = 'Primary phone number is required';
    } else if (step === 2) {
      if (!selectedClassId) errs.classId = 'Please select a class to apply for';
      if (!activeIntake) errs.intake = 'No active intake available for admission';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCurrentStep((prev) => Math.min(prev + 1, STEPS.length - 1));
    }
  };

  const handlePrev = () => {
    setErrors({});
    setCurrentStep((prev) => Math.max(prev - 1, 0));
  };

  const handleSubmit = async () => {
    if (!validateStep(2)) return;

    setSubmitting(true);
    try {
      const payload = {
        intake_id: activeIntake.intake_id,
        applied_class_id: selectedClassId,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        other_names: otherNames.trim() || null,
        date_of_birth: dateOfBirth.trim(),
        gender,
        previous_school: previousSchool.trim() || null,
        parents: [
          {
            relationship_type: relationshipType,
            full_name: parentName.trim(),
            phone_primary: phonePrimary.trim(),
            phone_secondary: phoneSecondary.trim() || null,
            email: parentEmail.trim() || null,
            occupation: occupation.trim() || null,
            residential_address: address.trim() || null,
            is_primary_contact: 1,
          },
        ],
      };

      const res = await applicantsApi.submit(payload);
      if (res && res.success) {
        Alert.alert(
          'Application Registered',
          `Application ${res.data.application_no} for ${firstName} ${lastName} has been submitted successfully!`,
          [
            {
              text: 'Open Profile',
              onPress: () =>
                navigation.replace('ApplicantDetailsScreen', {
                  applicantId: res.data.applicant_id,
                }),
            },
          ]
        );
      }
    } catch (err) {
      Alert.alert('Submission Error', err.message || 'Failed to submit application.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        {/* Step Indicator Header */}
        <View style={styles.stepperContainer}>
          {STEPS.map((name, index) => {
            const isActive = currentStep === index;
            const isCompleted = currentStep > index;
            return (
              <View key={name} style={styles.stepItem}>
                <View
                  style={[
                    styles.stepCircle,
                    isActive && styles.stepCircleActive,
                    isCompleted && styles.stepCircleCompleted,
                  ]}
                >
                  {isCompleted ? (
                    <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                  ) : (
                    <Text
                      style={[
                        styles.stepNum,
                        isActive && styles.stepNumActive,
                      ]}
                    >
                      {index + 1}
                    </Text>
                  )}
                </View>
                <Text
                  style={[
                    styles.stepLabel,
                    isActive && styles.stepLabelActive,
                  ]}
                  numberOfLines={1}
                >
                  {name}
                </Text>
              </View>
            );
          })}
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* STEP 1: Student Information */}
          {currentStep === 0 && (
            <View style={styles.card}>
              <Text style={styles.stepHeader}>Step 1: Student Information</Text>
              <Text style={styles.stepSubtitle}>
                Enter the personal particulars of the applicant
              </Text>

              <View style={styles.fieldRow}>
                <View style={[styles.field, { flex: 1, marginRight: 8 }]}>
                  <Text style={styles.label}>First Name *</Text>
                  <TextInput
                    style={[styles.input, errors.firstName && styles.inputError]}
                    placeholder="e.g. Liam"
                    placeholderTextColor="#94A3B8"
                    value={firstName}
                    onChangeText={setFirstName}
                  />
                  {errors.firstName && <Text style={styles.errorText}>{errors.firstName}</Text>}
                </View>

                <View style={[styles.field, { flex: 1 }]}>
                  <Text style={styles.label}>Last Name *</Text>
                  <TextInput
                    style={[styles.input, errors.lastName && styles.inputError]}
                    placeholder="e.g. Kato"
                    placeholderTextColor="#94A3B8"
                    value={lastName}
                    onChangeText={setLastName}
                  />
                  {errors.lastName && <Text style={styles.errorText}>{errors.lastName}</Text>}
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Other / Middle Names</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Optional middle names"
                  placeholderTextColor="#94A3B8"
                  value={otherNames}
                  onChangeText={setOtherNames}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Date of Birth * (YYYY-MM-DD)</Text>
                <TextInput
                  style={[styles.input, errors.dateOfBirth && styles.inputError]}
                  placeholder="e.g. 2019-04-12"
                  placeholderTextColor="#94A3B8"
                  value={dateOfBirth}
                  onChangeText={setDateOfBirth}
                />
                {errors.dateOfBirth && (
                  <Text style={styles.errorText}>{errors.dateOfBirth}</Text>
                )}
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Gender</Text>
                <View style={styles.pillGroup}>
                  {['Male', 'Female'].map((g) => (
                    <TouchableOpacity
                      key={g}
                      style={[
                        styles.genderPill,
                        gender === g && styles.genderPillActive,
                      ]}
                      onPress={() => setGender(g)}
                    >
                      <Ionicons
                        name={g === 'Male' ? 'male-outline' : 'female-outline'}
                        size={16}
                        color={gender === g ? '#FFFFFF' : '#64748B'}
                      />
                      <Text
                        style={[
                          styles.genderPillText,
                          gender === g && styles.genderPillTextActive,
                        ]}
                      >
                        {g}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Previous School Attended</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Bright Kids Kindergarten"
                  placeholderTextColor="#94A3B8"
                  value={previousSchool}
                  onChangeText={setPreviousSchool}
                />
              </View>
            </View>
          )}

          {/* STEP 2: Parent / Guardian Information */}
          {currentStep === 1 && (
            <View style={styles.card}>
              <Text style={styles.stepHeader}>Step 2: Parent / Guardian Contact</Text>
              <Text style={styles.stepSubtitle}>
                Primary contact details for communication, notices, and billing
              </Text>

              <View style={styles.field}>
                <Text style={styles.label}>Relationship to Student</Text>
                <View style={styles.pillGroup}>
                  {['Father', 'Mother', 'Guardian', 'Sponsor'].map((rel) => (
                    <TouchableOpacity
                      key={rel}
                      style={[
                        styles.relPill,
                        relationshipType === rel && styles.relPillActive,
                      ]}
                      onPress={() => setRelationshipType(rel)}
                    >
                      <Text
                        style={[
                          styles.relPillText,
                          relationshipType === rel && styles.relPillTextActive,
                        ]}
                      >
                        {rel}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Full Name *</Text>
                <TextInput
                  style={[styles.input, errors.parentName && styles.inputError]}
                  placeholder="e.g. Arthur Kato"
                  placeholderTextColor="#94A3B8"
                  value={parentName}
                  onChangeText={setParentName}
                />
                {errors.parentName && <Text style={styles.errorText}>{errors.parentName}</Text>}
              </View>

              <View style={styles.fieldRow}>
                <View style={[styles.field, { flex: 1, marginRight: 8 }]}>
                  <Text style={styles.label}>Primary Phone *</Text>
                  <TextInput
                    style={[styles.input, errors.phonePrimary && styles.inputError]}
                    placeholder="+256 701 ..."
                    placeholderTextColor="#94A3B8"
                    keyboardType="phone-pad"
                    value={phonePrimary}
                    onChangeText={setPhonePrimary}
                  />
                  {errors.phonePrimary && (
                    <Text style={styles.errorText}>{errors.phonePrimary}</Text>
                  )}
                </View>

                <View style={[styles.field, { flex: 1 }]}>
                  <Text style={styles.label}>Secondary Phone</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Optional"
                    placeholderTextColor="#94A3B8"
                    keyboardType="phone-pad"
                    value={phoneSecondary}
                    onChangeText={setPhoneSecondary}
                  />
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Email Address</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. parent@gmail.com"
                  placeholderTextColor="#94A3B8"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={parentEmail}
                  onChangeText={setParentEmail}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Occupation / Employer</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Civil Engineer"
                  placeholderTextColor="#94A3B8"
                  value={occupation}
                  onChangeText={setOccupation}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Residential Address</Text>
                <TextInput
                  style={[styles.input, { height: 64, textAlignVertical: 'top' }]}
                  placeholder="e.g. Plot 14, Ntinda Ministers Village"
                  placeholderTextColor="#94A3B8"
                  multiline
                  value={address}
                  onChangeText={setAddress}
                />
              </View>
            </View>
          )}

          {/* STEP 3: Class & Submit */}
          {currentStep === 2 && (
            <View style={styles.card}>
              <Text style={styles.stepHeader}>Step 3: Class Selection & Review</Text>
              <Text style={styles.stepSubtitle}>
                Select the target intake and class level for this applicant
              </Text>

              {/* Intake Info Card */}
              {activeIntake ? (
                <View style={styles.intakeCard}>
                  <Ionicons name="calendar-outline" size={20} color="#2563EB" />
                  <View style={{ marginLeft: 10, flex: 1 }}>
                    <Text style={styles.intakeCardTitle}>{activeIntake.intake_name}</Text>
                    <Text style={styles.intakeCardSub}>
                      {activeIntake.term_name} • {activeIntake.academic_year}
                    </Text>
                  </View>
                  <View style={styles.openBadge}>
                    <Text style={styles.openBadgeText}>Open</Text>
                  </View>
                </View>
              ) : null}

              {/* Class Picker */}
              <ClassPicker
                label="Target Class & Stream *"
                classes={classes}
                selectedClassId={selectedClassId}
                error={errors.classId}
                onSelect={(id, item) => {
                  setSelectedClassId(id);
                  setSelectedClassObj(item);
                }}
              />

              {/* Review Summary */}
              <View style={styles.reviewBox}>
                <Text style={styles.reviewHeader}>Summary Confirmation</Text>

                <View style={styles.reviewRow}>
                  <Text style={styles.reviewKey}>Applicant:</Text>
                  <Text style={styles.reviewVal}>
                    {firstName} {lastName} ({gender}, DOB: {dateOfBirth})
                  </Text>
                </View>

                <View style={styles.reviewRow}>
                  <Text style={styles.reviewKey}>Contact:</Text>
                  <Text style={styles.reviewVal}>
                    {relationshipType} - {parentName} ({phonePrimary})
                  </Text>
                </View>

                <View style={styles.reviewRow}>
                  <Text style={styles.reviewKey}>Target Class:</Text>
                  <Text style={styles.reviewValHighlight}>
                    {selectedClassObj ? `${selectedClassObj.class_name} (${selectedClassObj.stream || 'Standard'})` : 'None chosen yet'}
                  </Text>
                </View>
              </View>
            </View>
          )}
        </ScrollView>

        {/* Footer Navigation Buttons */}
        <View style={styles.footer}>
          {currentStep > 0 ? (
            <TouchableOpacity
              style={styles.backBtn}
              onPress={handlePrev}
              disabled={submitting}
            >
              <Ionicons name="arrow-back" size={18} color="#475569" />
              <Text style={styles.backBtnText}>Back</Text>
            </TouchableOpacity>
          ) : (
            <View style={{ flex: 1 }} />
          )}

          {currentStep < STEPS.length - 1 ? (
            <TouchableOpacity
              style={styles.nextBtn}
              onPress={handleNext}
            >
              <Text style={styles.nextBtnText}>Continue</Text>
              <Ionicons name="arrow-forward" size={18} color="#FFFFFF" style={{ marginLeft: 6 }} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
              onPress={handleSubmit}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle-outline" size={20} color="#FFFFFF" />
                  <Text style={styles.submitBtnText}>Submit Application</Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  stepperContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    justifyContent: 'space-between',
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  stepCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  stepCircleActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  stepCircleCompleted: {
    backgroundColor: '#10B981',
    borderColor: '#10B981',
  },
  stepNum: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  stepNumActive: {
    color: '#FFFFFF',
  },
  stepLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
  },
  stepLabelActive: {
    color: '#0F172A',
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 24,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  stepHeader: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  stepSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
    marginBottom: 16,
  },
  fieldRow: {
    flexDirection: 'row',
  },
  field: {
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  inputError: {
    borderColor: '#EF4444',
  },
  errorText: {
    fontSize: 11,
    color: '#EF4444',
    marginTop: 4,
  },
  pillGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  genderPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  genderPillActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  genderPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  genderPillTextActive: {
    color: '#FFFFFF',
  },
  relPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  relPillActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  relPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  relPillTextActive: {
    color: '#FFFFFF',
  },
  intakeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  intakeCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E40AF',
  },
  intakeCardSub: {
    fontSize: 11,
    color: '#3B82F6',
    marginTop: 2,
  },
  openBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  openBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803D',
  },
  reviewBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 14,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  reviewHeader: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  reviewRow: {
    marginBottom: 6,
  },
  reviewKey: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  reviewVal: {
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '500',
    marginTop: 1,
  },
  reviewValHighlight: {
    fontSize: 14,
    color: '#2563EB',
    fontWeight: '700',
    marginTop: 1,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  backBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
    marginLeft: 6,
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2563EB',
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 12,
  },
  nextBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10B981',
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 6,
  },
  submitBtnDisabled: {
    opacity: 0.7,
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
