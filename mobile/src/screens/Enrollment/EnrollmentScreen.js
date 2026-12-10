/**
 * Enrollment Screen
 * Atomic Enrollment Conversion, Official Admission Number Issuance & Enrolled Student Directory
 */

import React, { useState, useEffect, useCallback } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { admissionsApi, applicantsApi, intakesApi } from '../../api/client';
import ClassPicker from '../../components/ClassPicker';

export default function EnrollmentScreen({ navigation, route }) {
  const preselectedApplicantId = route?.params?.preselectedApplicantId;
  const [activeTab, setActiveTab] = useState(preselectedApplicantId ? 'enroll' : 'directory');

  // Form State
  const [applicantId, setApplicantId] = useState(preselectedApplicantId ? String(preselectedApplicantId) : '');
  const [classId, setClassId] = useState('');
  const [enrollmentDate, setEnrollmentDate] = useState(new Date().toISOString().split('T')[0]);
  const [customAdmNo, setCustomAdmNo] = useState('');
  const [enrolling, setEnrolling] = useState(false);

  // Eligible Applicants & Classes
  const [eligibleList, setEligibleList] = useState([]);
  const [classes, setClasses] = useState([]);
  const [selectedApplicant, setSelectedApplicant] = useState(null);

  // Directory State
  const [enrollments, setEnrollments] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedFilterClass, setSelectedFilterClass] = useState('');
  const [loadingDirectory, setLoadingDirectory] = useState(false);

  useEffect(() => {
    if (route?.params?.preselectedApplicantId) {
      setApplicantId(String(route.params.preselectedApplicantId));
      setActiveTab('enroll');
    }
  }, [route?.params?.preselectedApplicantId]);

  useEffect(() => {
    // Load applicants eligible for enrollment
    applicantsApi.list({}).then((res) => {
      if (res?.data?.applicants) {
        const eligible = res.data.applicants.filter(
          (a) => a.application_status !== 'Enrolled' && a.application_status !== 'Rejected'
        );
        setEligibleList(eligible);

        if (preselectedApplicantId) {
          const match = eligible.find((a) => String(a.applicant_id) === String(preselectedApplicantId));
          if (match) {
            setSelectedApplicant(match);
            setClassId(String(match.applied_class_id));
          }
        }
      }
    });

    intakesApi.getActiveIntakes().then((res) => {
      if (res?.data?.classes) setClasses(res.data.classes);
    });
  }, [preselectedApplicantId]);

  const fetchDirectory = useCallback(async () => {
    setLoadingDirectory(true);
    try {
      const res = await admissionsApi.listEnrollments({
        class_id: selectedFilterClass || undefined,
        search: search.trim() || undefined,
      });
      if (res && res.success && res.data) {
        setEnrollments(res.data.enrollments || []);
      }
    } catch (err) {
      console.warn('Failed to load directory', err);
    } finally {
      setLoadingDirectory(false);
    }
  }, [selectedFilterClass, search]);

  useEffect(() => {
    if (activeTab === 'directory') {
      fetchDirectory();
    }
  }, [activeTab, fetchDirectory]);

  const handleFinalize = async () => {
    if (!applicantId) {
      Alert.alert('Required', 'Please select an applicant to enroll.');
      return;
    }
    if (!classId) {
      Alert.alert('Required', 'Please select an assigned class.');
      return;
    }

    setEnrolling(true);
    try {
      const res = await admissionsApi.finalizeEnrollment({
        applicant_id: parseInt(applicantId, 10),
        class_id: parseInt(classId, 10),
        enrollment_date: enrollmentDate,
        admission_no: customAdmNo.trim() || undefined,
      });

      if (res && res.success) {
        Alert.alert(
          'Student Enrolled!',
          `Official Admission ID: ${res.data.admission_no}\nStudent: ${res.data.student_name}\nSeat has been allocated.`,
          [
            {
              text: 'View Directory',
              onPress: () => {
                setActiveTab('directory');
                fetchDirectory();
              },
            },
          ]
        );
        setCustomAdmNo('');
      }
    } catch (err) {
      Alert.alert('Enrollment Error', err.message || 'Failed to finalize enrollment');
    } finally {
      setEnrolling(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top Toggle Bar */}
      <View style={styles.segmentBar}>
        <TouchableOpacity
          style={[styles.segmentBtn, activeTab === 'directory' && styles.segmentBtnActive]}
          onPress={() => setActiveTab('directory')}
        >
          <Ionicons
            name="people-outline"
            size={16}
            color={activeTab === 'directory' ? '#FFFFFF' : '#64748B'}
          />
          <Text
            style={[
              styles.segmentText,
              activeTab === 'directory' && styles.segmentTextActive,
            ]}
          >
            Enrolled Directory
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.segmentBtn, activeTab === 'enroll' && styles.segmentBtnActive]}
          onPress={() => setActiveTab('enroll')}
        >
          <Ionicons
            name="ribbon-outline"
            size={16}
            color={activeTab === 'enroll' ? '#FFFFFF' : '#64748B'}
          />
          <Text
            style={[
              styles.segmentText,
              activeTab === 'enroll' && styles.segmentTextActive,
            ]}
          >
            Finalize Enrollment
          </Text>
        </TouchableOpacity>
      </View>

      {/* FINALIZE ENROLLMENT FORM */}
      {activeTab === 'enroll' ? (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Finalize Student Enrollment</Text>
            <Text style={styles.cardSubtitle}>
              Atomically increments class allocated vacancies, mints official Admission Number, and closes intake seat
            </Text>

            {/* Candidate Selector */}
            <View style={styles.field}>
              <Text style={styles.label}>Select Candidate *</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {eligibleList.map((a) => {
                  const isSelected = String(a.applicant_id) === String(applicantId);
                  return (
                    <TouchableOpacity
                      key={a.applicant_id}
                      style={[
                        styles.applicantChip,
                        isSelected && styles.applicantChipActive,
                      ]}
                      onPress={() => {
                        setApplicantId(String(a.applicant_id));
                        setSelectedApplicant(a);
                        setClassId(String(a.applied_class_id));
                      }}
                    >
                      <Text
                        style={[
                          styles.applicantChipName,
                          isSelected && styles.applicantChipNameActive,
                        ]}
                      >
                        {a.full_name}
                      </Text>
                      <Text style={styles.applicantChipMeta}>
                        {a.application_no} • {a.application_status}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
              {selectedApplicant ? (
                <View style={styles.selectedBox}>
                  <Ionicons name="checkmark-circle" size={18} color="#4338CA" />
                  <Text style={styles.selectedText}>
                    Selected: {selectedApplicant.full_name} ({selectedApplicant.gender}, Age: {selectedApplicant.age_years})
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Target Class Picker */}
            <ClassPicker
              label="Assigned Official Class & Stream *"
              classes={classes}
              selectedClassId={classId}
              onSelect={(id) => setClassId(String(id))}
            />

            {/* Custom or Auto Admission Number */}
            <View style={styles.field}>
              <Text style={styles.label}>Official Admission No (Leave blank for auto KAS/2026/XXXX)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. KAS/2026/0402"
                placeholderTextColor="#94A3B8"
                value={customAdmNo}
                onChangeText={setCustomAdmNo}
              />
            </View>

            {/* Date */}
            <View style={styles.field}>
              <Text style={styles.label}>Enrollment Date (YYYY-MM-DD)</Text>
              <TextInput
                style={styles.input}
                value={enrollmentDate}
                onChangeText={setEnrollmentDate}
              />
            </View>

            {/* Atomic Action Info Note */}
            <View style={styles.atomicNote}>
              <Ionicons name="information-circle" size={20} color="#2563EB" />
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={styles.atomicNoteTitle}>Atomic 3NF Transaction</Text>
                <Text style={styles.atomicNoteText}>
                  This action commits a row to enrolled_students, sets applicant status to Enrolled, allocates 1 seat in intake_vacancies, and archives any active waitlist entry.
                </Text>
              </View>
            </View>

            {/* Submit Button */}
            <TouchableOpacity
              style={[styles.enrollBtn, enrolling && styles.enrollBtnDisabled]}
              onPress={handleFinalize}
              disabled={enrolling}
            >
              {enrolling ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <Ionicons name="ribbon" size={20} color="#FFFFFF" />
                  <Text style={styles.enrollBtnText}>Complete Official Enrollment</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      ) : (
        /* DIRECTORY TAB */
        <View style={{ flex: 1 }}>
          {/* Search Box */}
          <View style={styles.searchBar}>
            <Ionicons name="search-outline" size={18} color="#94A3B8" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search by student name or KAS/2026/..."
              placeholderTextColor="#94A3B8"
              value={search}
              onChangeText={setSearch}
            />
            {search.length > 0 ? (
              <TouchableOpacity onPress={() => setSearch('')}>
                <Ionicons name="close-circle" size={18} color="#94A3B8" />
              </TouchableOpacity>
            ) : null}
          </View>

          {loadingDirectory ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#2563EB" />
            </View>
          ) : (
            <FlatList
              data={enrollments}
              keyExtractor={(item) => String(item.enrollment_id)}
              contentContainerStyle={styles.listContent}
              renderItem={({ item }) => (
                <View style={styles.enrollmentCard}>
                  <View style={styles.cardTop}>
                    <View style={styles.admNoBadge}>
                      <Ionicons name="ribbon" size={13} color="#4338CA" />
                      <Text style={styles.admNoBadgeText}>{item.admission_no}</Text>
                    </View>
                    <View style={styles.activePill}>
                      <Text style={styles.activePillText}>{item.student_status}</Text>
                    </View>
                  </View>

                  <Text style={styles.studentName}>{item.student_name}</Text>
                  <Text style={styles.classInfo}>
                    {item.class_display} • Teacher: {item.class_teacher || 'N/A'}
                  </Text>

                  {item.primary_parent_name ? (
                    <Text style={styles.parentInfo}>
                      Contact: {item.primary_parent_name} ({item.primary_parent_phone})
                    </Text>
                  ) : null}

                  <View style={styles.cardFooter}>
                    <Text style={styles.appRef}>Ref: {item.application_no}</Text>
                    <Text style={styles.enrolledDate}>Enrolled: {item.enrollment_date}</Text>
                  </View>
                </View>
              )}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Ionicons name="school-outline" size={48} color="#CBD5E1" />
                  <Text style={styles.emptyText}>No enrolled students matching criteria</Text>
                </View>
              }
            />
          )}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  segmentBar: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    margin: 14,
    borderRadius: 12,
    padding: 3,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  segmentBtnActive: {
    backgroundColor: '#2563EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  segmentTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  cardSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    marginBottom: 16,
    lineHeight: 17,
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
  applicantChip: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
  },
  applicantChipActive: {
    backgroundColor: '#EEF2FF',
    borderColor: '#4338CA',
  },
  applicantChipName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  applicantChipNameActive: {
    color: '#4338CA',
  },
  applicantChipMeta: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  selectedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    padding: 8,
    borderRadius: 8,
    marginTop: 6,
    gap: 6,
  },
  selectedText: {
    fontSize: 12,
    color: '#4338CA',
    fontWeight: '600',
    flex: 1,
  },
  atomicNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 12,
    padding: 12,
    marginTop: 6,
    marginBottom: 16,
  },
  atomicNoteTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  atomicNoteText: {
    fontSize: 11,
    color: '#1E40AF',
    marginTop: 2,
    lineHeight: 15,
  },
  enrollBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4338CA',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  enrollBtnDisabled: {
    opacity: 0.7,
  },
  enrollBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 14,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    color: '#0F172A',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    paddingHorizontal: 14,
    paddingBottom: 40,
  },
  enrollmentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  admNoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 4,
  },
  admNoBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#4338CA',
    fontFamily: 'monospace',
  },
  activePill: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  activePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803D',
  },
  studentName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  classInfo: {
    fontSize: 12,
    color: '#2563EB',
    fontWeight: '600',
  },
  parentInfo: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 4,
  },
  cardFooter: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    marginTop: 8,
    paddingTop: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  appRef: {
    fontSize: 11,
    color: '#94A3B8',
    fontFamily: 'monospace',
  },
  enrolledDate: {
    fontSize: 11,
    color: '#64748B',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 50,
  },
  emptyText: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 8,
  },
});
