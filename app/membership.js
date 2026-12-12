import React, { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { usePay } from '../lib/payments';
import { fmtDateLong, money } from '../lib/format';
import { Badge, Body, Button, Card, colors, Empty, H1, H2, Input, ListItem, Muted, Screen, Section } from '../components/ui';

// Join a clinic: free trial, then pay yearly (or monthly) in the app
export default function Membership() {
  const { session, profile, clinic: myClinic, membership, isMember, refresh } = useAuth();
  const pay = usePay();
  const [clinics, setClinics] = useState(null);
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState(myClinic);
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState('');

  useEffect(() => {
    supabase.from('clinics').select('*').order('name').then(({ data }) => setClinics(data || []));
  }, []);

  useEffect(() => {
    if (!picked || !profile) return;
    supabase.from('memberships').select('id, plan, expires_at').eq('owner_id', profile.id).eq('clinic_id', picked.id)
      .order('expires_at', { ascending: false }).then(({ data }) => setHistory(data || []));
  }, [picked?.id, profile?.id, membership?.id, membership?.expires_at]);

  const usedTrial = history.length > 0;
  const current = history[0];
  const active = current && new Date(current.expires_at) > new Date();

  async function startTrial() {
    setBusy('trial');
    const { error } = await supabase.rpc('owner_start_trial', { p_clinic: picked.id });
    setBusy('');
    if (error) return Alert.alert('Trial not started', error.message);
    await refresh();
    Alert.alert('Welcome!', `Your free trial at ${picked.name} has started.`);
  }

  async function buy(plan) {
    try {
      setBusy(plan);
      const ok = await pay({ kind: 'membership', clinic_id: picked.id, plan }, { name: profile.full_name, email: session.user.email });
      if (ok) {
        // The payment server confirms in a moment
        setTimeout(async () => { await refresh(); setBusy(''); }, 2500);
        Alert.alert('Payment received', 'Thank you! Your membership is now active.');
      } else setBusy('');
    } catch (e) {
      setBusy('');
      Alert.alert('Payment', e.message);
    }
  }

  if (!picked) {
    const term = q.trim().toLowerCase();
    const shown = (clinics || []).filter((c) => !term || `${c.name} ${c.address || ''}`.toLowerCase().includes(term));
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Choose your clinic' }} />
        <Input placeholder="Search clinic name or area" value={q} onChangeText={setQ} />
        <Card style={{ paddingVertical: 4 }}>
          {clinics && shown.length === 0 ? <Empty icon="business-outline" text="No clinics found" /> : null}
          {shown.map((c, i) => (
            <ListItem key={c.id} icon="business-outline" title={c.name} subtitle={c.address || c.phone} onPress={() => setPicked(c)} last={i === shown.length - 1} />
          ))}
        </Card>
      </Screen>
    );
  }

  const benefits = (picked.member_benefits || '').split('\n').map((b) => b.trim()).filter(Boolean);
  const perMonth = Number(picked.member_price_year) / 12;

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Membership' }} />
      <Card tone="primary">
        <H1 style={{ color: colors.primaryDark, fontSize: 22 }}>{picked.name}</H1>
        <Muted>{picked.address}</Muted>
        {current ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
            <Badge label={active ? 'Active' : 'Ended'} tone={active ? 'ok' : 'muted'} />
            <Muted>{active ? 'Valid until' : 'Ended'} {fmtDateLong(current.expires_at)} · {current.plan}</Muted>
          </View>
        ) : null}
      </Card>

      <Section title="Members get">
        <Card>
          {benefits.map((b) => (
            <View key={b} style={{ flexDirection: 'row', gap: 10, paddingVertical: 6 }}>
              <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
              <Body style={{ flex: 1 }}>{b}</Body>
            </View>
          ))}
        </Card>
      </Section>

      <Section title={active ? 'Extend' : 'Choose a plan'}>
        {!usedTrial && picked.trial_days > 0 ? (
          <Card tone="accent">
            <H2>Try it free for {picked.trial_days} days</H2>
            <Muted style={{ marginBottom: 10 }}>No card needed. Pay only if you love it.</Muted>
            <Button variant="accent" title="Start free trial" icon="sparkles-outline" loading={busy === 'trial'} onPress={startTrial} />
          </Card>
        ) : null}
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <H2>Yearly</H2>
            <Badge label="Best value" tone="ok" />
          </View>
          <H1 style={{ marginTop: 6 }}>{money(picked.member_price_year)}<Muted> / year</Muted></H1>
          <Muted style={{ marginBottom: 10 }}>That's {money(perMonth)} a month, paid once a year.</Muted>
          <Button title="Pay yearly" icon="card-outline" loading={busy === 'yearly'} onPress={() => buy('yearly')} />
        </Card>
        {picked.member_price_month ? (
          <Card>
            <H2>Monthly</H2>
            <H1 style={{ marginTop: 6 }}>{money(picked.member_price_month)}<Muted> / month</Muted></H1>
            <Button variant="secondary" title="Pay for 1 month" icon="card-outline" loading={busy === 'monthly'} onPress={() => buy('monthly')} />
          </Card>
        ) : null}
        <Muted style={{ textAlign: 'center' }}>Pay by card (save it for next time), FPX online banking or e-wallet. You can also pay at the clinic counter.</Muted>
      </Section>

      {!isMember ? (
        <Button variant="ghost" title="Choose a different clinic" onPress={() => setPicked(null)} />
      ) : null}
    </Screen>
  );
}
