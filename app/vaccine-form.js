import React, { useState } from 'react';
import { Alert } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { dateKey } from '../lib/format';
import { Button, Card, Chip, ChipRow, Input, Label, Screen } from '../components/ui';

const COMMON = ['DHPPi (dog)', 'Rabies', 'Leptospirosis (dog)', 'Kennel cough (dog)', 'FVRCP (cat)', 'FeLV (cat)'];

function inOneYear(from) {
  const d = new Date(from);
  d.setFullYear(d.getFullYear() + 1);
  return dateKey(d);
}

export default function VaccineForm() {
  const { petId } = useLocalSearchParams();
  const { clinic } = useAuth();
  const today = dateKey();
  const [f, setF] = useState({ vaccine: '', given_on: today, next_due: inOneYear(new Date()), batch_no: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));

  async function save() {
    if (!f.vaccine.trim()) return Alert.alert('Vaccination', 'Choose or type the vaccine.');
    setBusy(true);
    const { error } = await supabase.from('vaccinations').insert({
      clinic_id: clinic.id, pet_id: petId, vaccine: f.vaccine.trim(), given_on: f.given_on,
      next_due: f.next_due || null, batch_no: f.batch_no.trim() || null,
    });
    setBusy(false);
    if (error) return Alert.alert('Not saved', error.message);
    router.back();
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Vaccination' }} />
      <Card>
        <Label>Vaccine</Label>
        <ChipRow>{COMMON.map((v) => <Chip key={v} label={v} active={f.vaccine === v} onPress={() => set('vaccine')(v)} />)}</ChipRow>
        <Input placeholder="Or type another vaccine" value={COMMON.includes(f.vaccine) ? '' : f.vaccine} onChangeText={set('vaccine')} />
        <Input label="Given on (YYYY-MM-DD)" value={f.given_on} onChangeText={set('given_on')} />
        <Label>Next due</Label>
        <ChipRow>
          {[['2 weeks', 14], ['3 weeks', 21], ['1 year', 365], ['3 years', 1095]].map(([label, days]) => {
            const d = new Date(f.given_on);
            d.setDate(d.getDate() + days);
            const v = Number.isNaN(d.getTime()) ? '' : dateKey(d);
            return <Chip key={label} label={label} active={f.next_due === v} onPress={() => set('next_due')(v)} />;
          })}
        </ChipRow>
        <Input value={f.next_due} onChangeText={set('next_due')} placeholder="YYYY-MM-DD" />
        <Input label="Batch number" value={f.batch_no} onChangeText={set('batch_no')} />
        <Button title="Save vaccination" onPress={save} loading={busy} />
      </Card>
    </Screen>
  );
}
