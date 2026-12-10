/**
 * App Navigation Architecture
 * Native Stack & Bottom Tab Navigation configured for Expo Go
 */

import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';

// Screens
import LoginScreen from '../screens/Auth/LoginScreen';
import AdmissionsDashboard from '../screens/Dashboard/AdmissionsDashboard';
import ApplicationListScreen from '../screens/Applications/ApplicationListScreen';
import NewApplicationScreen from '../screens/Applications/NewApplicationScreen';
import ApplicantDetailsScreen from '../screens/Applications/ApplicantDetailsScreen';
import AssessmentScreen from '../screens/Assessments/AssessmentScreen';
import OffersManagementScreen from '../screens/Offers/OffersManagementScreen';
import PaymentCaptureScreen from '../screens/Payments/PaymentCaptureScreen';
import EnrollmentScreen from '../screens/Enrollment/EnrollmentScreen';
import VacancyOverviewScreen from '../screens/Vacancies/VacancyOverviewScreen';
import StaffApprovalsScreen from '../screens/Admin/StaffApprovalsScreen';
import { canAccess, getRolePermissions } from '../config/rolePermissions';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const TAB_CONFIG = {
  Dashboard: {
    name: 'DashboardTab',
    component: AdmissionsDashboard,
    title: 'Role Dashboard',
    label: 'Dashboard',
    icon: 'grid',
  },
  Applications: {
    name: 'ApplicationsTab',
    component: ApplicationListScreen,
    title: 'Applications',
    label: 'Applicants',
    icon: 'file-tray-full',
  },
  Vacancies: {
    name: 'VacanciesTab',
    component: VacancyOverviewScreen,
    title: 'Class Seat Quotas',
    label: 'Vacancies',
    icon: 'school',
  },
  Enrollment: {
    name: 'EnrollmentTab',
    component: EnrollmentScreen,
    title: 'Student Enrollments',
    label: 'Enrollment',
    icon: 'ribbon',
  },
  Payments: {
    name: 'PaymentsTab',
    component: PaymentCaptureScreen,
    title: 'Fee Collection',
    label: 'Payments',
    icon: 'wallet',
  },
  StaffApprovals: {
    name: 'StaffApprovalsTab',
    component: StaffApprovalsScreen,
    title: 'Staff Approvals',
    label: 'Approvals',
    icon: 'person-circle',
  },
};

function MainTabNavigator({ userRole }) {
  const permissions = getRolePermissions(userRole);
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerStyle: {
          backgroundColor: '#0F172A',
        },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: {
          fontWeight: '700',
          fontSize: 17,
        },
        tabBarActiveTintColor: '#2563EB',
        tabBarInactiveTintColor: '#94A3B8',
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: '#E2E8F0',
          height: 60,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
        tabBarIcon: ({ focused, color }) => {
          const config = Object.values(TAB_CONFIG).find((item) => item.name === route.name);
          const iconName = `${config.icon}${focused ? '' : '-outline'}`;
          return <Ionicons name={iconName} size={22} color={color} />;
        },
      })}
    >
      {permissions.tabs.map((tabName) => {
        const tab = TAB_CONFIG[tabName];
        return (
          <Tab.Screen
            key={tab.name}
            name={tab.name}
            component={tab.component}
            options={{
              title: tab.title,
              tabBarLabel: tab.label,
              headerShown: tabName === 'Dashboard',
            }}
          />
        );
      })}
    </Tab.Navigator>
  );
}

export default function AppNavigator({ initialRoute = 'Auth', userRole, onLoginSuccess }) {
  return (
    <Stack.Navigator
      initialRouteName={initialRoute}
      screenOptions={{
        headerStyle: {
          backgroundColor: '#0F172A',
        },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: {
          fontWeight: '700',
          fontSize: 17,
        },
        headerBackTitleVisible: false,
      }}
    >
      {/* Auth Screen */}
      <Stack.Screen
        name="Auth"
        options={{ headerShown: false }}
      >
        {(props) => <LoginScreen {...props} onLoginSuccess={onLoginSuccess} />}
      </Stack.Screen>

      {/* Main Tab Controller */}
      <Stack.Screen
        name="Main"
        options={{ headerShown: false }}
      >
        {(props) => (
          <MainTabNavigator
            {...props}
            userRole={props.route.params?.userRole || userRole}
          />
        )}
      </Stack.Screen>

      {/* Stack Details Screens */}
      {canAccess(userRole, 'NewApplication') && (
        <Stack.Screen name="NewApplicationScreen" component={NewApplicationScreen} options={{ title: 'New Application' }} />
      )}
      {canAccess(userRole, 'ApplicantDetails') && (
        <Stack.Screen name="ApplicantDetailsScreen" component={ApplicantDetailsScreen} options={{ title: 'Student Dossier' }} />
      )}
      {canAccess(userRole, 'Assessment') && (
        <Stack.Screen name="AssessmentScreen" component={AssessmentScreen} options={{ title: 'Entrance Assessment' }} />
      )}
      {canAccess(userRole, 'Offers') && (
        <Stack.Screen name="OffersManagementScreen" component={OffersManagementScreen} options={{ title: 'Admission Offers' }} />
      )}
      {canAccess(userRole, 'Payment') && (
        <Stack.Screen name="PaymentCaptureScreen" component={PaymentCaptureScreen} options={{ title: 'Capture Fee Payment' }} />
      )}
      {canAccess(userRole, 'Enrollment') && (
        <Stack.Screen name="EnrollmentScreen" component={EnrollmentScreen} options={{ title: 'Student Enrollment' }} />
      )}
      {canAccess(userRole, 'Vacancies') && (
        <Stack.Screen name="VacancyOverviewScreen" component={VacancyOverviewScreen} options={{ title: 'Vacancies Overview' }} />
      )}
      {canAccess(userRole, 'StaffApprovals') && (
        <Stack.Screen name="StaffApprovalsScreen" component={StaffApprovalsScreen} options={{ title: 'Staff Approvals' }} />
      )}
    </Stack.Navigator>
  );
}
