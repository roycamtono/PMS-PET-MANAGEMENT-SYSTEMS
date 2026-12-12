import React from 'react';
import { router } from 'expo-router';
import { useAuth } from '../lib/auth';
import { fmtDateLong } from '../lib/format';
import { Button, Card, Empty, H2, Muted, Screen } from './ui';

// Wraps member-only screens. Non-members see a friendly way to join.
export default function MemberGate({ children }) {
  const { isMember, membership, clinic } = useAuth();
  if (isMember) return children;

  const expired = Boolean(membership);
  return (
    <Screen>
      <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
        <Empty icon="lock-closed-outline" text="" />
        <H2 style={{ textAlign: 'center' }}>{expired ? 'Your membership has ended' : 'For clinic members'}</H2>
        <Muted style={{ textAlign: 'center', marginTop: 6, marginBottom: 16 }}>
          {expired
            ? `Your ${clinic?.name ?? 'clinic'} membership ended on ${fmtDateLong(membership.expires_at)}. Renew to book visits and see your babies' health.`
            : 'Join your vet clinic to book visits, get reminders and keep your pets’ health records in your pocket.'}
        </Muted>
        <Button title={expired ? 'Renew membership' : 'Join a clinic'} icon="ribbon-outline" onPress={() => router.push('/membership')} style={{ alignSelf: 'stretch' }} />
      </Card>
    </Screen>
  );
}
