import React, { useCallback, useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { initials } from '../../lib/format';
import { Avatar, Badge, Button, Card, colors, H2, ListItem, Muted, Screen, Section } from '../../components/ui';
import { deleteAccount } from '../../lib/account';

// "Clinic" tab: patients, members, price list, team, settings
export default function Manage() {
  const { profile, clinic, isAdmin, signOut } = useAuth();
  const [code, setCode] = useState('');
  const [team, setTeam] = useState([]);

  const load = useCallback(async () => {
    if (!clinic) return;
    const [c, t] = await Promise.all([
      supabase.from('clinic_join_codes').select('code').eq('clinic_id', clinic.id).maybeSingle(),
      supabase.from('profiles').select('id, full_name, staff_role, phone').eq('clinic_id', clinic.id).eq('role', 'staff').order('full_name'),
    ]);
    setCode(c.data?.code || '');
    setTeam(t.data || []);
  }, [clinic?.id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <Screen>
      <Card tone="primary">
        <H2 style={{ color: colors.primaryDark }}>{clinic?.name}</H2>
        <Muted>{[clinic?.address, clinic?.phone].filter(Boolean).join(' · ') || 'Add your address in Settings'}</Muted>
        <Muted style={{ marginTop: 2 }}>Signed in as {profile?.full_name} ({profile?.staff_role})</Muted>
      </Card>

      <Card style={{ paddingVertical: 4 }}>
        <ListItem icon="paw-outline" title="Patients" subtitle="Pets and their health records" onPress={() => router.push('/patients')} />
        <ListItem icon="ribbon-outline" tone="accent" title="Members" subtitle="Pet owner memberships" onPress={() => router.push('/members')} />
        <ListItem icon="pricetags-outline" tone="info" title="Price list" subtitle="Services and prices" onPress={() => router.push('/services')} />
        <ListItem icon="settings-outline" tone="muted" title="Clinic settings" subtitle="Hours, membership price, trial" onPress={() => router.push('/clinic-settings')} last />
      </Card>

      <Section title={`Team (${team.length})`}>
        <Card>
          <View style={styles.codeBox}>
            <View style={{ flex: 1 }}>
              <Muted>Staff join code</Muted>
              <Text style={styles.code}>{code || '······'}</Text>
            </View>
            <Button
              small
              variant="secondary"
              icon="share-outline"
              title="Share"
              onPress={() => Share.share({ message: `Join ${clinic?.name} on WVAC. Sign up as "Clinic", choose "Join with code" and enter ${code}.` })}
            />
          </View>
          {team.map((m, i) => (
            <View key={m.id} style={[styles.member, i < team.length - 1 && styles.divider]}>
              <Avatar text={initials(m.full_name)} size={38} tone={m.staff_role === 'admin' ? 'accent' : 'primary'} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{m.full_name}</Text>
                <Muted>{m.phone || ''}</Muted>
              </View>
              <Badge label={m.staff_role} tone={m.staff_role === 'admin' ? 'accent' : 'info'} />
            </View>
          ))}
        </Card>
        {!isAdmin ? <Muted>Only the clinic owner can change settings.</Muted> : null}
      </Section>

      <Button variant="danger" icon="log-out-outline" title="Sign out" onPress={signOut} style={{ marginTop: 16 }} />
      {!isAdmin ? <Button variant="ghost" title="Delete my account" onPress={() => deleteAccount(signOut)} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  codeBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bg, borderRadius: 14, padding: 12, marginBottom: 8 },
  code: { fontSize: 26, fontWeight: '800', letterSpacing: 4, color: colors.text },
  member: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.line },
  name: { fontSize: 15, fontWeight: '700', color: colors.text },
});
