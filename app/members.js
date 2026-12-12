import React, { useCallback, useState } from 'react';
import { Alert, View } from 'react-native';
import { Stack, useFocusEffect } from 'expo-router';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { fmtDateLong, money } from '../lib/format';
import { Badge, Button, Card, Chip, ChipRow, Empty, Input, Label, ListItem, Screen, Section, Stat } from '../components/ui';

// Pet owner memberships of this clinic
export default function Members() {
  const { clinic } = useAuth();
  const [rows, setRows] = useState([]);
  const [email, setEmail] = useState('');
  const [months, setMonths] = useState(12);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('memberships')
      .select('id, owner_id, plan, expires_at, owner:profiles(full_name, phone)')
      .eq('clinic_id', clinic.id)
      .order('expires_at', { ascending: false });
    // Keep the latest membership per owner
    const seen = new Set();
    setRows((data || []).filter((m) => (seen.has(m.owner_id) ? false : seen.add(m.owner_id))));
  }, [clinic?.id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function add() {
    if (!email.trim()) return Alert.alert('Add member', 'Enter the email the pet owner signed up with.');
    setBusy(true);
    const { data, error } = await supabase.rpc('clinic_add_member', { p_email: email, p_months: months });
    setBusy(false);
    if (error) return Alert.alert('Not added', error.message);
    setEmail('');
    Alert.alert('Member added', `Valid until ${fmtDateLong(data)}`);
    load();
  }

  const now = new Date();
  const active = rows.filter((m) => new Date(m.expires_at) > now);
  const trials = active.filter((m) => m.plan === 'trial').length;
  const paid = active.length - trials;

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Members' }} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Stat label="Paying members" value={String(paid)} tone="ok" icon="ribbon-outline" />
        <Stat label="On free trial" value={String(trials)} tone="accent" icon="sparkles-outline" />
      </View>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
        <Stat label="Yearly value" value={money(paid * Number(clinic?.member_price_year || 0))} tone="info" icon="trending-up-outline" />
        <Stat label="Ended" value={String(rows.length - active.length)} tone="muted" icon="time-outline" />
      </View>

      <Section title="Paid at the counter?">
        <Card>
          <Input label="Owner's sign-in email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
          <Label>Add</Label>
          <ChipRow>
            {[1, 6, 12].map((m) => <Chip key={m} label={`${m} month${m > 1 ? 's' : ''}`} active={months === m} onPress={() => setMonths(m)} />)}
          </ChipRow>
          <Button title="Add membership" icon="person-add-outline" onPress={add} loading={busy} />
        </Card>
      </Section>

      <Section title={`All members (${rows.length})`}>
        <Card style={{ paddingVertical: 4 }}>
          {rows.length === 0 ? <Empty icon="ribbon-outline" text="No members yet" /> : null}
          {rows.map((m, i) => {
            const on = new Date(m.expires_at) > now;
            return (
              <ListItem
                key={m.id}
                icon="person-outline"
                tone={on ? 'ok' : 'muted'}
                title={m.owner?.full_name || 'Member'}
                subtitle={`${m.plan} · ${on ? 'until' : 'ended'} ${fmtDateLong(m.expires_at)}${m.owner?.phone ? ` · ${m.owner.phone}` : ''}`}
                right={<Badge label={on ? (m.plan === 'trial' ? 'Trial' : 'Active') : 'Ended'} tone={on ? (m.plan === 'trial' ? 'accent' : 'ok') : 'muted'} />}
                last={i === rows.length - 1}
              />
            );
          })}
        </Card>
      </Section>
    </Screen>
  );
}
