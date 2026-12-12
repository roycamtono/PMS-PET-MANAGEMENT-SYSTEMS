import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { Button, Card, colors, Input, Label, Screen } from '../components/ui';

const ROLES = [
  { value: 'owner', icon: 'paw', title: 'Pet owner', text: 'Book visits and follow my pets’ health' },
  { value: 'staff', icon: 'medkit', title: 'Clinic', text: 'I own or work at a vet clinic' },
];

export default function SignUp() {
  const [role, setRole] = useState('owner');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!name.trim() || !email.trim() || password.length < 8) {
      return Alert.alert('Create account', 'Fill in your name and email, and use a password of at least 8 characters.');
    }
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: name.trim(), phone: phone.trim(), role } },
    });
    setBusy(false);
    if (error) return Alert.alert('Could not create account', error.message);
    if (!data.session) {
      Alert.alert('Check your email', 'Tap the link we sent you, then sign in.');
      return router.replace('/sign-in');
    }
    router.replace('/');
  }

  return (
    <Screen>
      <Label>I am a…</Label>
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
        {ROLES.map((r) => {
          const on = role === r.value;
          return (
            <Pressable key={r.value} onPress={() => setRole(r.value)} style={[styles.role, on && styles.roleOn]}>
              <Ionicons name={r.icon} size={26} color={on ? '#fff' : colors.primary} />
              <Text style={[styles.roleTitle, on && { color: '#fff' }]}>{r.title}</Text>
              <Text style={[styles.roleText, on && { color: '#E6F4EF' }]}>{r.text}</Text>
            </Pressable>
          );
        })}
      </View>
      <Card>
        <Input label="Full name" value={name} onChangeText={setName} placeholder="e.g. Mei Ling Tan" />
        <Input label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="012-345 6789" />
        <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="you@email.com" />
        <Input label="Password (8+ characters)" value={password} onChangeText={setPassword} secureTextEntry />
        <Button title="Create account" onPress={submit} loading={busy} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  role: {
    flex: 1, padding: 14, borderRadius: 18, backgroundColor: colors.card,
    borderWidth: 1, borderColor: colors.line, gap: 6,
  },
  roleOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  roleTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  roleText: { fontSize: 13, color: colors.muted, lineHeight: 18 },
});
