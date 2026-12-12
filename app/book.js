import React, { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { router, Stack, useFocusEffect } from 'expo-router';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { fmtDateTime, speciesIcon } from '../lib/format';
import { scheduleVisitReminder } from '../lib/reminders';
import MemberGate from '../components/MemberGate';
import SlotPicker from '../components/SlotPicker';
import { Button, Card, Chip, ChipRow, Input, Label, Muted, Screen } from '../components/ui';

function Book() {
  const { profile, clinic } = useAuth();
  const [pets, setPets] = useState([]);
  const [services, setServices] = useState([]);
  const [pet, setPet] = useState(null);
  const [reason, setReason] = useState('Check-up');
  const [slot, setSlot] = useState(null);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  useFocusEffect(useCallback(() => {
    supabase.from('pets').select('id, name, species').eq('owner_id', profile.id).order('created_at')
      .then(({ data }) => { setPets(data || []); if (!pet && data?.length) setPet(data[0]); });
    supabase.from('services').select('name').eq('clinic_id', clinic.id).eq('active', true).order('name')
      .then(({ data }) => setServices((data || []).map((s) => s.name)));
  }, [profile?.id, clinic?.id]));

  async function submit() {
    if (!pet) return Alert.alert('Book a visit', 'Add your pet first.');
    if (!slot) return Alert.alert('Book a visit', 'Pick a day and time.');
    setBusy(true);
    const { error } = await supabase.from('appointments').insert({
      clinic_id: clinic.id,
      pet_id: pet.id,
      owner_id: profile.id,
      starts_at: slot.toISOString(),
      duration_min: clinic.slot_minutes || 30,
      reason,
      notes: notes.trim() || null,
      status: 'requested',
    });
    setBusy(false);
    if (error) return Alert.alert('Not booked', error.message);
    scheduleVisitReminder({ startsAt: slot, petName: pet.name, clinicName: clinic.name });
    Alert.alert('Request sent', `${pet.name} · ${fmtDateTime(slot)}\nThe clinic will confirm shortly.`);
    router.back();
  }

  const reasons = Array.from(new Set(['Check-up', ...services, 'Sick / not eating', 'Other']));

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Book a visit' }} />
      <Muted style={{ marginBottom: 14 }}>{clinic.name}</Muted>
      <Card>
        <Label>Which baby?</Label>
        {pets.length === 0 ? (
          <Button variant="secondary" icon="add" title="Add a pet first" onPress={() => router.push('/pet-form')} style={{ marginBottom: 14 }} />
        ) : (
          <ChipRow>
            {pets.map((p) => (
              <Chip key={p.id} label={`${speciesIcon(p.species)} ${p.name}`} active={pet?.id === p.id} onPress={() => setPet(p)} />
            ))}
          </ChipRow>
        )}
        <Label>Reason</Label>
        <ChipRow>
          {reasons.map((r) => <Chip key={r} label={r} active={reason === r} onPress={() => setReason(r)} />)}
        </ChipRow>
        <SlotPicker clinic={clinic} value={slot} onChange={setSlot} />
        <Input label="Anything the vet should know?" value={notes} onChangeText={setNotes} multiline placeholder="e.g. Vomited twice since yesterday" />
        <Button title={slot ? `Request ${fmtDateTime(slot)}` : 'Request visit'} onPress={submit} loading={busy} />
      </Card>
    </Screen>
  );
}

export default function BookScreen() {
  return <MemberGate><Book /></MemberGate>;
}
