/**
 * Application List Screen
 * Advanced filtering by Intake, Class, Status, Real-Time Search & Direct Navigation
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
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { applicantsApi, intakesApi } from '../../api/client';
import StatusBadge from '../../components/StatusBadge';

const STATUS_FILTERS = [
  'All',
  'Submitted',
  'Under Review',
  'Assessment Scheduled',
  'Offered',
  'Waitlisted',
  'Accepted',
  'Enrolled',
  'Rejected',
];

export default function ApplicationListScreen({ navigation, route }) {
  const initialStatus = route?.params?.statusFilter || 'All';
  const [selectedStatus, setSelectedStatus] = useState(initialStatus);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [applicants, setApplicants] = useState([]);
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');

  useEffect(() => {
    if (route?.params?.statusFilter) {
      setSelectedStatus(route.params.statusFilter);
    }
  }, [route?.params?.statusFilter]);

  const fetchApplicants = useCallback(async () => {
    try {
      const res = await applicantsApi.list({
        status: selectedStatus,
        class_id: selectedClassId || undefined,
        search: search.trim() || undefined,
      });
      if (res && res.success && res.data) {
        setApplicants(res.data.applicants || []);
      }
    } catch (err) {
      console.warn('Failed to fetch applicants', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedStatus, selectedClassId, search]);

  useEffect(() => {
    intakesApi.getActiveIntakes().then((res) => {
      if (res?.data?.classes) {
        setClasses(res.data.classes);
      }
    });
  }, []);

  useEffect(() => {
    fetchApplicants();
  }, [fetchApplicants]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchApplicants();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top Search Bar */}
      <View style={styles.header}>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name or APP-2026-..."
            placeholderTextColor="#94A3B8"
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
          />
          {search.length > 0 ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={18} color="#94A3B8" />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Status Horizontal Tabs */}
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={STATUS_FILTERS}
          keyExtractor={(item) => item}
          style={styles.statusList}
          contentContainerStyle={styles.statusContent}
          renderItem={({ item }) => {
            const isSelected = selectedStatus === item;
            return (
              <TouchableOpacity
                style={[
                  styles.statusTab,
                  isSelected && styles.statusTabActive,
                ]}
                onPress={() => setSelectedStatus(item)}
              >
                <Text
                  style={[
                    styles.statusTabText,
                    isSelected && styles.statusTabTextActive,
                  ]}
                >
                  {item}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {/* Main Applicant List */}
      {loading && !refreshing ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2563EB" />
          <Text style={styles.loadingText}>Fetching applications...</Text>
        </View>
      ) : (
        <FlatList
          data={applicants}
          keyExtractor={(item) => String(item.applicant_id)}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={['#2563EB']}
            />
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.applicantCard}
              activeOpacity={0.7}
              onPress={() =>
                navigation.navigate('ApplicantDetailsScreen', {
                  applicantId: item.applicant_id,
                })
              }
            >
              {/* Card Header */}
              <View style={styles.cardHeader}>
                <View style={styles.appNoBox}>
                  <Text style={styles.appNoText}>{item.application_no}</Text>
                  <Text style={styles.appliedDate}>
                    {item.created_at ? item.created_at.split(' ')[0] : ''}
                  </Text>
                </View>
                <StatusBadge status={item.application_status} />
              </View>

              {/* Student Name & Class */}
              <Text style={styles.studentName}>{item.full_name}</Text>

              <View style={styles.metaRow}>
                <View style={styles.classPill}>
                  <Ionicons name="school-outline" size={13} color="#2563EB" />
                  <Text style={styles.classPillText}>
                    {item.class_display}
                  </Text>
                </View>

                <Text style={styles.studentDetails}>
                  {item.gender} • {item.age_years} yrs old
                </Text>
              </View>

              {/* Parent Info */}
              {item.parent_name ? (
                <View style={styles.parentRow}>
                  <Ionicons name="call-outline" size={13} color="#64748B" />
                  <Text style={styles.parentText} numberOfLines={1}>
                    {item.parent_relation || 'Parent'}: {item.parent_name} ({item.parent_phone})
                  </Text>
                </View>
              ) : null}

              {/* Assessment / Offer / Enrollment Chips */}
              <View style={styles.bottomChips}>
                {item.admission_no ? (
                  <View style={styles.enrolledChip}>
                    <Ionicons name="ribbon" size={12} color="#4338CA" />
                    <Text style={styles.enrolledChipText}>
                      Adm: {item.admission_no}
                    </Text>
                  </View>
                ) : null}

                {item.latest_assessment ? (
                  <View style={styles.scoreChip}>
                    <Ionicons name="create-outline" size={12} color="#7C3AED" />
                    <Text style={styles.scoreChipText}>
                      Score: {item.latest_assessment.score_obtained}/{item.latest_assessment.max_score} ({item.latest_assessment.assessment_result})
                    </Text>
                  </View>
                ) : null}

                {item.total_paid_amount > 0 ? (
                  <View style={styles.paidChip}>
                    <Ionicons name="checkmark-circle-outline" size={12} color="#15803D" />
                    <Text style={styles.paidChipText}>
                      UGX {Number(item.total_paid_amount).toLocaleString()}
                    </Text>
                  </View>
                ) : null}
              </View>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="folder-open-outline" size={54} color="#CBD5E1" />
              <Text style={styles.emptyTitle}>No Applications Found</Text>
              <Text style={styles.emptySub}>
                Try adjusting your search query or filter tabs
              </Text>
              <TouchableOpacity
                style={styles.newAppBtn}
                onPress={() => navigation.navigate('NewApplicationScreen')}
              >
                <Ionicons name="add" size={18} color="#FFFFFF" />
                <Text style={styles.newAppBtnText}>Create New Application</Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}

      {/* Floating Action Button */}
      <TouchableOpacity
        style={styles.fab}
        activeOpacity={0.85}
        onPress={() => navigation.navigate('NewApplicationScreen')}
      >
        <Ionicons name="add" size={28} color="#FFFFFF" />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingTop: 10,
    paddingBottom: 4,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    marginHorizontal: 16,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    color: '#0F172A',
  },
  statusList: {
    marginTop: 10,
    marginBottom: 6,
  },
  statusContent: {
    paddingHorizontal: 16,
  },
  statusTab: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statusTabActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  statusTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  statusTabTextActive: {
    color: '#FFFFFF',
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
  listContent: {
    padding: 16,
    paddingBottom: 90,
  },
  applicantCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  appNoBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  appNoText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
    fontFamily: 'monospace',
  },
  appliedDate: {
    fontSize: 11,
    color: '#94A3B8',
    marginLeft: 8,
  },
  studentName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  classPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginRight: 8,
  },
  classPillText: {
    fontSize: 12,
    color: '#1D4ED8',
    fontWeight: '600',
    marginLeft: 4,
  },
  studentDetails: {
    fontSize: 12,
    color: '#64748B',
  },
  parentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    marginBottom: 8,
  },
  parentText: {
    fontSize: 12,
    color: '#64748B',
    marginLeft: 6,
  },
  bottomChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 4,
    gap: 6,
  },
  enrolledChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  enrolledChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4338CA',
    marginLeft: 4,
  },
  scoreChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3E8FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  scoreChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#7E22CE',
    marginLeft: 4,
  },
  paidChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  paidChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#15803D',
    marginLeft: 4,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#334155',
    marginTop: 12,
  },
  emptySub: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 4,
    textAlign: 'center',
  },
  newAppBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2563EB',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 16,
  },
  newAppBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 4,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
});
