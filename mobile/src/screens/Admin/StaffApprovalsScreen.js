import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { authApi } from '../../api/client';

const APPROVABLE_ROLES = ['Admissions Officer', 'Headteacher', 'Bursar', 'Examiner'];

export default function StaffApprovalsScreen() {
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState({});
  const [notes, setNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [processingId, setProcessingId] = useState(null);
  const [error, setError] = useState('');

  const loadPendingUsers = useCallback(async (isRefresh = false) => {
    isRefresh ? setRefreshing(true) : setLoading(true);
    setError('');
    try {
      const response = await authApi.listPendingStaff();
      const pendingUsers = response?.data?.users || [];
      setUsers(pendingUsers);
      setRoles((current) => pendingUsers.reduce((next, user) => {
        next[user.user_id] = current[user.user_id] || 'Admissions Officer';
        return next;
      }, {}));
    } catch (err) {
      setError(err.message || 'Unable to load pending staff accounts.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadPendingUsers();
  }, [loadPendingUsers]);

  const processDecision = (user, decision) => {
    const role = roles[user.user_id] || 'Admissions Officer';
    Alert.alert(
      decision === 'Approved' ? 'Approve staff account?' : 'Reject staff account?',
      decision === 'Approved'
        ? `${user.full_name} will be activated as ${role}.`
        : `${user.full_name}'s registration will remain inactive.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: decision === 'Approved' ? 'Approve' : 'Reject',
          style: decision === 'Approved' ? 'default' : 'destructive',
          onPress: async () => {
            setProcessingId(user.user_id);
            setError('');
            try {
              await authApi.approveStaff({
                user_id: user.user_id,
                decision,
                role,
                notes: notes[user.user_id] || '',
              });
              setUsers((current) => current.filter((item) => item.user_id !== user.user_id));
              Alert.alert('Done', decision === 'Approved' ? 'Staff account approved.' : 'Staff registration rejected.');
            } catch (err) {
              setError(err.message || 'Unable to process staff approval.');
            } finally {
              setProcessingId(null);
            }
          },
        },
      ]
    );
  };

  const renderUser = ({ item }) => {
    const selectedRole = roles[item.user_id] || 'Admissions Officer';
    const isProcessing = processingId === item.user_id;

    return (
      <View style={styles.card}>
        <View style={styles.identityRow}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{item.full_name.charAt(0).toUpperCase()}</Text></View>
          <View style={styles.identityText}>
            <Text style={styles.name}>{item.full_name}</Text>
            <Text style={styles.detail}>@{item.username}</Text>
            <Text style={styles.detail}>{item.email}</Text>
          </View>
          <View style={styles.pendingBadge}><Text style={styles.pendingText}>Pending</Text></View>
        </View>

        <Text style={styles.fieldLabel}>Assign role</Text>
        <View style={styles.roleGrid}>
          {APPROVABLE_ROLES.map((role) => (
            <TouchableOpacity
              key={role}
              disabled={isProcessing}
              onPress={() => setRoles((current) => ({ ...current, [item.user_id]: role }))}
              style={[styles.roleOption, selectedRole === role && styles.roleOptionSelected]}
            >
              <Text style={[styles.roleOptionText, selectedRole === role && styles.roleOptionTextSelected]}>{role}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.fieldLabel}>Decision note (optional)</Text>
        <TextInput
          style={styles.noteInput}
          value={notes[item.user_id] || ''}
          editable={!isProcessing}
          maxLength={255}
          onChangeText={(value) => setNotes((current) => ({ ...current, [item.user_id]: value }))}
          placeholder="Reason or internal note"
          multiline
        />

        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.actionButton, styles.rejectButton]}
            disabled={isProcessing}
            onPress={() => processDecision(item, 'Rejected')}
          >
            <Ionicons name="close-circle-outline" size={18} color="#BE123C" />
            <Text style={styles.rejectText}>Reject</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, styles.approveButton]}
            disabled={isProcessing}
            onPress={() => processDecision(item, 'Approved')}
          >
            {isProcessing ? <ActivityIndicator size="small" color="#FFFFFF" /> : (
              <><Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" /><Text style={styles.approveText}>Approve</Text></>
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  if (loading) {
    return <View style={styles.centered}><ActivityIndicator size="large" color="#2563EB" /><Text style={styles.centeredText}>Loading staff approvals...</Text></View>;
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right', 'bottom']}>
      {error ? <View style={styles.errorBanner}><Ionicons name="alert-circle-outline" size={18} color="#BE123C" /><Text style={styles.errorText}>{error}</Text></View> : null}
      <FlatList
        data={users}
        keyExtractor={(item) => String(item.user_id)}
        renderItem={renderUser}
        contentContainerStyle={[styles.list, users.length === 0 && styles.emptyList]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadPendingUsers(true)} />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="people-outline" size={46} color="#94A3B8" />
            <Text style={styles.emptyTitle}>No pending registrations</Text>
            <Text style={styles.emptyText}>New staff accounts will appear here for approval.</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8FAFC' },
  centeredText: { marginTop: 10, color: '#64748B' },
  list: { padding: 16, paddingBottom: 32 },
  emptyList: { flexGrow: 1 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, marginBottom: 14 },
  identityRow: { flexDirection: 'row', alignItems: 'flex-start' },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#DBEAFE', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#1D4ED8', fontSize: 18, fontWeight: '800' },
  identityText: { flex: 1, marginLeft: 10 },
  name: { color: '#0F172A', fontSize: 16, fontWeight: '800' },
  detail: { color: '#64748B', fontSize: 12, marginTop: 2 },
  pendingBadge: { backgroundColor: '#FEF3C7', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  pendingText: { color: '#92400E', fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  fieldLabel: { color: '#334155', fontSize: 12, fontWeight: '700', marginTop: 14, marginBottom: 7 },
  roleGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  roleOption: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, marginRight: 6, marginBottom: 6 },
  roleOptionSelected: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  roleOptionText: { color: '#475569', fontSize: 11, fontWeight: '700' },
  roleOptionTextSelected: { color: '#1D4ED8' },
  noteInput: { minHeight: 68, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, padding: 10, color: '#0F172A', textAlignVertical: 'top', backgroundColor: '#F8FAFC' },
  actions: { flexDirection: 'row', marginTop: 14 },
  actionButton: { flex: 1, height: 42, borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  rejectButton: { borderWidth: 1, borderColor: '#FDA4AF', backgroundColor: '#FFF1F2', marginRight: 8 },
  approveButton: { backgroundColor: '#16A34A' },
  rejectText: { color: '#BE123C', fontWeight: '800', marginLeft: 5 },
  approveText: { color: '#FFFFFF', fontWeight: '800', marginLeft: 5 },
  errorBanner: { margin: 16, marginBottom: 0, padding: 10, borderRadius: 8, backgroundColor: '#FFF1F2', flexDirection: 'row', alignItems: 'center' },
  errorText: { color: '#BE123C', flex: 1, marginLeft: 8, fontSize: 12 },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  emptyTitle: { color: '#334155', fontSize: 16, fontWeight: '800', marginTop: 12 },
  emptyText: { color: '#64748B', fontSize: 13, textAlign: 'center', marginTop: 5 },
});
