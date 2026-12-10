/**
 * Vacancy Overview Screen
 * Real-Time Class-by-Class Capacity, Allocated Seats, Remaining Vacancies & Waitlist Metrics
 */

import React, { useState, useEffect, useCallback } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { vacanciesApi } from '../../api/client';
import SummaryCard from '../../components/SummaryCard';

export default function VacancyOverviewScreen({ navigation }) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState(null);
  const [levelFilter, setLevelFilter] = useState('All');

  const fetchVacancies = useCallback(async () => {
    try {
      const res = await vacanciesApi.getOverview();
      if (res && res.success && res.data) {
        setData(res.data);
      }
    } catch (err) {
      console.warn('Failed to load vacancies', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchVacancies();
  }, [fetchVacancies]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchVacancies();
  };

  const allClassList = data?.classes || [];
  const filteredList = allClassList.filter((item) => {
    if (levelFilter === 'All') return true;
    return item.school_level === levelFilter;
  });

  const summary = data?.summary || {
    total_capacity: 0,
    total_vacancies: 0,
    allocated_vacancies: 0,
    remaining_vacancies: 0,
    occupancy_percentage: 0,
  };

  const getProgressColor = (pct) => {
    if (pct >= 90) return '#EF4444'; // Red (Almost Full)
    if (pct >= 70) return '#F59E0B'; // Amber (Filling Up)
    return '#10B981'; // Emerald (Plenty Vacancies)
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top Overview Cards */}
      <View style={styles.topCards}>
        <View style={styles.summaryRow}>
          <SummaryCard
            title="Total Vacancies"
            value={summary.total_vacancies}
            subtitle={`Allocated: ${summary.allocated_vacancies}`}
            icon="people-outline"
            accentColor="#2563EB"
            style={styles.summaryCardItem}
          />
          <SummaryCard
            title="Available Seats"
            value={summary.remaining_vacancies}
            subtitle={`${summary.occupancy_percentage}% Occupied`}
            icon="checkbox-outline"
            accentColor="#10B981"
            style={styles.summaryCardItem}
          />
        </View>

        {/* Level Filters */}
        <View style={styles.levelFilterBar}>
          {['All', 'Nursery', 'Primary', 'Secondary'].map((lvl) => {
            const active = levelFilter === lvl;
            return (
              <TouchableOpacity
                key={lvl}
                style={[styles.levelBtn, active && styles.levelBtnActive]}
                onPress={() => setLevelFilter(lvl)}
              >
                <Text
                  style={[
                    styles.levelBtnText,
                    active && styles.levelBtnTextActive,
                  ]}
                >
                  {lvl}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {loading && !refreshing ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2563EB" />
          <Text style={styles.loadingText}>Analyzing class quotas...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredList}
          keyExtractor={(item) => String(item.class_id)}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={['#2563EB']}
            />
          }
          renderItem={({ item }) => {
            const pct = Math.min(100, parseFloat(item.percent_filled) || 0);
            const barColor = getProgressColor(pct);

            return (
              <View style={styles.classCard}>
                {/* Header */}
                <View style={styles.classHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.className}>{item.class_name}</Text>
                    <Text style={styles.classStream}>
                      {item.stream ? `Stream: ${item.stream}` : 'Standard Stream'} • {item.school_level}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.remainingBadge,
                      {
                        backgroundColor:
                          item.remaining_vacancies > 0 ? '#DCFCE7' : '#FFE4E6',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.remainingText,
                        {
                          color:
                            item.remaining_vacancies > 0 ? '#15803D' : '#BE123C',
                        },
                      ]}
                    >
                      {item.remaining_vacancies > 0
                        ? `${item.remaining_vacancies} Left`
                        : 'Full'}
                    </Text>
                  </View>
                </View>

                {/* Occupancy Progress Bar */}
                <View style={styles.progressContainer}>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressBar,
                        { width: `${pct}%`, backgroundColor: barColor },
                      ]}
                    />
                  </View>
                  <Text style={[styles.progressPctText, { color: barColor }]}>
                    {pct}%
                  </Text>
                </View>

                {/* Vacancy Metric Counters */}
                <View style={styles.statsGrid}>
                  <View style={styles.statBox}>
                    <Text style={styles.statNum}>{item.total_vacancies}</Text>
                    <Text style={styles.statLabel}>Intake Quota</Text>
                  </View>

                  <View style={styles.statBox}>
                    <Text style={[styles.statNum, { color: '#2563EB' }]}>
                      {item.allocated_vacancies}
                    </Text>
                    <Text style={styles.statLabel}>Allocated</Text>
                  </View>

                  <View style={styles.statBox}>
                    <Text style={[styles.statNum, { color: '#7C3AED' }]}>
                      {item.total_applications}
                    </Text>
                    <Text style={styles.statLabel}>Applicants</Text>
                  </View>

                  <View style={styles.statBox}>
                    <Text style={[styles.statNum, { color: '#D97706' }]}>
                      {item.waitlist_count}
                    </Text>
                    <Text style={styles.statLabel}>Waitlist</Text>
                  </View>
                </View>

                {/* Teacher & Capacity Meta */}
                <View style={styles.cardFooter}>
                  <Text style={styles.teacherText} numberOfLines={1}>
                    Teacher: {item.class_teacher || 'Not assigned'}
                  </Text>
                  <Text style={styles.capacityText}>
                    Classroom Cap: {item.capacity}
                  </Text>
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="pie-chart-outline" size={48} color="#CBD5E1" />
              <Text style={styles.emptyText}>No classes matching filter</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  topCards: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  summaryCardItem: {
    width: '48%',
  },
  levelFilterBar: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 3,
  },
  levelBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
    borderRadius: 8,
  },
  levelBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  levelBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  levelBtnTextActive: {
    color: '#2563EB',
    fontWeight: '700',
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
    padding: 14,
    paddingBottom: 40,
  },
  classCard: {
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
  classHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  className: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  classStream: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  remainingBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  remainingText: {
    fontSize: 12,
    fontWeight: '700',
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  progressTrack: {
    flex: 1,
    height: 8,
    backgroundColor: '#F1F5F9',
    borderRadius: 4,
    overflow: 'hidden',
    marginRight: 10,
  },
  progressBar: {
    height: '100%',
    borderRadius: 4,
  },
  progressPctText: {
    fontSize: 12,
    fontWeight: '800',
    width: 40,
    textAlign: 'right',
  },
  statsGrid: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statNum: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
    textTransform: 'uppercase',
  },
  cardFooter: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  teacherText: {
    fontSize: 12,
    color: '#475569',
    flex: 1,
  },
  capacityText: {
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
