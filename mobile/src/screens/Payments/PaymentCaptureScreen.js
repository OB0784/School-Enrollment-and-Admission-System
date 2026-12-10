/**
 * Payment Capture Screen
 * Record Admission Fees, Tuition Deposits, Application Fees & Track Ledger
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
import { admissionsApi, applicantsApi, getStoredAuth } from '../../api/client';
import StatusBadge from '../../components/StatusBadge';

const PRESET_AMOUNTS = [
  { label: 'UGX 50,000', value: '50000', type: 'Application Fee' },
  { label: 'UGX 250,000', value: '250000', type: 'Admission Fee' },
  { label: 'UGX 600,000', value: '600000', type: 'Tuition Deposit' },
];

export default function PaymentCaptureScreen({ navigation, route }) {
  const preselectedApplicantId = route?.params?.preselectedApplicantId;
  const [activeTab, setActiveTab] = useState(preselectedApplicantId ? 'capture' : 'ledger');

  // Form State
  const [applicantId, setApplicantId] = useState(preselectedApplicantId ? String(preselectedApplicantId) : '');
  const [paymentType, setPaymentType] = useState('Admission Fee');
  const [amountPaid, setAmountPaid] = useState('250000');
  const [paymentMethod, setPaymentMethod] = useState('Mobile Money');
  const [paymentRef, setPaymentRef] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [verificationStatus, setVerificationStatus] = useState('Confirmed');
  const [submitting, setSubmitting] = useState(false);

  // Ledger State
  const [payments, setPayments] = useState([]);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [typeFilter, setTypeFilter] = useState('All');
  const [loadingLedger, setLoadingLedger] = useState(false);

  // Candidates
  const [applicantsList, setApplicantsList] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    if (route?.params?.preselectedApplicantId) {
      setApplicantId(String(route.params.preselectedApplicantId));
      setActiveTab('capture');
    }
  }, [route?.params?.preselectedApplicantId]);

  useEffect(() => {
    getStoredAuth().then((auth) => {
      if (auth.user) setCurrentUser(auth.user);
    });

    applicantsApi.list({}).then((res) => {
      if (res?.data?.applicants) {
        setApplicantsList(res.data.applicants);
      }
    });
  }, []);

  const fetchLedger = useCallback(async () => {
    setLoadingLedger(true);
    try {
      const res = await admissionsApi.listPayments({
        payment_type: typeFilter,
      });
      if (res && res.success && res.data) {
        setPayments(res.data.payments || []);
        setTotalRevenue(res.data.total_confirmed || 0);
      }
    } catch (err) {
      console.warn('Failed to load ledger', err);
    } finally {
      setLoadingLedger(false);
    }
  }, [typeFilter]);

  useEffect(() => {
    if (activeTab === 'ledger') {
      fetchLedger();
    }
  }, [activeTab, fetchLedger]);

  const handleCapture = async () => {
    if (!applicantId) {
      Alert.alert('Required', 'Please select an applicant.');
      return;
    }
    const amt = parseFloat(amountPaid);
    if (isNaN(amt) || amt <= 0) {
      Alert.alert('Invalid Amount', 'Please specify a valid payment amount.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await admissionsApi.recordPayment({
        applicant_id: parseInt(applicantId, 10),
        payment_type: paymentType,
        amount_paid: amt,
        payment_reference: paymentRef.trim() || undefined,
        payment_method: paymentMethod,
        payment_date: paymentDate,
        verification_status: verificationStatus,
        user_id: currentUser?.user_id,
      });

      if (res && res.success) {
        Alert.alert(
          'Payment Recorded',
          `Payment of UGX ${amt.toLocaleString()} recorded with reference ${res.data.payment_reference}.`,
          [
            {
              text: 'View Ledger',
              onPress: () => {
                setActiveTab('ledger');
                fetchLedger();
              },
            },
          ]
        );
        setPaymentRef('');
      }
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to record payment');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top Segment */}
      <View style={styles.segmentBar}>
        <TouchableOpacity
          style={[styles.segmentBtn, activeTab === 'ledger' && styles.segmentBtnActive]}
          onPress={() => setActiveTab('ledger')}
        >
          <Ionicons
            name="receipt-outline"
            size={16}
            color={activeTab === 'ledger' ? '#FFFFFF' : '#64748B'}
          />
          <Text
            style={[
              styles.segmentText,
              activeTab === 'ledger' && styles.segmentTextActive,
            ]}
          >
            Payments Ledger
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.segmentBtn, activeTab === 'capture' && styles.segmentBtnActive]}
          onPress={() => setActiveTab('capture')}
        >
          <Ionicons
            name="add-circle-outline"
            size={16}
            color={activeTab === 'capture' ? '#FFFFFF' : '#64748B'}
          />
          <Text
            style={[
              styles.segmentText,
              activeTab === 'capture' && styles.segmentTextActive,
            ]}
          >
            Capture Receipt
          </Text>
        </TouchableOpacity>
      </View>

      {/* CAPTURE PAYMENT TAB */}
      {activeTab === 'capture' ? (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Record Fee Transaction</Text>
            <Text style={styles.cardSubtitle}>
              Log admission, tuition deposit, or application fees with instant verification
            </Text>

            {/* Applicant Selector */}
            <View style={styles.field}>
              <Text style={styles.label}>Select Applicant *</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {applicantsList.map((a) => {
                  const isSelected = String(a.applicant_id) === String(applicantId);
                  return (
                    <TouchableOpacity
                      key={a.applicant_id}
                      style={[
                        styles.applicantChip,
                        isSelected && styles.applicantChipActive,
                      ]}
                      onPress={() => setApplicantId(String(a.applicant_id))}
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

            {/* Payment Type */}
            <View style={styles.field}>
              <Text style={styles.label}>Fee Category</Text>
              <View style={styles.pillGroup}>
                {['Application Fee', 'Admission Fee', 'Tuition Deposit'].map((type) => (
                  <TouchableOpacity
                    key={type}
                    style={[
                      styles.typePill,
                      paymentType === type && styles.typePillActive,
                    ]}
                    onPress={() => setPaymentType(type)}
                  >
                    <Text
                      style={[
                        styles.typePillText,
                        paymentType === type && styles.typePillTextActive,
                      ]}
                    >
                      {type}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Amount & Presets */}
            <View style={styles.field}>
              <Text style={styles.label}>Amount Paid (UGX) *</Text>
              <TextInput
                style={styles.amountInput}
                placeholder="250000"
                placeholderTextColor="#94A3B8"
                keyboardType="numeric"
                value={amountPaid}
                onChangeText={setAmountPaid}
              />
              <View style={styles.presetRow}>
                {PRESET_AMOUNTS.map((p) => (
                  <TouchableOpacity
                    key={p.label}
                    style={styles.presetChip}
                    onPress={() => {
                      setAmountPaid(p.value);
                      setPaymentType(p.type);
                    }}
                  >
                    <Text style={styles.presetText}>{p.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Payment Method */}
            <View style={styles.field}>
              <Text style={styles.label}>Payment Method</Text>
              <View style={styles.pillGroup}>
                {['Mobile Money', 'Bank Slip', 'Cash'].map((m) => (
                  <TouchableOpacity
                    key={m}
                    style={[
                      styles.typePill,
                      paymentMethod === m && styles.typePillActive,
                    ]}
                    onPress={() => setPaymentMethod(m)}
                  >
                    <Text
                      style={[
                        styles.typePillText,
                        paymentMethod === m && styles.typePillTextActive,
                      ]}
                    >
                      {m}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Payment Reference */}
            <View style={styles.field}>
              <Text style={styles.label}>Payment Reference / Slip No (Leave empty to auto-generate)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. TXN-ADM-2026-0481 or Bank Slip #8910"
                placeholderTextColor="#94A3B8"
                value={paymentRef}
                onChangeText={setPaymentRef}
              />
            </View>

            {/* Verification Status */}
            <View style={styles.field}>
              <Text style={styles.label}>Verification Status</Text>
              <View style={styles.pillGroup}>
                {['Confirmed', 'Pending'].map((st) => (
                  <TouchableOpacity
                    key={st}
                    style={[
                      styles.typePill,
                      verificationStatus === st && styles.typePillActive,
                    ]}
                    onPress={() => setVerificationStatus(st)}
                  >
                    <Text
                      style={[
                        styles.typePillText,
                        verificationStatus === st && styles.typePillTextActive,
                      ]}
                    >
                      {st}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Submit Button */}
            <TouchableOpacity
              style={[styles.captureBtn, submitting && styles.captureBtnDisabled]}
              onPress={handleCapture}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <Ionicons name="checkmark-done-circle-outline" size={20} color="#FFFFFF" />
                  <Text style={styles.captureBtnText}>Record & Verify Fee</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      ) : (
        /* LEDGER TAB */
        <View style={{ flex: 1 }}>
          {/* Revenue Summary Banner */}
          <View style={styles.revenueBanner}>
            <View>
              <Text style={styles.revenueSub}>TOTAL VERIFIED REVENUE</Text>
              <Text style={styles.revenueAmount}>
                UGX {Number(totalRevenue).toLocaleString()}
              </Text>
            </View>
            <View style={styles.receiptCountBadge}>
              <Text style={styles.receiptCountText}>{payments.length} Receipts</Text>
            </View>
          </View>

          {/* Filter Bar */}
          <View style={styles.filterRow}>
            {['All', 'Application Fee', 'Admission Fee', 'Tuition Deposit'].map((type) => {
              const active = typeFilter === type;
              return (
                <TouchableOpacity
                  key={type}
                  style={[styles.filterPill, active && styles.filterPillActive]}
                  onPress={() => setTypeFilter(type)}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      active && styles.filterPillTextActive,
                    ]}
                  >
                    {type}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {loadingLedger ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#2563EB" />
            </View>
          ) : (
            <FlatList
              data={payments}
              keyExtractor={(item) => String(item.payment_id)}
              contentContainerStyle={styles.listContent}
              renderItem={({ item }) => (
                <View style={styles.paymentCard}>
                  <View style={styles.paymentCardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.studentNameText}>{item.applicant_name}</Text>
                      <Text style={styles.refText}>{item.payment_reference}</Text>
                      <Text style={styles.classText}>
                        {item.application_no} • {item.class_display}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.amountText}>
                        UGX {Number(item.amount_paid).toLocaleString()}
                      </Text>
                      <StatusBadge status={item.verification_status} size="small" />
                    </View>
                  </View>

                  <View style={styles.paymentFooter}>
                    <Text style={styles.footerMeta}>
                      {item.payment_type} • {item.payment_method}
                    </Text>
                    <Text style={styles.footerDate}>{item.payment_date}</Text>
                  </View>
                </View>
              )}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Ionicons name="receipt-outline" size={48} color="#CBD5E1" />
                  <Text style={styles.emptyText}>No payments recorded</Text>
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
  amountInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 20,
    fontWeight: '800',
    color: '#15803D',
  },
  presetRow: {
    flexDirection: 'row',
    marginTop: 6,
    gap: 6,
  },
  presetChip: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  presetText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#1D4ED8',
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
  captureBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10B981',
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 10,
    gap: 8,
  },
  captureBtnDisabled: {
    opacity: 0.7,
  },
  captureBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  revenueBanner: {
    backgroundColor: '#0F172A',
    marginHorizontal: 14,
    marginBottom: 10,
    padding: 16,
    borderRadius: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  revenueSub: {
    fontSize: 10,
    color: '#38BDF8',
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  revenueAmount: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 2,
  },
  receiptCountBadge: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  receiptCountText: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 14,
    marginBottom: 10,
    gap: 6,
  },
  filterPill: {
    paddingHorizontal: 10,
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
    fontSize: 11,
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
  paymentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  paymentCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  studentNameText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  refText: {
    fontSize: 12,
    color: '#2563EB',
    fontFamily: 'monospace',
    marginTop: 1,
  },
  classText: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  amountText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#15803D',
    marginBottom: 4,
  },
  paymentFooter: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  footerMeta: {
    fontSize: 11,
    color: '#64748B',
  },
  footerDate: {
    fontSize: 11,
    color: '#94A3B8',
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
