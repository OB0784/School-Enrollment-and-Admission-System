/**
 * Applicant Details Screen
 * Comprehensive profile tabs: Personal, Parents, Documents, Assessments, Offers, Payments & Enrollment
 */

import React, { useState, useEffect, useCallback } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
  Linking,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { applicantsApi, admissionsApi } from '../../api/client';
import StatusBadge from '../../components/StatusBadge';

const TABS = ['Overview', 'Parents', 'Docs', 'Exams', 'Offer & Fees'];

const STATUS_TRANSITIONS = [
  'Submitted',
  'Under Review',
  'Assessment Scheduled',
  'Offered',
  'Waitlisted',
  'Accepted',
  'Enrolled',
  'Rejected',
];

export default function ApplicantDetailsScreen({ navigation, route }) {
  const applicantId = route?.params?.applicantId;
  const [activeTab, setActiveTab] = useState('Overview');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  // Status Change Modal
  const [statusModalVisible, setStatusModalVisible] = useState(false);
  const [newStatus, setNewStatus] = useState('');
  const [statusRemarks, setStatusRemarks] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const fetchDetails = useCallback(async () => {
    if (!applicantId) return;
    try {
      const res = await applicantsApi.getDetails(applicantId);
      if (res && res.success && res.data) {
        setData(res.data);
        setNewStatus(res.data.applicant.application_status);
      }
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to fetch details');
    } finally {
      setLoading(false);
    }
  }, [applicantId]);

  useEffect(() => {
    fetchDetails();
  }, [fetchDetails]);

  const handleUpdateStatus = async () => {
    if (!newStatus) return;
    setUpdatingStatus(true);
    try {
      const res = await applicantsApi.updateStatus({
        applicant_id: applicantId,
        status: newStatus,
        remarks: statusRemarks.trim(),
      });
      if (res && res.success) {
        setStatusModalVisible(false);
        setStatusRemarks('');
        fetchDetails();
        Alert.alert('Status Updated', `Applicant status changed to ${newStatus}`);
      }
    } catch (err) {
      Alert.alert('Update Failed', err.message || 'Could not update status');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleCall = (phone) => {
    if (!phone) return;
    const clean = phone.replace(/[^0-9+]/g, '');
    Linking.openURL(`tel:${clean}`);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Loading Student Dossier...</Text>
      </View>
    );
  }

  if (!data?.applicant) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.errorTitle}>Applicant Not Found</Text>
      </View>
    );
  }

  const { applicant, parents, documents, assessments, offers, payments, enrollment, waitlist } = data;

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top Profile Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View style={styles.avatarBox}>
            <Text style={styles.avatarText}>
              {applicant.first_name?.charAt(0)}
              {applicant.last_name?.charAt(0)}
            </Text>
          </View>

          <View style={styles.headerInfo}>
            <Text style={styles.applicantName}>{applicant.full_name}</Text>
            <Text style={styles.appNo}>{applicant.application_no}</Text>
            <View style={styles.badgeRow}>
              <StatusBadge status={applicant.application_status} />
              {enrollment ? (
                <View style={styles.admNoPill}>
                  <Ionicons name="ribbon" size={12} color="#4338CA" />
                  <Text style={styles.admNoPillText}>{enrollment.admission_no}</Text>
                </View>
              ) : null}
            </View>
          </View>

          <TouchableOpacity
            style={styles.editStatusBtn}
            onPress={() => setStatusModalVisible(true)}
          >
            <Ionicons name="swap-horizontal" size={16} color="#2563EB" />
            <Text style={styles.editStatusBtnText}>Status</Text>
          </TouchableOpacity>
        </View>

        {/* Tab Navigation */}
        <View style={styles.tabBar}>
          {TABS.map((tab) => {
            const isActive = activeTab === tab;
            return (
              <TouchableOpacity
                key={tab}
                style={[styles.tabItem, isActive && styles.tabItemActive]}
                onPress={() => setActiveTab(tab)}
              >
                <Text
                  style={[styles.tabItemText, isActive && styles.tabItemTextActive]}
                >
                  {tab}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* OVERVIEW TAB */}
        {activeTab === 'Overview' && (
          <View>
            {/* Quick Lifecycle Action Banner */}
            {applicant.application_status !== 'Enrolled' && (
              <View style={styles.actionBanner}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.actionBannerTitle}>Next Pipeline Action</Text>
                  <Text style={styles.actionBannerSub}>
                    {applicant.application_status === 'Submitted' && 'Schedule or record entrance exam evaluation'}
                    {applicant.application_status === 'Under Review' && 'Review exam score and issue formal offer'}
                    {applicant.application_status === 'Offered' && 'Capture admission fee to confirm enrollment'}
                    {applicant.application_status === 'Accepted' && 'Finalize enrollment to issue official student ID'}
                    {applicant.application_status === 'Waitlisted' && 'Priority waitlist queue #1 for available seats'}
                    {applicant.application_status === 'Rejected' && 'Application concluded as not successful'}
                  </Text>
                </View>

                {applicant.application_status === 'Accepted' && (
                  <TouchableOpacity
                    style={styles.bannerActionBtn}
                    onPress={() =>
                      navigation.navigate('EnrollmentScreen', {
                        preselectedApplicantId: applicant.applicant_id,
                      })
                    }
                  >
                    <Text style={styles.bannerActionBtnText}>Enroll Student</Text>
                  </TouchableOpacity>
                )}

                {applicant.application_status === 'Offered' && (
                  <TouchableOpacity
                    style={styles.bannerActionBtn}
                    onPress={() =>
                      navigation.navigate('PaymentCaptureScreen', {
                        preselectedApplicantId: applicant.applicant_id,
                      })
                    }
                  >
                    <Text style={styles.bannerActionBtnText}>Record Fee</Text>
                  </TouchableOpacity>
                )}

                {(applicant.application_status === 'Submitted' || applicant.application_status === 'Assessment Scheduled') && (
                  <TouchableOpacity
                    style={styles.bannerActionBtn}
                    onPress={() =>
                      navigation.navigate('AssessmentScreen', {
                        preselectedApplicantId: applicant.applicant_id,
                      })
                    }
                  >
                    <Text style={styles.bannerActionBtnText}>Score Exam</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* Student Particulars */}
            <View style={styles.sectionCard}>
              <Text style={styles.cardTitle}>Student Particulars</Text>

              <View style={styles.infoGrid}>
                <View style={styles.infoCol}>
                  <Text style={styles.infoLabel}>Date of Birth</Text>
                  <Text style={styles.infoValue}>{applicant.date_of_birth}</Text>
                </View>
                <View style={styles.infoCol}>
                  <Text style={styles.infoLabel}>Age</Text>
                  <Text style={styles.infoValue}>{applicant.age_years} years old</Text>
                </View>
              </View>

              <View style={styles.infoGrid}>
                <View style={styles.infoCol}>
                  <Text style={styles.infoLabel}>Gender</Text>
                  <Text style={styles.infoValue}>{applicant.gender}</Text>
                </View>
                <View style={styles.infoCol}>
                  <Text style={styles.infoLabel}>Previous School</Text>
                  <Text style={styles.infoValue}>
                    {applicant.previous_school || 'None stated'}
                  </Text>
                </View>
              </View>
            </View>

            {/* Target Class & Intake */}
            <View style={styles.sectionCard}>
              <Text style={styles.cardTitle}>Target Class & Intake</Text>

              <View style={styles.infoGrid}>
                <View style={styles.infoCol}>
                  <Text style={styles.infoLabel}>Applied Class</Text>
                  <Text style={styles.infoValueHighlight}>{applicant.class_display}</Text>
                </View>
                <View style={styles.infoCol}>
                  <Text style={styles.infoLabel}>School Level</Text>
                  <Text style={styles.infoValue}>{applicant.school_level}</Text>
                </View>
              </View>

              <View style={styles.infoGrid}>
                <View style={styles.infoCol}>
                  <Text style={styles.infoLabel}>Class Teacher</Text>
                  <Text style={styles.infoValue}>
                    {applicant.class_teacher || 'Not assigned'}
                  </Text>
                </View>
                <View style={styles.infoCol}>
                  <Text style={styles.infoLabel}>Class Capacity</Text>
                  <Text style={styles.infoValue}>{applicant.class_capacity} seats</Text>
                </View>
              </View>

              <View style={[styles.infoCol, { marginTop: 10 }]}>
                <Text style={styles.infoLabel}>Admission Intake</Text>
                <Text style={styles.infoValue}>
                  {applicant.intake_name} ({applicant.term_name} {applicant.academic_year})
                </Text>
              </View>
            </View>

            {/* Waitlist Note if any */}
            {waitlist && (
              <View style={[styles.sectionCard, { borderColor: '#FDE047', backgroundColor: '#FEFCE8' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons name="hourglass" size={20} color="#CA8A04" />
                  <Text style={[styles.cardTitle, { color: '#854D0E', marginLeft: 8, marginBottom: 0 }]}>
                    Waiting List Rank #{waitlist.priority_rank}
                  </Text>
                </View>
                <Text style={{ fontSize: 13, color: '#A16207', marginTop: 6 }}>
                  Status: {waitlist.status} • Listed on {waitlist.listed_at}
                </Text>
                {waitlist.notes ? (
                  <Text style={{ fontSize: 12, color: '#713F12', marginTop: 4 }}>
                    Notes: {waitlist.notes}
                  </Text>
                ) : null}
              </View>
            )}
          </View>
        )}

        {/* PARENTS TAB */}
        {activeTab === 'Parents' && (
          <View>
            {(parents || []).map((p) => (
              <View key={p.parent_id} style={styles.sectionCard}>
                <View style={styles.parentCardHeader}>
                  <View>
                    <Text style={styles.parentName}>{p.full_name}</Text>
                    <Text style={styles.parentRel}>{p.relationship_type}</Text>
                  </View>
                  {p.is_primary_contact ? (
                    <View style={styles.primaryBadge}>
                      <Text style={styles.primaryBadgeText}>Primary Contact</Text>
                    </View>
                  ) : null}
                </View>

                {/* Primary Phone */}
                <View style={styles.contactRow}>
                  <Ionicons name="call" size={16} color="#2563EB" />
                  <Text style={styles.contactText}>{p.phone_primary}</Text>
                  <TouchableOpacity
                    style={styles.callBtn}
                    onPress={() => handleCall(p.phone_primary)}
                  >
                    <Ionicons name="call-outline" size={14} color="#FFFFFF" />
                    <Text style={styles.callBtnText}>Call</Text>
                  </TouchableOpacity>
                </View>

                {p.phone_secondary ? (
                  <View style={styles.contactRow}>
                    <Ionicons name="call-outline" size={16} color="#64748B" />
                    <Text style={styles.contactText}>{p.phone_secondary} (Alt)</Text>
                  </View>
                ) : null}

                {p.email ? (
                  <View style={styles.contactRow}>
                    <Ionicons name="mail-outline" size={16} color="#64748B" />
                    <Text style={styles.contactText}>{p.email}</Text>
                  </View>
                ) : null}

                {p.occupation ? (
                  <View style={styles.contactRow}>
                    <Ionicons name="briefcase-outline" size={16} color="#64748B" />
                    <Text style={styles.contactText}>Occupation: {p.occupation}</Text>
                  </View>
                ) : null}

                {p.residential_address ? (
                  <View style={styles.contactRow}>
                    <Ionicons name="home-outline" size={16} color="#64748B" />
                    <Text style={styles.contactText}>{p.residential_address}</Text>
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        )}

        {/* DOCUMENTS TAB */}
        {activeTab === 'Docs' && (
          <View>
            <View style={styles.docsHeader}>
              <Text style={styles.cardTitle}>Application Documents ({documents.length})</Text>
            </View>

            {documents.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="document-text-outline" size={44} color="#CBD5E1" />
                <Text style={styles.emptyBoxTitle}>No Documents Uploaded</Text>
                <Text style={styles.emptyBoxSub}>
                  Upload birth certificate, report cards, or immunization slips
                </Text>
              </View>
            ) : (
              documents.map((doc) => (
                <View key={doc.document_id} style={styles.docItem}>
                  <View style={styles.docIconBox}>
                    <Ionicons name="document-attach-outline" size={24} color="#2563EB" />
                  </View>
                  <View style={styles.docInfo}>
                    <Text style={styles.docType}>{doc.document_type}</Text>
                    <Text style={styles.docPath} numberOfLines={1}>{doc.file_path}</Text>
                    <Text style={styles.docDate}>Uploaded: {doc.uploaded_at}</Text>
                  </View>
                  <StatusBadge status={doc.verification_status} size="small" />
                </View>
              ))
            )}
          </View>
        )}

        {/* ASSESSMENTS TAB */}
        {activeTab === 'Exams' && (
          <View>
            <View style={styles.sectionHeaderBetween}>
              <Text style={styles.cardTitle}>Entrance Assessments</Text>
              <TouchableOpacity
                style={styles.inlineAddBtn}
                onPress={() =>
                  navigation.navigate('AssessmentScreen', {
                    preselectedApplicantId: applicant.applicant_id,
                  })
                }
              >
                <Ionicons name="add" size={16} color="#FFFFFF" />
                <Text style={styles.inlineAddBtnText}>Record Exam</Text>
              </TouchableOpacity>
            </View>

            {assessments.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="create-outline" size={44} color="#CBD5E1" />
                <Text style={styles.emptyBoxTitle}>No Assessment Recorded</Text>
                <Text style={styles.emptyBoxSub}>
                  Record written exam, oral test, or interview scores
                </Text>
              </View>
            ) : (
              assessments.map((exam) => (
                <View key={exam.assessment_id} style={styles.sectionCard}>
                  <View style={styles.examCardHeader}>
                    <View>
                      <Text style={styles.examType}>{exam.assessment_type}</Text>
                      <Text style={styles.examDate}>Date: {exam.assessment_date}</Text>
                    </View>
                    <StatusBadge status={exam.assessment_result} />
                  </View>

                  <View style={styles.scoreRow}>
                    <Text style={styles.scoreValue}>
                      {Number(exam.score_obtained).toFixed(1)} / {Number(exam.max_score).toFixed(0)}
                    </Text>
                    <Text style={styles.scorePct}>({exam.percentage}%)</Text>
                  </View>

                  <Text style={styles.examinerText}>Examiner: {exam.examiner_name}</Text>
                  {exam.remarks ? (
                    <Text style={styles.remarksText}>"{exam.remarks}"</Text>
                  ) : null}
                </View>
              ))
            )}
          </View>
        )}

        {/* OFFER & PAYMENT TAB */}
        {activeTab === 'Offer & Fees' && (
          <View>
            {/* Enrollment Status Card */}
            <View style={[styles.sectionCard, enrollment && { borderColor: '#818CF8', backgroundColor: '#F5F3FF' }]}>
              <View style={styles.sectionHeaderBetween}>
                <Text style={styles.cardTitle}>Enrollment Status</Text>
                {enrollment ? (
                  <View style={styles.enrolledBadge}>
                    <Ionicons name="checkmark-done" size={14} color="#4338CA" />
                    <Text style={styles.enrolledBadgeText}>Enrolled Student</Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.finalizeBtn}
                    onPress={() =>
                      navigation.navigate('EnrollmentScreen', {
                        preselectedApplicantId: applicant.applicant_id,
                      })
                    }
                  >
                    <Text style={styles.finalizeBtnText}>Finalize Enrollment</Text>
                  </TouchableOpacity>
                )}
              </View>

              {enrollment ? (
                <View style={styles.enrollmentDetails}>
                  <Text style={styles.officialAdmNo}>{enrollment.admission_no}</Text>
                  <Text style={styles.enrolledClass}>Class: {enrollment.enrolled_class_name}</Text>
                  <Text style={styles.enrolledDate}>Enrolled On: {enrollment.enrollment_date}</Text>
                </View>
              ) : (
                <Text style={styles.notEnrolledSub}>
                  Official admission ID will be issued upon payment and seat allocation.
                </Text>
              )}
            </View>

            {/* Admission Offer Letter */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderBetween}>
                <Text style={styles.cardTitle}>Admission Offers</Text>
                {offers.length === 0 && (
                  <TouchableOpacity
                    style={styles.inlineAddBtn}
                    onPress={() =>
                      navigation.navigate('OffersManagementScreen', {
                        preselectedApplicantId: applicant.applicant_id,
                      })
                    }
                  >
                    <Ionicons name="add" size={16} color="#FFFFFF" />
                    <Text style={styles.inlineAddBtnText}>Issue Offer</Text>
                  </TouchableOpacity>
                )}
              </View>

              {offers.length === 0 ? (
                <Text style={styles.emptyNote}>No offer letter generated yet</Text>
              ) : (
                offers.map((off) => (
                  <View key={off.offer_id} style={styles.offerItem}>
                    <View style={styles.offerHeader}>
                      <Text style={styles.offerRef}>{off.offer_letter_ref}</Text>
                      <StatusBadge status={off.acceptance_status} size="small" />
                    </View>
                    <Text style={styles.offerMeta}>
                      Offered for {off.offered_class_name} • Issued: {off.offer_date}
                    </Text>
                    <Text style={styles.offerMeta}>Valid until: {off.expiry_date}</Text>
                  </View>
                ))
              )}
            </View>

            {/* Payments */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderBetween}>
                <Text style={styles.cardTitle}>Fee Payments</Text>
                <TouchableOpacity
                  style={styles.inlineAddBtn}
                  onPress={() =>
                    navigation.navigate('PaymentCaptureScreen', {
                      preselectedApplicantId: applicant.applicant_id,
                    })
                  }
                >
                  <Ionicons name="add" size={16} color="#FFFFFF" />
                  <Text style={styles.inlineAddBtnText}>Record Payment</Text>
                </TouchableOpacity>
              </View>

              {payments.length === 0 ? (
                <Text style={styles.emptyNote}>No fee receipts recorded</Text>
              ) : (
                payments.map((p) => (
                  <View key={p.payment_id} style={styles.paymentItem}>
                    <View style={styles.payTop}>
                      <View>
                        <Text style={styles.payType}>{p.payment_type}</Text>
                        <Text style={styles.payRef}>{p.payment_reference}</Text>
                      </View>
                      <StatusBadge status={p.verification_status} size="small" />
                    </View>
                    <View style={styles.payBottom}>
                      <Text style={styles.payAmount}>
                        UGX {Number(p.amount_paid).toLocaleString()}
                      </Text>
                      <Text style={styles.payMethod}>
                        {p.payment_method} • {p.payment_date}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </View>
          </View>
        )}
      </ScrollView>

      {/* Status Transition Modal */}
      <Modal
        visible={statusModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setStatusModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Update Application Status</Text>
              <TouchableOpacity onPress={() => setStatusModalVisible(false)}>
                <Ionicons name="close" size={24} color="#0F172A" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubtitle}>
              Current status: <Text style={{ fontWeight: '700' }}>{applicant.application_status}</Text>
            </Text>

            <View style={styles.statusOptions}>
              {STATUS_TRANSITIONS.map((st) => {
                const isSelected = newStatus === st;
                return (
                  <TouchableOpacity
                    key={st}
                    style={[
                      styles.statusOptionPill,
                      isSelected && styles.statusOptionPillActive,
                    ]}
                    onPress={() => setNewStatus(st)}
                  >
                    <Text
                      style={[
                        styles.statusOptionText,
                        isSelected && styles.statusOptionTextActive,
                      ]}
                    >
                      {st}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.remarksLabel}>Decision Notes / Remarks (Optional)</Text>
            <TextInput
              style={styles.remarksInput}
              placeholder="e.g. Assessment passed with flying colors; approved for Primary 1"
              placeholderTextColor="#94A3B8"
              multiline
              value={statusRemarks}
              onChangeText={setStatusRemarks}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setStatusModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSaveBtn, updatingStatus && { opacity: 0.7 }]}
                onPress={handleUpdateStatus}
                disabled={updatingStatus}
              >
                {updatingStatus ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.modalSaveText}>Save Transition</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: '#64748B',
  },
  errorTitle: {
    fontSize: 16,
    color: '#EF4444',
  },
  header: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingTop: 12,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  avatarBox: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#2563EB',
  },
  headerInfo: {
    flex: 1,
  },
  applicantName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  appNo: {
    fontSize: 12,
    color: '#64748B',
    fontFamily: 'monospace',
    marginTop: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    gap: 6,
  },
  admNoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  admNoPillText: {
    fontSize: 11,
    color: '#4338CA',
    fontWeight: '700',
    marginLeft: 4,
  },
  editStatusBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  editStatusBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
    marginLeft: 4,
  },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 12,
  },
  tabItem: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabItemActive: {
    borderBottomColor: '#2563EB',
  },
  tabItemText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  tabItemTextActive: {
    color: '#2563EB',
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  actionBanner: {
    backgroundColor: '#0F172A',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  actionBannerTitle: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  actionBannerSub: {
    color: '#E2E8F0',
    fontSize: 12,
    marginTop: 2,
    paddingRight: 8,
  },
  bannerActionBtn: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  bannerActionBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 12,
  },
  infoGrid: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  infoCol: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    textTransform: 'uppercase',
  },
  infoValue: {
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '500',
    marginTop: 2,
  },
  infoValueHighlight: {
    fontSize: 14,
    color: '#2563EB',
    fontWeight: '700',
    marginTop: 2,
  },
  parentCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  parentName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  parentRel: {
    fontSize: 12,
    color: '#64748B',
  },
  primaryBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  primaryBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  contactText: {
    fontSize: 13,
    color: '#334155',
    marginLeft: 8,
    flex: 1,
  },
  callBtn: {
    backgroundColor: '#10B981',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    gap: 4,
  },
  callBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  docsHeader: {
    marginBottom: 8,
  },
  docItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  docIconBox: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  docInfo: {
    flex: 1,
  },
  docType: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  docPath: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  docDate: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 2,
  },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyBoxTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#334155',
    marginTop: 10,
  },
  emptyBoxSub: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 4,
    textAlign: 'center',
  },
  sectionHeaderBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  inlineAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2563EB',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  inlineAddBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  examCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  examType: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  examDate: {
    fontSize: 11,
    color: '#64748B',
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 6,
  },
  scoreValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#2563EB',
  },
  scorePct: {
    fontSize: 14,
    color: '#64748B',
    marginLeft: 6,
  },
  examinerText: {
    fontSize: 12,
    color: '#64748B',
  },
  remarksText: {
    fontSize: 12,
    fontStyle: 'italic',
    color: '#475569',
    marginTop: 4,
  },
  enrolledBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 4,
  },
  enrolledBadgeText: {
    color: '#4338CA',
    fontSize: 12,
    fontWeight: '700',
  },
  finalizeBtn: {
    backgroundColor: '#4338CA',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  finalizeBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  officialAdmNo: {
    fontSize: 20,
    fontWeight: '800',
    color: '#4338CA',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  enrolledClass: {
    fontSize: 13,
    color: '#334155',
    fontWeight: '600',
    marginTop: 4,
  },
  enrolledDate: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  notEnrolledSub: {
    fontSize: 12,
    color: '#64748B',
  },
  emptyNote: {
    fontSize: 13,
    color: '#94A3B8',
    fontStyle: 'italic',
  },
  offerItem: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  offerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  offerRef: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0369A1',
    fontFamily: 'monospace',
  },
  offerMeta: {
    fontSize: 12,
    color: '#64748B',
  },
  paymentItem: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  payTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  payType: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  payRef: {
    fontSize: 11,
    color: '#64748B',
    fontFamily: 'monospace',
  },
  payBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  payAmount: {
    fontSize: 15,
    fontWeight: '800',
    color: '#15803D',
  },
  payMethod: {
    fontSize: 11,
    color: '#64748B',
  },

  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '85%',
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
  modalSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
    marginBottom: 14,
  },
  statusOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  statusOptionPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statusOptionPillActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  statusOptionText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  statusOptionTextActive: {
    color: '#FFFFFF',
  },
  remarksLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  remarksInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 10,
    height: 70,
    textAlignVertical: 'top',
    fontSize: 13,
    color: '#0F172A',
    marginBottom: 16,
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
    paddingHorizontal: 18,
    borderRadius: 10,
  },
  modalSaveText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
