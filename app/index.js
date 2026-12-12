import React from 'react';
import { Redirect } from 'expo-router';
import { useAuth } from '../lib/auth';
import { isConfigured } from '../lib/supabase';
import { Card, H2, Loading, Muted, Screen } from '../components/ui';

// Decides where to send people when the app opens
export default function Index() {
  const { loading, session, profile } = useAuth();

  if (!isConfigured) {
    return (
      <Screen top={60}>
        <Card>
          <H2>Almost there</H2>
          <Muted style={{ marginTop: 6 }}>
            Add your Supabase address and key to the .env file (copy .env.example), then restart with
            "npx expo start -c".
          </Muted>
        </Card>
      </Screen>
    );
  }
  if (loading) return <Loading />;
  if (!session) return <Redirect href="/sign-in" />;
  if (!profile) return <Loading text="Setting up your account…" />;
  if (profile.role === 'staff') return <Redirect href={profile.clinic_id ? '/schedule' : '/clinic-setup'} />;
  return <Redirect href="/home" />;
}
