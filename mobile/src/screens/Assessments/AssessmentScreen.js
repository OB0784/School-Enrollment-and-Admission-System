/**
 * Assessment Screen
 * Schedule, Evaluate, Record Entrance Exam Scores & Review Assessment Results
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
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { assessmentsApi, applicantsApi, getStoredAuth } from '../../api/client';
import StatusBadge from '../../components/StatusBadge';

export default function AssessmentScreen({ navigation, route }) {
  const preselectedApplicantId = route?.params?.preselectedApplicantId;
  const [viewMode, setViewMode] = useState(preselectedApplicantId ? 'record' : 'history');

  // Form State
  const [applicantId, setApplicantId] = useState(preselectedApplicantId ? String(preselectedApplicantId) : '');
  const [assessmentType, setAssessmentType] = useState('Written Exam');
  const [assessmentDate, setAssessmentDate] = useState(new Date().toISOString().split('T')[0]);
  const [scoreObtained, setScoreObtained] = useState('');
  const [maxScore, setMaxScore] = useState('100');
  const [examinerName, setExaminerName] = useState('');
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // History State
  const [history, setHistory] = useState([]);
  const [resultFilter, setResultFilter] = useState('All');
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Applicant picker modal / search
  const [applicantsList, setApplicantsList] = useState([]);
  const [selectedApplicantObj, setSelectedApplicantObj] = useState(null);

  useEffect(() => {
    getStoredAuth().then((auth) => {
      if (auth.user?.full_name) {
        setExaminerName(auth.user.full_name);
      }
    });

    applicantsApi.list({}).then((res) => {
      if (res?.data?.applicants) {
        setApplicantsList(res.data.applicants);
        if (preselectedApplicantId) {
          const found = res.data.applicants.find(
            (a) => String(a.applicant_id) === String(preselectedApplicantId)
          );
          if (found) setSelectedApplicantObj(found);
        }
      }
    });
  }, [preselectedApplicantId]);

  useEffect(() => {
    if (route?.params?.preselectedApplicantId) {
      setApplicantId(String(route.params.preselectedApplicantId));
      setViewMode('record');
    }
  }, [route?.params?.preselectedApplicantId]);

  const fetchHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await assessmentsApi.list({
        result: resultFilter,
      });
      if (res && res.success && res.data) {
        setHistory(res.data.assessments || []);
      }
    } catch (err) {
      console.warn('Failed to load assessments', err);
    } finally {
      setLoadingHistory(false);
    }
  }, [resultFilter]);

  useEffect(() => {
    if (viewMode === 'history') {
      fetchHistory();
    }
  }, [viewMode, fetchHistory]);

  const scoreNum = parseFloat(scoreObtained) || 0;
  const maxNum = parseFloat(maxScore) || 100;
  const calcPct = maxNum > 0 ? (scoreNum / maxNum) * 100 : 0;
  const predictedResult = calcPct >= 50 ? 'Passed' : calcPct >= 40 ? 'Borderline' : 'Failed';

  const handleSubmitScore = async () => {
    if (!applicantId) {
      Alert.alert('Required', 'Please select an applicant.');
      return;
    }
    if (scoreObtained === '' || isNaN(scoreNum) || scoreNum < 0 || scoreNum > maxNum) {
      Alert.alert('Invalid Score', `Please enter a valid score between 0 and ${maxNum}.`);
      return;
    }
    if (!examinerName.trim()) {
      Alert.alert('Required', 'Please enter examiner name.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await assessmentsApi.recordScore({
        applicant_id: parseInt(applicantId, 10),
        assessment_type: assessmentType,
        assessment_date: assessmentDate,
        score_obtained: scoreNum,
        max_score: maxNum,
        examiner_name: examinerName.trim(),
        remarks: remarks.trim(),
        assessment_result: predictedResult,
      });

      if (res && res.success) {
        Alert.alert(
          'Assessment Recorded',
          `Score of ${scoreNum}/${maxNum} (${predictedResult}) logged successfully.`,
          [
            {
              text: 'View History',
              onPress: () => {
                setViewMode('history');
                fetchHistory();
              },
            },
          ]
        );
        setScoreObtained('');
        setRemarks('');
      }
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to record assessment score');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top Toggle Bar */}
      <View style={styles.topToggle}>
        <TouchableOpacity
          style={[styles.toggleBtn, viewMode === 'record' && styles.toggleBtnActive]}
          onPress={() => setViewMode('record')}
        >
          <Ionicons
            name="create-outline"
            size={16}
            color={viewMode === 'record' ? '#FFFFFF' : '#64748B'}
          />
          <Text
            style={[
              styles.toggleBtnText,
              viewMode === 'record' && styles.toggleBtnTextActive,
            ]}
          >
            Record Score
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.toggleBtn, viewMode === 'history' && styles.toggleBtnActive]}
          onPress={() => setViewMode('history')}
        >
          <Ionicons
            name="list-outline"
            size={16}
            color={viewMode === 'history' ? '#FFFFFF' : '#64748B'}
          />
          <Text
            style={[
              styles.toggleBtnText,
              viewMode === 'history' && styles.toggleBtnTextActive,
            ]}
          >
            History Logs
          </Text>
        </TouchableOpacity>
      </View>

      {/* RECORD MODE */}
      {viewMode === 'record' ? (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView contentContainerStyle={styles.scrollContent}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Entrance Assessment Entry</Text>
              <Text style={styles.cardSubtitle}>
                Evaluate academic and behavioral readiness for admission
              </Text>

              {/* Applicant Picker */}
              <View style={styles.field}>
                <Text style={styles.label}>Select Applicant *</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 6 }}>
                  {applicantsList
                    .filter((a) => !['Enrolled', 'Rejected'].includes(a.application_status))
                    .slice(0, 10)
                    .map((a) => {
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
                            setSelectedApplicantObj(a);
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
                          <Text
                            style={[
                              styles.applicantChipMeta,
                              isSelected && styles.applicantChipMetaActive,
                            ]}
                          >
                            {a.class_display}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                </ScrollView>
                {selectedApplicantObj ? (
                  <View style={styles.selectedApplicantBox}>
                    <Ionicons name="checkmark-circle" size={18} color="#2563EB" />
                    <Text style={styles.selectedApplicantText}>
                      {selectedApplicantObj.full_name} ({selectedApplicantObj.application_no}) - Applied: {selectedApplicantObj.class_display}
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* Assessment Type Pills */}
              <View style={styles.field}>
                <Text style={styles.label}>Assessment Type</Text>
                <View style={styles.pillGroup}>
                  {['Written Exam', 'Interview', 'Oral Test'].map((t) => (
                    <TouchableOpacity
                      key={t}
                      style={[
                        styles.typePill,
                        assessmentType === t && styles.typePillActive,
                      ]}
                      onPress={() => setAssessmentType(t)}
                    >
                      <Text
                        style={[
                          styles.typePillText,
                          assessmentType === t && styles.typePillTextActive,
                        ]}
                      >
                        {t}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Score & Max Score */}
              <View style={styles.fieldRow}>
                <View style={[styles.field, { flex: 1, marginRight: 8 }]}>
                  <Text style={styles.label}>Score Obtained *</Text>
                  <TextInput
                    style={styles.scoreInput}
                    placeholder="e.g. 84.5"
                    placeholderTextColor="#94A3B8"
                    keyboardType="numeric"
                    value={scoreObtained}
                    onChangeText={setScoreObtained}
                  />
                </View>

                <View style={[styles.field, { flex: 1 }]}>
                  <Text style={styles.label}>Max Score</Text>
                  <TextInput
                    style={styles.scoreInput}
                    placeholder="100"
                    placeholderTextColor="#94A3B8"
                    keyboardType="numeric"
                    value={maxScore}
                    onChangeText={setMaxScore}
                  />
                </View>
              </View>

              {/* Calculated Result Preview */}
              {scoreObtained !== '' && !isNaN(scoreNum) ? (
                <View style={styles.resultPreview}>
                  <View>
                    <Text style={styles.previewPct}>{calcPct.toFixed(1)}%</Text>
                    <Text style={styles.previewSub}>Performance Grade</Text>
                  </View>
                  <StatusBadge status={predictedResult} />
                </View>
              ) : null}

              {/* Examiner Name */}
              <View style={styles.field}>
                <Text style={styles.label}>Examiner / Teacher Name *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Dr. Emmanuel Musoke"
                  placeholderTextColor="#94A3B8"
                  value={examinerName}
                  onChangeText={setExaminerName}
                />
              </View>

              {/* Date */}
              <View style={styles.field}>
                <Text style={styles.label}>Assessment Date (YYYY-MM-DD)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#94A3B8"
                  value={assessmentDate}
                  onChangeText={setAssessmentDate}
                />
              </View>

              {/* Remarks */}
              <View style={styles.field}>
                <Text style={styles.label}>Evaluation Remarks & Observations</Text>
                <TextInput
                  style={[styles.input, { height: 72, textAlignVertical: 'top' }]}
                  placeholder="e.g. Strong quantitative logic, prompt articulation, needs attention on handwriting."
                  placeholderTextColor="#94A3B8"
                  multiline
                  value={remarks}
                  onChangeText={setRemarks}
                />
              </View>

              {/* Submit Button */}
              <TouchableOpacity
                style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
                onPress={handleSubmitScore}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <>
                    <Ionicons name="cloud-upload-outline" size={20} color="#FFFFFF" />
                    <Text style={styles.submitBtnText}>Record & Save Assessment</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      ) : (
        /* HISTORY MODE */
        <View style={{ flex: 1 }}>
          {/* Result Filter Tabs */}
          <View style={styles.filterBar}>
            {['All', 'Passed', 'Borderline', 'Failed'].map((r) => {
              const active = resultFilter === r;
              return (
                <TouchableOpacity
                  key={r}
                  style={[styles.filterTab, active && styles.filterTabActive]}
                  onPress={() => setResultFilter(r)}
                >
                  <Text
                    style={[
                      styles.filterTabText,
                      active && styles.filterTabTextActive,
                    ]}
                  >
                    {r}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {loadingHistory ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#2563EB" />
            </View>
          ) : (
            <FlatList
              data={history}
              keyExtractor={(item) => String(item.assessment_id)}
              contentContainerStyle={styles.listContent}
              renderItem={({ item }) => (
                <View style={styles.historyCard}>
                  <View style={styles.historyHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.historyName}>{item.applicant_name}</Text>
                      <Text style={styles.historyMeta}>
                        {item.application_no} • {item.class_display}
                      </Text>
                    </View>
                    <StatusBadge status={item.assessment_result} />
                  </View>

                  <View style={styles.historyScoreRow}>
                    <View style={styles.scorePill}>
                      <Text style={styles.scorePillVal}>
                        {Number(item.score_obtained).toFixed(1)} / {Number(item.max_score).toFixed(0)}
                      </Text>
                      <Text style={styles.scorePillPct}>({item.percentage}%)</Text>
                    </View>
                    <Text style={styles.historyType}>{item.assessment_type}</Text>
                  </View>

                  <Text style={styles.historyExaminer}>
                    Examiner: {item.examiner_name} • Date: {item.assessment_date}
                  </Text>

                  {item.remarks ? (
                    <Text style={styles.historyRemarks}>"{item.remarks}"</Text>
                  ) : null}
                </View>
              )}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Ionicons name="document-text-outline" size={48} color="#CBD5E1" />
                  <Text style={styles.emptyText}>No assessments found</Text>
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
  topToggle: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    margin: 14,
    borderRadius: 12,
    padding: 3,
  },
  toggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  toggleBtnActive: {
    backgroundColor: '#2563EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  toggleBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  toggleBtnTextActive: {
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
  },
  field: {
    marginBottom: 14,
  },
  fieldRow: {
    flexDirection: 'row',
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
  scoreInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 18,
    fontWeight: '700',
    color: '#2563EB',
  },
  pillGroup: {
    flexDirection: 'row',
    gap: 8,
  },
  typePill: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  typePillActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  typePillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  typePillTextActive: {
    color: '#FFFFFF',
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
    backgroundColor: '#EFF6FF',
    borderColor: '#2563EB',
  },
  applicantChipName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  applicantChipNameActive: {
    color: '#1D4ED8',
  },
  applicantChipMeta: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  applicantChipMetaActive: {
    color: '#2563EB',
  },
  selectedApplicantBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    padding: 8,
    borderRadius: 8,
    marginTop: 4,
    gap: 6,
  },
  selectedApplicantText: {
    fontSize: 12,
    color: '#1E40AF',
    fontWeight: '600',
    flex: 1,
  },
  resultPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  previewPct: {
    fontSize: 22,
    fontWeight: '800',
    color: '#2563EB',
  },
  previewSub: {
    fontSize: 11,
    color: '#64748B',
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 8,
    gap: 8,
  },
  submitBtnDisabled: {
    opacity: 0.7,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  filterBar: {
    flexDirection: 'row',
    paddingHorizontal: 14,
    marginBottom: 10,
    gap: 6,
  },
  filterTab: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterTabActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  filterTabText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  filterTabTextActive: {
    color: '#FFFFFF',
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
  historyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  historyName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  historyMeta: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  historyScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  scorePill: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  scorePillVal: {
    fontSize: 17,
    fontWeight: '800',
    color: '#2563EB',
  },
  scorePillPct: {
    fontSize: 12,
    color: '#64748B',
    marginLeft: 4,
  },
  historyType: {
    fontSize: 12,
    color: '#475569',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  historyExaminer: {
    fontSize: 11,
    color: '#64748B',
  },
  historyRemarks: {
    fontSize: 12,
    fontStyle: 'italic',
    color: '#334155',
    marginTop: 6,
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
