/**
 * ClassPicker Component
 * Modal-based class selector with Level filtering (Nursery, Primary, Secondary) and search
 */

import React, { useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  FlatList,
  TextInput,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function ClassPicker({
  classes = [],
  selectedClassId,
  onSelect,
  placeholder = 'Select Class',
  label,
  error,
}) {
  const [modalVisible, setModalVisible] = useState(false);
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState('All');

  const selectedClass = classes.find(
    (c) => String(c.class_id) === String(selectedClassId)
  );

  const filteredClasses = classes.filter((item) => {
    const matchesLevel =
      levelFilter === 'All' || item.school_level === levelFilter;
    const name = `${item.class_name} ${item.stream || ''} ${item.class_teacher || ''}`.toLowerCase();
    const matchesSearch = name.includes(search.toLowerCase());
    return matchesLevel && matchesSearch;
  });

  const getLevelBadgeColor = (lvl) => {
    switch (lvl) {
      case 'Nursery':
        return '#F59E0B';
      case 'Primary':
        return '#2563EB';
      case 'Secondary':
        return '#7C3AED';
      default:
        return '#64748B';
    }
  };

  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}

      <TouchableOpacity
        style={[styles.pickerButton, error ? styles.buttonError : null]}
        activeOpacity={0.8}
        onPress={() => setModalVisible(true)}
      >
        <Ionicons
          name="school-outline"
          size={18}
          color={selectedClass ? '#2563EB' : '#94A3B8'}
          style={styles.buttonIcon}
        />
        <Text
          style={[
            styles.buttonText,
            selectedClass ? styles.selectedText : styles.placeholderText,
          ]}
          numberOfLines={1}
        >
          {selectedClass
            ? `${selectedClass.class_name}${selectedClass.stream ? ` (${selectedClass.stream})` : ''} • ${selectedClass.school_level}`
            : placeholder}
        </Text>
        <Ionicons name="chevron-down-outline" size={18} color="#94A3B8" />
      </TouchableOpacity>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setModalVisible(false)}
      >
        <SafeAreaView style={styles.modalSafe}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <TouchableOpacity
              onPress={() => setModalVisible(false)}
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={24} color="#0F172A" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Select Class & Stream</Text>
            <View style={{ width: 40 }} />
          </View>

          {/* Search Box */}
          <View style={styles.searchContainer}>
            <Ionicons name="search-outline" size={18} color="#94A3B8" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search by class name, stream, teacher..."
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

          {/* Level Filter Tabs */}
          <View style={styles.levelTabs}>
            {['All', 'Nursery', 'Primary', 'Secondary'].map((lvl) => {
              const active = levelFilter === lvl;
              return (
                <TouchableOpacity
                  key={lvl}
                  onPress={() => setLevelFilter(lvl)}
                  style={[styles.levelTab, active ? styles.levelTabActive : null]}
                >
                  <Text
                    style={[
                      styles.levelTabText,
                      active ? styles.levelTabTextActive : null,
                    ]}
                  >
                    {lvl}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Class List */}
          <FlatList
            data={filteredClasses}
            keyExtractor={(item) => String(item.class_id)}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => {
              const isSelected = String(item.class_id) === String(selectedClassId);
              const badgeColor = getLevelBadgeColor(item.school_level);

              return (
                <TouchableOpacity
                  style={[
                    styles.classItem,
                    isSelected ? styles.classItemSelected : null,
                  ]}
                  activeOpacity={0.7}
                  onPress={() => {
                    onSelect(item.class_id, item);
                    setModalVisible(false);
                  }}
                >
                  <View style={styles.classItemLeft}>
                    <View style={styles.classTitleRow}>
                      <Text style={styles.classItemTitle}>
                        {item.class_name}
                      </Text>
                      {item.stream ? (
                        <View style={styles.streamBadge}>
                          <Text style={styles.streamText}>{item.stream}</Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={styles.classDetailsRow}>
                      <View
                        style={[
                          styles.levelPill,
                          { backgroundColor: `${badgeColor}15` },
                        ]}
                      >
                        <Text style={[styles.levelPillText, { color: badgeColor }]}>
                          {item.school_level}
                        </Text>
                      </View>

                      {item.class_teacher ? (
                        <Text style={styles.teacherText} numberOfLines={1}>
                          Tr: {item.class_teacher}
                        </Text>
                      ) : null}

                      {item.capacity ? (
                        <Text style={styles.capacityText}>
                          Cap: {item.capacity}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  {isSelected ? (
                    <Ionicons name="checkmark-circle" size={24} color="#2563EB" />
                  ) : (
                    <Ionicons name="chevron-forward-outline" size={18} color="#CBD5E1" />
                  )}
                </TouchableOpacity>
              );
            }}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Ionicons name="school-outline" size={48} color="#CBD5E1" />
                <Text style={styles.emptyText}>No classes matching criteria</Text>
              </View>
            }
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  pickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  buttonError: {
    borderColor: '#EF4444',
  },
  buttonIcon: {
    marginRight: 10,
  },
  buttonText: {
    flex: 1,
    fontSize: 14,
  },
  selectedText: {
    color: '#0F172A',
    fontWeight: '600',
  },
  placeholderText: {
    color: '#94A3B8',
  },
  errorText: {
    color: '#EF4444',
    fontSize: 12,
    marginTop: 4,
  },

  // Modal styles
  modalSafe: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  closeBtn: {
    padding: 6,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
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
  levelTabs: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginVertical: 12,
    backgroundColor: '#E2E8F0',
    borderRadius: 10,
    padding: 3,
  },
  levelTab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
  },
  levelTabActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  levelTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  levelTabTextActive: {
    color: '#2563EB',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  classItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  classItemSelected: {
    borderColor: '#2563EB',
    backgroundColor: '#EFF6FF',
  },
  classItemLeft: {
    flex: 1,
    marginRight: 10,
  },
  classTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  classItemTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  streamBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 6,
  },
  streamText: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '600',
  },
  classDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    flexWrap: 'wrap',
  },
  levelPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginRight: 8,
  },
  levelPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  teacherText: {
    fontSize: 12,
    color: '#64748B',
    marginRight: 8,
    flexShrink: 1,
  },
  capacityText: {
    fontSize: 12,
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
    marginTop: 10,
  },
});
