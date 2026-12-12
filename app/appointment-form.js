import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { router, Stack, useFocusEffect } from 'expo-router';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { fmtDateTime, speciesIcon } from '../lib/format';
import PatientPicker, { ownerName } from '../components/PatientPicker';
import SlotPicker from '../components/SlotPicker';
import { Button, Card, Chip, ChipRow, H2, Input, Label, Muted, Screen, Section } from '../components/ui';

// Staff book an appointment (phone call or walk-in)
export default function AppointmentForm() {
  const { clinic } = useAuth();
  const [pet, setPet] = useState(null);
  const [services, setServices] = useState([]);
  const [reason, setReason] = useState('Check-up');
  const [slot, setSlot] = useState(null);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  useFocusEffect(React.useCallback(() => {
    supabase.from('services').select('name').eq('clinic_id', clinic.id).eq('active', true).order('name')
      .then(({ data }) => setServices((data || []).map((s) => s.name)));
  }, [clinic?.id]));

  async function save() {
    if (!pet || !slot) return Alert.alert('New appointment', 'Choose the patient and a time.');
    setBusy(true);
    const { error } = await supabase.from('appointments').insert({
      clinic_id: clinic.id,
      pet_id: pet.id,
      owner_id: pet.owner_id,
      starts_at: slot.toISOString(),
      duration_min: clinic.slot_minutes || 30,
      reason,
      notes: notes.trim() || null,
      status: 'confirmed',
    });
    setBusy(false);
    if (error) return Alert.alert('Not booked', error.message);
    router.back();
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: 'New appointment' }} />
      {pet ? (
        <Card tone="primary">
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View>
              <H2>{speciesIcon(pet.species)} {pet.name}</H2>
              <Muted>{pet.breed || pet.species} · {ownerName(pet)}</Muted>
            </View>
            <Button small variant="secondary" title="Change" onPress={() => setPet(null)} />
          </View>
        </Card>
      ) : (
        <Section title="Patient" style={{ marginTop: 0 }}>
          <PatientPicker onPick={setPet} />
        </Section>
      )}
      {pet ? (
        <Card>
          <Label>Reason</Label>
          <ChipRow>
            {Array.from(new Set(['Check-up', ...services])).map((r) => <Chip key={r} label={r} active={reason === r} onPress={() => setReason(r)} />)}
          </ChipRow>
          <SlotPicker clinic={clinic} value={slot} onChange={setSlot} />
          <Input label="Notes" value={notes} onChangeText={setNotes} multiline />
          <Button title={slot ? `Book ${fmtDateTime(slot)}` : 'Book'} onPress={save} loading={busy} />
        </Card>
      ) : null}
    </Screen>
  );
}
