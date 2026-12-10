/**
 * Offers Management Screen
 * Issue Official Admission Offer Letters, Track Validity Expirations & Response States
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
import StatusBadge from '../../components/StatusBadge';
import ClassPicker from '../../components/ClassPicker';

export default function OffersManagementScreen({ navigation, route }) {
  const preselectedApplicantId = route?.params?.preselectedApplicantId;
  const [activeTab, setActiveTab] = useState(preselectedApplicantId ? 'issue' : 'list');

  // Issue Form State
  const [applicantId, setApplicantId] = useState(preselectedApplicantId ? String(preselectedApplicantId) : '');
  const [classId, setClassId] = useState('');
  const [offerDate, setOfferDate] = useState(new Date().toISOString().split('T')[0]);
  const defaultExpiry = new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0];
  const [expiryDate, setExpiryDate] = useState(defaultExpiry);
  const [offerRef, setOfferRef] = useState('');
  const [issuing, setIssuing] = useState(false);

  // Data
  const [eligibleApplicants, setEligibleApplicants] = useState([]);
  const [classes, setClasses] = useState([]);
  const [offers, setOffers] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Load eligible applicants
    applicantsApi.list({}).then((res) => {
      if (res?.data?.applicants) {
        setEligibleApplicants(res.data.applicants);
        if (preselectedApplicantId) {
          const match = res.data.applicants.find(
            (a) => String(a.applicant_id) === String(preselectedApplicantId)
          );
          if (match) {
            setClassId(String(match.applied_class_id));
          }
        }
      }
    });

    intakesApi.getActiveIntakes().then((res) => {
      if (res?.data?.classes) setClasses(res.data.classes);
    });
  }, [preselectedApplicantId]);

  useEffect(() => {
    if (route?.params?.preselectedApplicantId) {
      setApplicantId(String(route.params.preselectedApplicantId));
      setActiveTab('issue');
    }
  }, [route?.params?.preselectedApplicantId]);

  const fetchOffers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await admissionsApi.listOffers({
        status: statusFilter,
      });
      if (res && res.success && res.data) {
        setOffers(res.data.offers || []);
      }
    } catch (err) {
      console.warn('Failed to load offers', err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    if (activeTab === 'list') {
      fetchOffers();
    }
  }, [activeTab, fetchOffers]);

  const handleIssueOffer = async () => {
    if (!applicantId) {
      Alert.alert('Required', 'Please select an applicant.');
      return;
    }
    if (!classId) {
      Alert.alert('Required', 'Please select a class for the offer.');
      return;
    }

    setIssuing(true);
    try {
      const res = await admissionsApi.issueOffer({
        applicant_id: parseInt(applicantId, 10),
        class_id: parseInt(classId, 10),
        offer_date: offerDate,
        expiry_date: expiryDate,
        offer_letter_ref: offerRef.trim() || undefined,
      });

      if (res && res.success) {
        Alert.alert(
          'Offer Issued',
          `Offer Letter ${res.data.offer_letter_ref} generated successfully with validity until ${res.data.expiry_date}.`,
          [
            {
              text: 'View Offers',
              onPress: () => {
                setActiveTab('list');
                fetchOffers();
              },
            },
          ]
        );
        setOfferRef('');
      }
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to issue offer letter');
    } finally {
      setIssuing(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top Segmented Control */}
      <View style={styles.segmentBar}>
        <TouchableOpacity
          style={[styles.segmentBtn, activeTab === 'list' && styles.segmentBtnActive]}
          onPress={() => setActiveTab('list')}
        >
          <Ionicons
            name="mail-outline"
            size={16}
            color={activeTab === 'list' ? '#FFFFFF' : '#64748B'}
          />
          <Text
            style={[
              styles.segmentText,
              activeTab === 'list' && styles.segmentTextActive,
            ]}
          >
            All Offers
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.segmentBtn, activeTab === 'issue' && styles.segmentBtnActive]}
          onPress={() => setActiveTab('issue')}
        >
          <Ionicons
            name="add-circle-outline"
            size={16}
            color={activeTab === 'issue' ? '#FFFFFF' : '#64748B'}
          />
          <Text
            style={[
              styles.segmentText,
              activeTab === 'issue' && styles.segmentTextActive,
            ]}
          >
            Issue New Offer
          </Text>
        </TouchableOpacity>
      </View>

      {/* ISSUE NEW OFFER TAB */}
      {activeTab === 'issue' ? (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Issue Formal Admission Offer</Text>
            <Text style={styles.cardSubtitle}>
              Generates a reference-tracked offer with a 14-day validity window
            </Text>

            {/* Candidate Selector */}
            <View style={styles.field}>
              <Text style={styles.label}>Select Candidate *</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {eligibleApplicants
                  .filter((a) => a.application_status !== 'Enrolled')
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
            </View>

            {/* Target Class Selector */}
            <ClassPicker
              label="Offered Class & Stream *"
              classes={classes}
              selectedClassId={classId}
              onSelect={(id) => setClassId(String(id))}
            />

            {/* Dates */}
            <View style={styles.fieldRow}>
              <View style={[styles.field, { flex: 1, marginRight: 8 }]}>
                <Text style={styles.label}>Offer Date (YYYY-MM-DD)</Text>
                <TextInput
                  style={styles.input}
                  value={offerDate}
                  onChangeText={setOfferDate}
                />
              </View>
              <View style={[styles.field, { flex: 1 }]}>
                <Text style={styles.label}>Expiry Date (YYYY-MM-DD)</Text>
                <TextInput
                  style={styles.input}
                  value={expiryDate}
                  onChangeText={setExpiryDate}
                />
              </View>
            </View>

            {/* Optional Custom Ref */}
            <View style={styles.field}>
              <Text style={styles.label}>Offer Reference (Leave empty to auto-generate)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. OFFER-2026-PRI-00105"
                placeholderTextColor="#94A3B8"
                value={offerRef}
                onChangeText={setOfferRef}
              />
            </View>

            {/* Issue Button */}
            <TouchableOpacity
              style={[styles.issueBtn, issuing && styles.issueBtnDisabled]}
              onPress={handleIssueOffer}
              disabled={issuing}
            >
              {issuing ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <Ionicons name="mail" size={20} color="#FFFFFF" />
                  <Text style={styles.issueBtnText}>Generate & Issue Offer</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      ) : (
        /* OFFERS LIST TAB */
        <View style={{ flex: 1 }}>
          <View style={styles.filterRow}>
            {['All', 'Pending', 'Accepted', 'Declined', 'Expired'].map((st) => {
              const active = statusFilter === st;
              return (
                <TouchableOpacity
                  key={st}
                  style={[styles.filterPill, active && styles.filterPillActive]}
                  onPress={() => setStatusFilter(st)}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      active && styles.filterPillTextActive,
                    ]}
                  >
                    {st}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#2563EB" />
            </View>
          ) : (
            <FlatList
              data={offers}
              keyExtractor={(item) => String(item.offer_id)}
              contentContainerStyle={styles.listContent}
              renderItem={({ item }) => (
                <View style={styles.offerCard}>
                  <View style={styles.offerCardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.offerRefText}>{item.offer_letter_ref}</Text>
                      <Text style={styles.studentName}>{item.applicant_name}</Text>
                      <Text style={styles.classInfo}>
                        {item.application_no} • {item.class_display}
                      </Text>
                    </View>
                    <StatusBadge status={item.acceptance_status} />
                  </View>

                  <View style={styles.offerFooter}>
                    <View style={styles.dateBox}>
                      <Ionicons name="calendar-outline" size={13} color="#64748B" />
                      <Text style={styles.dateText}>Issued: {item.offer_date}</Text>
                    </View>

                    <View style={styles.dateBox}>
                      <Ionicons name="time-outline" size={13} color="#D97706" />
                      <Text style={styles.expiryText}>
                        Expires: {item.expiry_date}{' '}
                        {item.days_remaining !== null && item.days_remaining >= 0
                          ? `(${item.days_remaining}d left)`
                          : '(Expired)'}
                      </Text>
                    </View>
                  </View>
                </View>
              )}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Ionicons name="mail-open-outline" size={48} color="#CBD5E1" />
                  <Text style={styles.emptyText}>No offer letters found</Text>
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
  issueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 10,
    gap: 8,
  },
  issueBtnDisabled: {
    opacity: 0.7,
  },
  issueBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 14,
    marginBottom: 10,
    gap: 6,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterPillActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  filterPillText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  filterPillTextActive: {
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
  offerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  offerCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  offerRefText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0369A1',
    fontFamily: 'monospace',
  },
  studentName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 2,
  },
  classInfo: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  offerFooter: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  dateBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dateText: {
    fontSize: 11,
    color: '#64748B',
  },
  expiryText: {
    fontSize: 11,
    color: '#B45309',
    fontWeight: '600',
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
