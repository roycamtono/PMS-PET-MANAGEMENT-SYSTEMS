import React, { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { fmtDateLong } from '../../lib/format';
import { Avatar, Badge, Button, Card, H2, Input, ListItem, Muted, Screen, Section } from '../../components/ui';
import { initials } from '../../lib/format';
import { deleteAccount } from '../../lib/account';

export default function Profile() {
  const { session, profile, clinic, membership, isMember, refresh, signOut } = useAuth();
  const [name, setName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setName(profile?.full_name || '');
    setPhone(profile?.phone || '');
  }, [profile?.id]);

  async function save() {
    setBusy(true);
    const { error } = await supabase.from('profiles').update({ full_name: name.trim(), phone: phone.trim() }).eq('id', profile.id);
    setBusy(false);
    if (error) return Alert.alert('Not saved', error.message);
    await refresh();
    Alert.alert('Saved', 'Your details are up to date.');
  }

  return (
    <Screen>
      <View style={{ alignItems: 'center', marginVertical: 12 }}>
        <Avatar text={initials(profile?.full_name)} size={76} />
        <H2 style={{ marginTop: 10 }}>{profile?.full_name}</H2>
        <Muted>{session?.user?.email}</Muted>
      </View>

      <Section title="Membership">
        <Card onPress={() => router.push('/membership')}>
          <ListItem
            icon="ribbon-outline"
            tone={isMember ? 'ok' : 'accent'}
            title={clinic ? clinic.name : 'Not a member yet'}
            subtitle={membership ? `${isMember ? 'Valid' : 'Ended'} ${fmtDateLong(membership.expires_at)} · ${membership.plan}` : 'Join a clinic to unlock the app'}
            right={<Badge label={isMember ? 'Active' : 'Inactive'} tone={isMember ? 'ok' : 'muted'} />}
            last
          />
        </Card>
      </Section>

      <Section title="Payments">
        <Card style={{ paddingVertical: 4 }}>
          <ListItem icon="receipt-outline" title="My bills" subtitle="Pay by card, FPX online banking or e-wallet" onPress={() => router.push('/bills')} last />
        </Card>
      </Section>

      <Section title="My details">
        <Card>
          <Input label="Full name" value={name} onChangeText={setName} />
          <Input label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <Button title="Save" onPress={save} loading={busy} />
        </Card>
      </Section>

      <Button variant="danger" icon="log-out-outline" title="Sign out" onPress={signOut} style={{ marginTop: 12 }} />
      <Button variant="ghost" title="Delete my account" onPress={() => deleteAccount(signOut)} />
    </Screen>
  );
}
