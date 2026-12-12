import React from 'react';
import { Pressable } from 'react-native';
import { Redirect, router, Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../lib/auth';
import { colors, tabIcon, tabScreenOptions } from '../../components/ui';

function AddButton({ to }) {
  return (
    <Pressable onPress={() => router.push(to)} hitSlop={12} style={{ marginRight: 16 }}>
      <Ionicons name="add-circle" size={30} color={colors.primary} />
    </Pressable>
  );
}

// Clinic tab bar: Appointments · Punch In · Stock · Sales · Clinic
export default function ClinicTabs() {
  const { loading, session, profile } = useAuth();
  if (!loading && !session) return <Redirect href="/sign-in" />;
  if (profile && (profile.role !== 'staff' || !profile.clinic_id)) return <Redirect href="/" />;

  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="schedule" options={{ title: 'Appointments', tabBarIcon: tabIcon('calendar'), headerRight: () => <AddButton to="/appointment-form" /> }} />
      <Tabs.Screen name="punch" options={{ title: 'Punch In', tabBarIcon: tabIcon('finger-print') }} />
      <Tabs.Screen name="stock" options={{ title: 'Stock', tabBarIcon: tabIcon('cube'), headerRight: () => <AddButton to="/product-form" /> }} />
      <Tabs.Screen name="sales" options={{ title: 'Sales', tabBarIcon: tabIcon('cash'), headerRight: () => <AddButton to="/sale-new" /> }} />
      <Tabs.Screen name="manage" options={{ title: 'Clinic', tabBarIcon: tabIcon('business') }} />
    </Tabs>
  );
}
