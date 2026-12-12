import React, { useState } from 'react';
import { Alert } from 'react-native';
import { router, Stack } from 'expo-router';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import PatientPicker from '../components/PatientPicker';
import { Button, Card, Input, Screen, Section, Segmented } from '../components/ui';

// Start a sale for a patient, or a counter sale (e.g. pet food)
export default function SaleNew() {
  const { clinic } = useAuth();
  const [mode, setMode] = useState('patient');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  async function create(row) {
    setBusy(true);
    const { data, error } = await supabase.from('sales').insert({ clinic_id: clinic.id, ...row }).select('id').single();
    setBusy(false);
    if (error) return Alert.alert('Sale not created', error.message);
    router.replace(`/sale/${data.id}`);
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: 'New sale' }} />
      <Segmented value={mode} onChange={setMode} options={[{ value: 'patient', label: 'For a patient' }, { value: 'counter', label: 'Counter sale' }]} />
      {mode === 'patient' ? (
        <Section title="Choose patient" style={{ marginTop: 0 }}>
          <PatientPicker onPick={(p) => create({ pet_id: p.id })} />
        </Section>
      ) : (
        <Card>
          <Input label="Customer name (optional)" value={name} onChangeText={setName} placeholder="e.g. Walk-in customer" />
          <Button title="Start sale" loading={busy} onPress={() => create({ customer_name: name.trim() || 'Counter sale' })} />
        </Card>
      )}
    </Screen>
  );
}
