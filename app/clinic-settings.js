import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { Button, Card, Input, Muted, Screen, Section } from '../components/ui';

const hhmm = (t) => String(t || '').slice(0, 5);

export default function ClinicSettings() {
  const { clinic, isAdmin, refresh } = useAuth();
  const [f, setF] = useState({
    name: clinic?.name || '', address: clinic?.address || '', phone: clinic?.phone || '',
    open_time: hhmm(clinic?.open_time), close_time: hhmm(clinic?.close_time), slot_minutes: String(clinic?.slot_minutes || 30),
    member_price_year: String(Number(clinic?.member_price_year || 99)),
    member_price_month: clinic?.member_price_month ? String(Number(clinic.member_price_month)) : '',
    trial_days: String(clinic?.trial_days ?? 30), member_benefits: clinic?.member_benefits || '',
  });
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));

  async function save() {
    if (!/^\d{2}:\d{2}$/.test(f.open_time) || !/^\d{2}:\d{2}$/.test(f.close_time)) {
      return Alert.alert('Opening hours', 'Use 24-hour time like 09:00 and 18:00.');
    }
    setBusy(true);
    const { error } = await supabase.from('clinics').update({
      name: f.name.trim(), address: f.address.trim() || null, phone: f.phone.trim() || null,
      open_time: f.open_time, close_time: f.close_time, slot_minutes: Number(f.slot_minutes) || 30,
      member_price_year: Number(f.member_price_year) || 0,
      member_price_month: f.member_price_month ? Number(f.member_price_month) : null,
      trial_days: Number(f.trial_days) || 0, member_benefits: f.member_benefits,
    }).eq('id', clinic.id);
    setBusy(false);
    if (error) return Alert.alert('Not saved', error.message);
    await refresh();
    router.back();
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Clinic settings' }} />
      {!isAdmin ? <Muted style={{ marginBottom: 10 }}>Only the clinic owner can save changes.</Muted> : null}
      <Card>
        <Input label="Clinic name" value={f.name} onChangeText={set('name')} />
        <Input label="Address" value={f.address} onChangeText={set('address')} />
        <Input label="Phone" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
      </Card>
      <Section title="Booking hours">
        <Card>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Input label="Opens" value={f.open_time} onChangeText={set('open_time')} placeholder="09:00" /></View>
            <View style={{ flex: 1 }}><Input label="Closes" value={f.close_time} onChangeText={set('close_time')} placeholder="18:00" /></View>
            <View style={{ flex: 1 }}><Input label="Slot (min)" value={f.slot_minutes} onChangeText={set('slot_minutes')} keyboardType="number-pad" /></View>
          </View>
        </Card>
      </Section>
      <Section title="Membership">
        <Card>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Input label="Yearly (RM)" value={f.member_price_year} onChangeText={set('member_price_year')} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><Input label="Monthly (RM)" value={f.member_price_month} onChangeText={set('member_price_month')} keyboardType="decimal-pad" placeholder="Off" /></View>
            <View style={{ flex: 1 }}><Input label="Free days" value={f.trial_days} onChangeText={set('trial_days')} keyboardType="number-pad" /></View>
          </View>
          <Input label="Member benefits (one per line)" value={f.member_benefits} onChangeText={set('member_benefits')} multiline />
        </Card>
      </Section>
      {isAdmin ? <Button title="Save settings" onPress={save} loading={busy} /> : null}
    </Screen>
  );
}
