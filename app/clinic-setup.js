import React, { useState } from 'react';
import { Alert } from 'react-native';
import { Redirect, router } from 'expo-router';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { Button, Card, Chip, ChipRow, Input, Label, Muted, Screen, Segmented } from '../components/ui';

// First screen for clinic accounts: create the clinic, or join one with a code
export default function ClinicSetup() {
  const { session, loading, refresh, signOut } = useAuth();
  const [mode, setMode] = useState('create');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [staffRole, setStaffRole] = useState('vet');
  const [busy, setBusy] = useState(false);

  async function done() {
    await refresh();
    router.replace('/schedule');
  }

  async function create() {
    if (!name.trim()) return Alert.alert('Clinic name', 'Please enter the clinic name.');
    setBusy(true);
    const { error } = await supabase.rpc('create_clinic', { p_name: name, p_address: address, p_phone: phone });
    setBusy(false);
    if (error) return Alert.alert('Could not create clinic', error.message);
    done();
  }

  async function join() {
    if (code.trim().length < 6) return Alert.alert('Join code', 'Ask the clinic owner for the 6-character code.');
    setBusy(true);
    const { error } = await supabase.rpc('join_clinic', { p_code: code, p_staff_role: staffRole });
    setBusy(false);
    if (error) return Alert.alert('Could not join', error.message);
    done();
  }

  if (!loading && !session) return <Redirect href="/sign-in" />;

  return (
    <Screen>
      <Segmented
        value={mode}
        onChange={setMode}
        options={[{ value: 'create', label: 'Create my clinic' }, { value: 'join', label: 'Join with code' }]}
      />
      {mode === 'create' ? (
        <Card>
          <Muted style={{ marginBottom: 14 }}>You'll be the clinic admin. Staff join with a code you'll find in the Clinic tab.</Muted>
          <Input label="Clinic name" value={name} onChangeText={setName} placeholder="e.g. Happy Paws Veterinary" />
          <Input label="Address" value={address} onChangeText={setAddress} placeholder="Street, city" />
          <Input label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <Button title="Create clinic" onPress={create} loading={busy} />
        </Card>
      ) : (
        <Card>
          <Input label="Join code" value={code} onChangeText={(t) => setCode(t.toUpperCase())} autoCapitalize="characters" maxLength={6} placeholder="e.g. 7F3A9C" />
          <Label>My role</Label>
          <ChipRow>
            {['vet', 'nurse', 'reception'].map((r) => (
              <Chip key={r} label={r[0].toUpperCase() + r.slice(1)} active={staffRole === r} onPress={() => setStaffRole(r)} />
            ))}
          </ChipRow>
          <Button title="Join clinic" onPress={join} loading={busy} />
        </Card>
      )}
      <Button variant="ghost" title="Sign out" onPress={signOut} />
    </Screen>
  );
}
