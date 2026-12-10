/**
 * Admissions Dashboard Screen
 * High-Level KPIs, Pipeline Progression, Quick Action Launchpad & Recent Activity
 */

import React, { useState, useEffect, useCallback } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { dashboardApi, getStoredAuth, clearStoredAuth } from '../../api/client';
import SummaryCard from '../../components/SummaryCard';
import StatusBadge from '../../components/StatusBadge';
import { canAccess, getRolePermissions } from '../../config/rolePermissions';

const DASHBOARD_VIEWS = {
  Admin: {
    title: 'Administration Dashboard',
    subtitle: 'Complete admissions and finance oversight',
    metrics: ['applications', 'enrolled', 'revenue', 'vacancies'],
    actions: ['NewApplication', 'Assessment', 'Offers', 'Payment', 'StaffApprovals'],
  },
  'Admissions Officer': {
    title: 'Admissions Dashboard',
    subtitle: 'Applications, reviews and enrolment',
    metrics: ['applications', 'enrolled', 'vacancies'],
    actions: ['NewApplication', 'Assessment', 'Offers'],
  },
  Headteacher: {
    title: 'Academic Oversight',
    subtitle: 'Intake readiness and admissions pipeline',
    metrics: ['applications', 'enrolled', 'vacancies'],
    actions: ['ApplicantDetails'],
  },
  Bursar: {
    title: 'Finance Dashboard',
    subtitle: 'Fees, payments and verification',
    metrics: ['revenue'],
    actions: ['Payment'],
  },
  Examiner: {
    title: 'Assessment Dashboard',
    subtitle: 'Entrance assessments and scoring',
    metrics: ['applications'],
    actions: ['Assessment'],
  },
};

const ACTION_CONFIG = {
  NewApplication: {
    title: 'New Applicant',
    description: 'Register student & parents',
    icon: 'person-add-outline',
    color: '#2563EB',
    background: '#EFF6FF',
    route: 'NewApplicationScreen',
  },
  ApplicantDetails: {
    title: 'Applicant Records',
    description: 'Review student dossiers',
    icon: 'people-outline',
    color: '#2563EB',
    background: '#EFF6FF',
    route: 'ApplicationsTab',
  },
  Assessment: {
    title: 'Assessments',
    description: 'Record exams & scores',
    icon: 'create-outline',
    color: '#7C3AED',
    background: '#F3E8FF',
    route: 'AssessmentScreen',
  },
  Offers: {
    title: 'Offer Letters',
    description: 'Issue & track letters',
    icon: 'mail-unread-outline',
    color: '#0284C7',
    background: '#E0F2FE',
    route: 'OffersManagementScreen',
  },
  StaffApprovals: {
    title: 'Staff Approvals',
    description: 'Review pending registrations',
    icon: 'person-add-outline',
    color: '#DC2626',
    background: '#FEE2E2',
    route: 'StaffApprovalsTab',
  },
  Payment: {
    title: 'Fee Payments',
    description: 'Capture & verify slips',
    icon: 'wallet-outline',
    color: '#15803D',
    background: '#DCFCE7',
    route: 'PaymentCaptureScreen',
  },
};

