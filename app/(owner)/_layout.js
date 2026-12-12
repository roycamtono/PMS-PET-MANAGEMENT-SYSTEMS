import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { useAuth } from '../../lib/auth';
import { tabIcon, tabScreenOptions } from '../../components/ui';

// Pet owner tab bar: Home · Appointments · Babies · Profile
export default function OwnerTabs() {
  const { loading, session, profile } = useAuth();
  if (!loading && !session) return <Redirect href="/sign-in" />;
  if (profile?.role === 'staff') return <Redirect href="/" />;

  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="home" options={{ title: 'Home', tabBarIcon: tabIcon('home') }} />
      <Tabs.Screen name="visits" options={{ title: 'Appointments', tabBarIcon: tabIcon('calendar') }} />
      <Tabs.Screen name="babies" options={{ title: 'Babies', tabBarIcon: tabIcon('paw') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: tabIcon('person-circle') }} />
    </Tabs>
  );
}
