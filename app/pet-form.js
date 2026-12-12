import React, { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { Button, Card, Chip, ChipRow, Input, Label, Screen, Section } from '../components/ui';

const SPECIES = ['Dog', 'Cat', 'Rabbit', 'Bird', 'Hamster', 'Other'];

// Add or edit a pet. Staff use ?walkin=1 to register a client without the app.
export default function PetForm() {
  const { id, walkin } = useLocalSearchParams();
  const { profile } = useAuth();
  const isStaff = profile?.role === 'staff';
  const [f, setF] = useState({ name: '', species: 'Dog', breed: '', sex: '', birth_date: '', weight_kg: '', notes: '', owner_name: '', owner_phone: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));

  useEffect(() => {
    if (!id) return;
    supabase.from('pets').select('*').eq('id', id).single().then(({ data }) => {
      if (data) setF({
        name: data.name || '', species: data.species || 'Dog', breed: data.breed || '', sex: data.sex || '',
        birth_date: data.birth_date || '', weight_kg: data.weight_kg ? String(data.weight_kg) : '', notes: data.notes || '',
        owner_name: data.owner_name || '', owner_phone: data.owner_phone || '',
      });
    });
  }, [id]);

  async function save() {
    if (!f.name.trim()) return Alert.alert('Pet', 'Please enter a name.');
    if (f.birth_date && !/^\d{4}-\d{2}-\d{2}$/.test(f.birth_date)) return Alert.alert('Birthday', 'Use the format YYYY-MM-DD, e.g. 2023-04-15.');
    const row = {
      name: f.name.trim(), species: f.species, breed: f.breed.trim() || null, sex: f.sex || null,
      birth_date: f.birth_date || null, weight_kg: f.weight_kg ? Number(f.weight_kg) : null, notes: f.notes.trim() || null,
    };
    setBusy(true);
    let res;
    if (id) {
      if (isStaff) Object.assign(row, { owner_name: f.owner_name || null, owner_phone: f.owner_phone || null });
      res = await supabase.from('pets').update(row).eq('id', id);
    } else if (isStaff && walkin) {
      res = await supabase.rpc('clinic_add_patient', {
        p_name: row.name, p_species: row.species, p_breed: row.breed, p_sex: row.sex, p_birth_date: row.birth_date,
        p_weight: row.weight_kg, p_owner_name: f.owner_name.trim() || null, p_owner_phone: f.owner_phone.trim() || null,
      });
    } else {
      res = await supabase.from('pets').insert({ ...row, owner_id: profile.id }).select('id').single();
    }
    setBusy(false);
    if (res.error) return Alert.alert('Not saved', res.error.message);
    if (!id && isStaff && walkin) return router.replace(`/pet/${res.data}`);
    router.back();
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: id ? 'Edit pet' : walkin ? 'New walk-in patient' : 'Add a baby' }} />
      <Card>
        <Input label="Name" value={f.name} onChangeText={set('name')} placeholder="e.g. Mochi" />
        <Label>Species</Label>
        <ChipRow>{SPECIES.map((s) => <Chip key={s} label={s} active={f.species === s} onPress={() => set('species')(s)} />)}</ChipRow>
        <Input label="Breed" value={f.breed} onChangeText={set('breed')} placeholder="e.g. Persian, Poodle, Mixed" />
        <Label>Sex</Label>
        <ChipRow>
          {['Male', 'Female', 'Male (neutered)', 'Female (spayed)'].map((s) => <Chip key={s} label={s} active={f.sex === s} onPress={() => set('sex')(s)} />)}
        </ChipRow>
        <Input label="Birthday (YYYY-MM-DD)" value={f.birth_date} onChangeText={set('birth_date')} placeholder="2023-04-15" keyboardType="numbers-and-punctuation" />
        <Input label="Weight (kg)" value={f.weight_kg} onChangeText={set('weight_kg')} keyboardType="decimal-pad" />
        <Input label="Notes (allergies, temperament…)" value={f.notes} onChangeText={set('notes')} multiline />
      </Card>
      {isStaff && (walkin || id) ? (
        <Section title="Owner (no app)">
          <Card>
            <Input label="Owner name" value={f.owner_name} onChangeText={set('owner_name')} />
            <Input label="Owner phone" value={f.owner_phone} onChangeText={set('owner_phone')} keyboardType="phone-pad" />
          </Card>
        </Section>
      ) : null}
      <Button title="Save" onPress={save} loading={busy} />
    </Screen>
  );
}