export default function AdmissionsDashboard({ navigation }) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);

  const fetchStats = useCallback(async () => {
    try {
      const [res, auth] = await Promise.all([
        dashboardApi.getStats(),
        getStoredAuth(),
      ]);
      if (res && res.success && res.data) {
        setStats(res.data);
      }
      if (auth.user) {
        setCurrentUser(auth.user);
      }
    } catch (err) {
      console.warn('Dashboard fetch error', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchStats();
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await clearStoredAuth();
          navigation.replace('Auth');
        },
      },
    ]);
  };

  const formatCurrency = (val) => {
    if (!val) return 'UGX 0';
    return `UGX ${Number(val).toLocaleString()}`;
  };

  if (loading && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Loading Admissions Intelligence...</Text>
      </View>
    );
  }

  const activeIntake = stats?.active_intake;
  const vacancies = stats?.vacancies || {};
  const statusCounts = stats?.status_counts || {};
  const permissions = getRolePermissions(currentUser?.role);
  const roleView = DASHBOARD_VIEWS[permissions.label === 'Administrator' ? 'Admin' : currentUser?.role] || DASHBOARD_VIEWS.Headteacher;

  const metricCards = {
    applications: (
      <SummaryCard title="Total Applications" value={stats?.total_applicants ?? 0} subtitle={`${statusCounts.Submitted || 0} pending review`} icon="document-text-outline" accentColor="#2563EB" onPress={() => navigation.navigate('ApplicationsTab')} style={styles.metricCard} />
    ),
    enrolled: (
      <SummaryCard title="Enrolled Students" value={stats?.total_enrolled ?? 0} subtitle="Official Admission IDs" icon="ribbon-outline" accentColor="#7C3AED" onPress={() => canAccess(currentUser?.role, 'Enrollment') && navigation.navigate('EnrollmentScreen')} style={styles.metricCard} />
    ),
    revenue: (
      <SummaryCard title="Revenue Verified" value={formatCurrency(stats?.total_revenue)} subtitle="Application & Tuition" icon="cash-outline" accentColor="#10B981" onPress={() => canAccess(currentUser?.role, 'Payment') && navigation.navigate('PaymentCaptureScreen')} style={styles.metricCard} />
    ),
    vacancies: (
      <SummaryCard title="Vacancies Left" value={vacancies.remaining_vacancies ?? 0} subtitle={`Allocated: ${vacancies.allocated_vacancies ?? 0}`} icon="people-outline" accentColor="#F59E0B" onPress={() => navigation.navigate('VacanciesTab')} style={styles.metricCard} />
    ),
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#2563EB']}
            tintColor="#2563EB"
          />
        }
      >
        {/* Top Header Card */}
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View>
              <Text style={styles.schoolHeader}>KINGSWAY ACADEMY</Text>
              <Text style={styles.welcomeText}>
                {roleView.title}
              </Text>
              <Text style={styles.roleSubtitle}>{roleView.subtitle}</Text>
              <View style={styles.userIdentity}>
                <Ionicons name="person-circle-outline" size={20} color="#60A5FA" />
                <View style={styles.userIdentityText}>
                  <Text style={styles.userName} numberOfLines={1}>
                    {currentUser?.full_name || 'Signed-in staff'}
                  </Text>
                  <Text style={styles.userHandle} numberOfLines={1}>
                    @{currentUser?.username || 'unknown'}
                  </Text>
                </View>
              </View>
            </View>
            <View style={styles.headerActions}>
              <View style={styles.rolePill}>
                <Ionicons name="shield-checkmark" size={12} color="#2563EB" />
                <Text style={styles.rolePillText}>
                  {currentUser?.role || 'Staff'}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.logoutBtn}
                onPress={handleLogout}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Sign out"
              >
                <Ionicons name="log-out-outline" size={18} color="#FFFFFF" />
                <Text style={styles.logoutBtnText}>Sign Out</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Active Intake Banner */}
          {activeIntake ? (
            <View style={styles.intakeBanner}>
              <View style={styles.intakeDot} />
              <View style={{ flex: 1 }}>
                <Text style={styles.intakeTitle} numberOfLines={1}>
                  {activeIntake.intake_name}
                </Text>
                <Text style={styles.intakeMeta}>
                  {activeIntake.term_name} ({activeIntake.academic_year}) • Closes{' '}
                  {activeIntake.closing_date}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => navigation.navigate('VacanciesTab')}
                style={styles.intakeBadge}
              >
                <Text style={styles.intakeBadgeText}>View Vacancies</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>

        {/* Role-specific metric cards */}
        <View style={styles.metricsGrid}>
          {roleView.metrics.map((metric) => (
            <React.Fragment key={metric}>{metricCards[metric]}</React.Fragment>
          ))}
        </View>

        {/* Role-specific quick actions */}
        {roleView.actions.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{permissions.label.toUpperCase()} ACCESS</Text>
            <View style={styles.actionGrid}>
              {roleView.actions.map((actionName) => {
                const action = ACTION_CONFIG[actionName];
                return (
                  <TouchableOpacity key={actionName} style={styles.actionCard} activeOpacity={0.8} onPress={() => navigation.navigate(action.route)}>
                    <View style={[styles.actionIconBox, { backgroundColor: action.background }]}>
                      <Ionicons name={action.icon} size={22} color={action.color} />
                    </View>
                    <Text style={styles.actionCardTitle}>{action.title}</Text>
                    <Text style={styles.actionCardDesc}>{action.description}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Admission Pipeline Status Breakdown */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>APPLICATION PIPELINE</Text>
            <TouchableOpacity onPress={() => navigation.navigate('ApplicationsTab')}>
              <Text style={styles.sectionLink}>View All</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.pipelineCard}>
            <View style={styles.pipelineGrid}>
              {[
                { label: 'Submitted', count: statusCounts['Submitted'] || 0, color: '#2563EB' },
                { label: 'Under Review', count: statusCounts['Under Review'] || 0, color: '#D97706' },
                { label: 'Assessment', count: statusCounts['Assessment Scheduled'] || 0, color: '#7C3AED' },
                { label: 'Offered', count: statusCounts['Offered'] || 0, color: '#0284C7' },
                { label: 'Waitlisted', count: statusCounts['Waitlisted'] || 0, color: '#CA8A04' },
                { label: 'Accepted', count: statusCounts['Accepted'] || 0, color: '#16A34A' },
                { label: 'Enrolled', count: statusCounts['Enrolled'] || 0, color: '#4338CA' },
                { label: 'Rejected', count: statusCounts['Rejected'] || 0, color: '#E11D48' },
              ].map((pipe) => (
                <TouchableOpacity
                  key={pipe.label}
                  style={styles.pipeItem}
                  onPress={() =>
                    navigation.navigate('ApplicationsTab', {
                      statusFilter: pipe.label === 'Assessment' ? 'Assessment Scheduled' : pipe.label,
                    })
                  }
                >
                  <Text style={[styles.pipeCount, { color: pipe.color }]}>
                    {pipe.count}
                  </Text>
                  <Text style={styles.pipeLabel} numberOfLines={1}>
                    {pipe.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* Recent Applicants */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>RECENT APPLICANTS</Text>
            <TouchableOpacity onPress={() => navigation.navigate('ApplicationsTab')}>
              <Text style={styles.sectionLink}>See All</Text>
            </TouchableOpacity>
          </View>

          {(stats?.recent_applicants || []).map((app) => (
            <TouchableOpacity
              key={app.applicant_id}
              style={styles.applicantRow}
              activeOpacity={0.7}
              onPress={() =>
                navigation.navigate('ApplicantDetailsScreen', {
                  applicantId: app.applicant_id,
                })
              }
            >
              <View style={styles.avatarBox}>
                <Text style={styles.avatarText}>
                  {app.full_name?.charAt(0) || 'A'}
                </Text>
              </View>

              <View style={styles.applicantInfo}>
                <Text style={styles.applicantName}>{app.full_name}</Text>
                <Text style={styles.applicantMeta}>
                  {app.application_no} • {app.class_display}
                </Text>
              </View>

              <StatusBadge status={app.application_status} size="small" />
              <Ionicons name="chevron-forward" size={16} color="#CBD5E1" style={{ marginLeft: 6 }} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Recent Audit Feed */}
        {stats?.recent_activity && stats.recent_activity.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>AUDIT & SECURITY LOG</Text>
            <View style={styles.auditCard}>
              {stats.recent_activity.map((act, index) => (
                <View
                  key={act.log_id || index}
                  style={[
                    styles.auditItem,
                    index === stats.recent_activity.length - 1 && { borderBottomWidth: 0 },
                  ]}
                >
                  <View style={styles.auditDot} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.auditAction}>
                      <Text style={{ fontWeight: '700' }}>{act.user_name || 'System'}</Text>{' '}
                      ({act.user_role || 'Auto'}) • {act.action_type} on {act.table_affected}
                    </Text>
                    <Text style={styles.auditDate}>
                      {act.created_at}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>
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
    backgroundColor: '#F8FAFC',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748B',
    fontWeight: '500',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  header: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  schoolHeader: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  welcomeText: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '700',
    marginTop: 2,
  },
  roleSubtitle: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 3,
  },
  userIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  userIdentityText: {
    marginLeft: 7,
  },
  userName: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '800',
  },
  userHandle: {
    color: '#93C5FD',
    fontSize: 11,
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(37, 99, 235, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.4)',
    marginRight: 8,
  },
  rolePillText: {
    color: '#93C5FD',
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 4,
  },
  logoutBtn: {
    minWidth: 94,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#DC2626',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  logoutBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    marginLeft: 6,
  },
  intakeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    marginTop: 14,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#334155',
  },
  intakeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#10B981',
    marginRight: 10,
  },
  intakeTitle: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
  },
  intakeMeta: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  intakeBadge: {
    backgroundColor: 'rgba(37, 99, 235, 0.25)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginLeft: 8,
  },
  intakeBadgeText: {
    color: '#60A5FA',
    fontSize: 11,
    fontWeight: '700',
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginTop: -10,
  },
  metricCard: {
    width: '48%',
    marginBottom: 12,
  },
  section: {
    marginTop: 18,
    paddingHorizontal: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.8,
  },
  sectionLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  actionCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },
  actionIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  actionCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  actionCardDesc: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  pipelineCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  pipelineGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  pipeItem: {
    width: '24%',
    alignItems: 'center',
    paddingVertical: 8,
  },
  pipeCount: {
    fontSize: 18,
    fontWeight: '800',
  },
  pipeLabel: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 2,
    textAlign: 'center',
  },
  applicantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  avatarBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2563EB',
  },
  applicantInfo: {
    flex: 1,
    marginRight: 6,
  },
  applicantName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  applicantMeta: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  auditCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  auditItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  auditDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#64748B',
    marginTop: 5,
    marginRight: 10,
  },
  auditAction: {
    fontSize: 12,
    color: '#334155',
    lineHeight: 16,
  },
  auditDate: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 2,
  },
});
