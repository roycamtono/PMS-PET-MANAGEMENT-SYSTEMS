import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, View } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../lib/supabase';
import { Button, Card, H1, Input, Logo, Muted, Screen } from '../components/ui';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!email.trim() || !password) return Alert.alert('Sign in', 'Enter your email and password.');
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) return Alert.alert('Sign in failed', error.message);
    router.replace('/');
  }

  async function forgot() {
    if (!email.trim()) return Alert.alert('Reset password', 'Type your email first, then tap "Forgot password".');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    Alert.alert('Reset password', error ? error.message : 'Check your email for a reset link.');
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen top={56}>
        <View style={{ alignItems: 'center', marginTop: 24, marginBottom: 28 }}>
          <Logo />
          <H1 style={{ marginTop: 14, fontSize: 32 }}>WVAC</H1>
          <Muted>Your pet's clinic, in your pocket</Muted>
        </View>
        <Card>
          <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="you@email.com" />
          <Input label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" placeholder="••••••••" />
          <Button title="Sign in" onPress={submit} loading={busy} />
          <Button variant="ghost" title="Forgot password" onPress={forgot} small />
        </Card>
        <Button variant="secondary" title="New here? Create an account" onPress={() => router.push('/sign-up')} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
