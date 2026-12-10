/**
 * School Admission and Enrollment Management System (AEMS)
 * Kingsway Academy Mobile Application (Expo Go)
 */

import React, { useState, useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import AppNavigator from './src/navigation/AppNavigator';
import { getStoredAuth } from './src/api/client';

export default function App() {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [initialRoute, setInitialRoute] = useState('Auth');
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    async function checkAuth() {
      try {
        const { user, token } = await getStoredAuth();
        if (user && token) {
          setCurrentUser(user);
          setInitialRoute('Main');
        } else {
          setInitialRoute('Auth');
        }
      } catch (err) {
        console.warn('Auth check error', err);
        setInitialRoute('Auth');
      } finally {
        setCheckingAuth(false);
      }
    }
    checkAuth();
  }, []);

  const handleLoginSuccess = (user) => {
    setCurrentUser(user);
  };

  if (checkingAuth) {
    return (
      <View style={styles.splashContainer}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" backgroundColor="#0F172A" />
      <NavigationContainer>
        <AppNavigator initialRoute={initialRoute} userRole={currentUser?.role} onLoginSuccess={handleLoginSuccess} />
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
