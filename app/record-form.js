import React, { useState } from 'react';
import { Alert } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { dateKey } from '../lib/format';
import { Button, Card, Input, Screen } from '../components/ui';

// Vet writes a visit record. Pet owners see it in Babies.
export default function RecordForm() {
  const { petId, appointmentId } = useLocalSearchParams();
  const { profile, clinic } = useAuth();
  const [f, setF] = useState({ visit_date: dateKey(), weight_kg: '', diagnosis: '', treatment: '', notes: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));

  async function save() {
    if (!f.diagnosis.trim() && !f.treatment.trim()) return Alert.alert('Health record', 'Add a diagnosis or treatment.');
    setBusy(true);
    const weight = f.weight_kg ? Number(f.weight_kg) : null;
    const { error } = await supabase.from('medical_records').insert({
      clinic_id: clinic.id, pet_id: petId, vet_id: profile.id, appointment_id: appointmentId || null,
      visit_date: f.visit_date, weight_kg: weight, diagnosis: f.diagnosis.trim() || null,
      treatment: f.treatment.trim() || null, notes: f.notes.trim() || null,
    });
    if (!error && weight) await supabase.from('pets').update({ weight_kg: weight }).eq('id', petId);
    setBusy(false);
    if (error) return Alert.alert('Not saved', error.message);
    router.back();
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Health record' }} />
      <Card>
        <Input label="Visit date (YYYY-MM-DD)" value={f.visit_date} onChangeText={set('visit_date')} />
        <Input label="Weight (kg)" value={f.weight_kg} onChangeText={set('weight_kg')} keyboardType="decimal-pad" />
        <Input label="Diagnosis" value={f.diagnosis} onChangeText={set('diagnosis')} multiline placeholder="e.g. Mild ear infection (left)" />
        <Input label="Treatment" value={f.treatment} onChangeText={set('treatment')} multiline placeholder="e.g. Ear drops 2x daily for 7 days" />
        <Input label="Notes for the owner" value={f.notes} onChangeText={set('notes')} multiline placeholder="e.g. Recheck in 2 weeks" />
        <Button title="Save record" onPress={save} loading={busy} />
      </Card>
    </Screen>
  );
}
