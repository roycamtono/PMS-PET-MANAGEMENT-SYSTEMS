import React, { useCallback, useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { fmtDate, fmtTime, speciesIcon } from '../../lib/format';
import { ownerName } from '../../components/PatientPicker';
import { Badge, Button, Card, H2, Loading, Muted, Row, Screen, Section } from '../../components/ui';

export default function AppointmentDetail() {
  const { id } = useLocalSearchParams();
  const { profile } = useAuth();
  const isStaff = profile?.role === 'staff';
  const [a, setA] = useState(null);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('appointments')
      .select('*, pet:pets(id, name, species, breed, owner_id, owner_name, owner_phone, owner:profiles(full_name, phone)), clinic:clinics(name, phone, address)')
      .eq('id', id)
      .maybeSingle();
    setA(data);
  }, [id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!a) return <Loading />;

  async function setStatus(status) {
    setBusy(status);
    const { error } = await supabase.from('appointments').update({ status }).eq('id', a.id);
    setBusy('');
    if (error) return Alert.alert('Not updated', error.message);
    load();
  }

  async function ownerCancel() {
    Alert.alert('Cancel this visit?', '', [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Cancel visit', style: 'destructive', onPress: async () => {
          const { error } = await supabase.rpc('owner_cancel_appointment', { p_id: a.id });
          if (error) return Alert.alert('Not cancelled', error.message);
          load();
        },
      },
    ]);
  }

  async function makeBill() {
    setBusy('bill');
    const { data: existing } = await supabase.from('sales').select('id').eq('appointment_id', a.id).maybeSingle();
    if (existing) { setBusy(''); return router.push(`/sale/${existing.id}`); }
    const { data, error } = await supabase.from('sales')
      .insert({ clinic_id: a.clinic_id, pet_id: a.pet_id, appointment_id: a.id })
      .select('id').single();
    setBusy('');
    if (error) return Alert.alert('Bill not created', error.message);
    router.push(`/sale/${data.id}`);
  }

  const phone = a.pet?.owner?.phone || a.pet?.owner_phone;

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Appointment' }} />
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <H2>{fmtDate(a.starts_at)}</H2>
          <Badge status={a.status} />
        </View>
        <Muted style={{ fontSize: 16, marginTop: 2 }}>{fmtTime(a.starts_at)} · {a.duration_min} min</Muted>
        <View style={{ marginTop: 10 }}>
          <Row label="Pet" value={`${speciesIcon(a.pet?.species)} ${a.pet?.name} (${a.pet?.breed || a.pet?.species})`} />
          <Row label="Reason" value={a.reason} />
          {isStaff ? <Row label="Owner" value={ownerName(a.pet)} /> : <Row label="Clinic" value={a.clinic?.name} />}
          {a.notes ? <Row label="Notes" value={a.notes} /> : null}
        </View>
      </Card>

      {isStaff ? (
        <Section title="Actions">
          {a.status === 'requested' ? (
            <>
              <Button title="Confirm" icon="checkmark" loading={busy === 'confirmed'} onPress={() => setStatus('confirmed')} />
              <Button variant="danger" title="Decline" loading={busy === 'cancelled'} onPress={() => setStatus('cancelled')} />
            </>
          ) : null}
          {a.status === 'confirmed' ? (
            <>
              <Button title="Check in (arrived)" icon="log-in-outline" loading={busy === 'checked_in'} onPress={() => setStatus('checked_in')} />
              <Button variant="secondary" title="Mark no-show" loading={busy === 'no_show'} onPress={() => setStatus('no_show')} />
              <Button variant="danger" title="Cancel" loading={busy === 'cancelled'} onPress={() => setStatus('cancelled')} />
            </>
          ) : null}
          {a.status === 'checked_in' ? (
            <Button title="Complete visit" icon="checkmark-done" loading={busy === 'completed'} onPress={() => setStatus('completed')} />
          ) : null}
          {['checked_in', 'completed'].includes(a.status) ? (
            <>
              <Button variant="secondary" icon="document-text-outline" title="Add health record" onPress={() => router.push(`/record-form?petId=${a.pet.id}&appointmentId=${a.id}`)} />
              <Button variant="secondary" icon="eyedrop-outline" title="Add vaccination" onPress={() => router.push(`/vaccine-form?petId=${a.pet.id}`)} />
              <Button variant="secondary" icon="receipt-outline" title="Create bill" loading={busy === 'bill'} onPress={makeBill} />
            </>
          ) : null}
          <Button variant="ghost" icon="paw-outline" title={`Open ${a.pet?.name}'s records`} onPress={() => router.push(`/pet/${a.pet.id}`)} />
          {phone ? <Button variant="ghost" icon="call-outline" title={`Call ${phone}`} onPress={() => Linking.openURL(`tel:${phone}`)} /> : null}
        </Section>
      ) : (
        <Section title="">
          {['requested', 'confirmed'].includes(a.status) ? (
            <Button variant="danger" title="Cancel visit" onPress={ownerCancel} />
          ) : null}
          {a.clinic?.phone ? <Button variant="ghost" icon="call-outline" title={`Call ${a.clinic.name}`} onPress={() => Linking.openURL(`tel:${a.clinic.phone}`)} /> : null}
        </Section>
      )}
    </Screen>
  );
}
