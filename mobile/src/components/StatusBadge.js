/**
 * StatusBadge Component
 * Modern color-coded status badges with icons for all admission pipeline states
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const STATUS_CONFIGS = {
  // Applicant statuses
  Submitted: {
    bg: '#EFF6FF',
    text: '#1D4ED8',
    border: '#BFDBFE',
    icon: 'document-text-outline',
  },
  'Under Review': {
    bg: '#FEF3C7',
    text: '#B45309',
    border: '#FDE68A',
    icon: 'eye-outline',
  },
  'Assessment Scheduled': {
    bg: '#F3E8FF',
    text: '#7E22CE',
    border: '#E9D5FF',
    icon: 'create-outline',
  },
  Offered: {
    bg: '#E0F2FE',
    text: '#0369A1',
    border: '#BAE6FD',
    icon: 'mail-unread-outline',
  },
  Waitlisted: {
    bg: '#FEF9C3',
    text: '#A16207',
    border: '#FEF08A',
    icon: 'hourglass-outline',
  },
  Accepted: {
    bg: '#DCFCE7',
    text: '#15803D',
    border: '#BBF7D0',
    icon: 'checkmark-circle-outline',
  },
  Enrolled: {
    bg: '#EEF2FF',
    text: '#4338CA',
    border: '#C7D2FE',
    icon: 'ribbon-outline',
  },
  Rejected: {
    bg: '#FFE4E6',
    text: '#BE123C',
    border: '#FECDD3',
    icon: 'close-circle-outline',
  },

  // Assessment results
  Passed: {
    bg: '#DCFCE7',
    text: '#15803D',
    border: '#BBF7D0',
    icon: 'trophy-outline',
  },
  Borderline: {
    bg: '#FEF9C3',
    text: '#A16207',
    border: '#FEF08A',
    icon: 'alert-circle-outline',
  },
  Failed: {
    bg: '#FFE4E6',
    text: '#BE123C',
    border: '#FECDD3',
    icon: 'close-outline',
  },

  // Payment & Offer statuses
  Confirmed: {
    bg: '#DCFCE7',
    text: '#15803D',
    border: '#BBF7D0',
    icon: 'checkmark-done-outline',
  },
  Pending: {
    bg: '#FEF3C7',
    text: '#B45309',
    border: '#FDE68A',
    icon: 'time-outline',
  },
  Active: {
    bg: '#DCFCE7',
    text: '#15803D',
    border: '#BBF7D0',
    icon: 'radio-button-on-outline',
  },
  Verified: {
    bg: '#DCFCE7',
    text: '#15803D',
    border: '#BBF7D0',
    icon: 'shield-checkmark-outline',
  },
};

export default function StatusBadge({ status, size = 'medium', style }) {
  const config = STATUS_CONFIGS[status] || {
    bg: '#F1F5F9',
    text: '#475569',
    border: '#E2E8F0',
    icon: 'information-circle-outline',
  };

  const isSmall = size === 'small';
  const iconSize = isSmall ? 12 : 14;

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: config.bg,
          borderColor: config.border,
          paddingVertical: isSmall ? 2 : 4,
          paddingHorizontal: isSmall ? 6 : 8,
        },
        style,
      ]}
    >
      <Ionicons name={config.icon} size={iconSize} color={config.text} style={styles.icon} />
      <Text style={[styles.text, { color: config.text, fontSize: isSmall ? 11 : 12 }]}>
        {status}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: 12,
    borderWidth: 1,
  },
  icon: {
    marginRight: 4,
  },
  text: {
    fontWeight: '600',
    letterSpacing: 0.2,
  },
});
