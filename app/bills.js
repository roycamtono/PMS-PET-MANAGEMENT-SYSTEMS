import React, { useCallback, useState } from 'react';
import { router, Stack, useFocusEffect } from 'expo-router';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { fmtDate, money } from '../lib/format';
import { Badge, Card, Empty, ListItem, Screen } from '../components/ui';

export default function Bills() {
  const { profile } = useAuth();
  const [bills, setBills] = useState(null);

  useFocusEffect(useCallback(() => {
    supabase.from('sales').select('id, number, total, status, created_at, clinic:clinics(name), pet:pets(name)')
      .eq('owner_id', profile.id).neq('status', 'void').order('created_at', { ascending: false })
      .then(({ data }) => setBills(data || []));
  }, [profile?.id]));

  return (
    <Screen>
      <Stack.Screen options={{ title: 'My bills' }} />
      <Card style={{ paddingVertical: 4 }}>
        {bills && bills.length === 0 ? <Empty icon="receipt-outline" text="No bills yet" /> : null}
        {(bills || []).map((b, i) => (
          <ListItem
            key={b.id}
            icon="receipt-outline"
            tone={b.status === 'paid' ? 'ok' : 'warn'}
            title={`${money(b.total)} · ${b.pet?.name || b.clinic?.name}`}
            subtitle={`${b.number} · ${fmtDate(b.created_at)} · ${b.clinic?.name}`}
            right={<Badge status={b.status} />}
            onPress={() => router.push(`/sale/${b.id}`)}
            last={i === bills.length - 1}
          />
        ))}
      </Card>
    </Screen>
  );
}
