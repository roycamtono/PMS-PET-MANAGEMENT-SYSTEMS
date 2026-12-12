import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { fmtDate, fmtTime, hoursBetween, hoursText, initials, startOfWeek } from '../../lib/format';
import { Avatar, Badge, Card, colors, Empty, ListItem, Muted, Screen, Section } from '../../components/ui';

// Staff punch in / punch out. Times come from the server clock.
export default function Punch() {
  const { profile, clinic, isAdmin } = useAuth();
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  const load = useCallback(async () => {
    if (!clinic) return;
    const { data } = await supabase
      .from('attendance')
      .select('id, staff_id, clock_in, clock_out, staff:profiles(full_name, staff_role)')
      .eq('clinic_id', clinic.id)
      .gte('clock_in', startOfWeek().toISOString())
      .order('clock_in', { ascending: false });
    setRows(data || []);
  }, [clinic?.id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const mine = rows.filter((r) => r.staff_id === profile?.id);
  const open = mine.find((r) => !r.clock_out);
  const onDuty = rows.filter((r) => !r.clock_out);
  const myWeek = mine.reduce((t, r) => t + hoursBetween(r.clock_in, r.clock_out || now), 0);

  // Team hours this week (admin view)
  const team = {};
  rows.forEach((r) => {
    const k = r.staff_id;
    team[k] = team[k] || { name: r.staff?.full_name || 'Staff', role: r.staff?.staff_role, hours: 0, days: new Set() };
    team[k].hours += hoursBetween(r.clock_in, r.clock_out || now);
    team[k].days.add(new Date(r.clock_in).toDateString());
  });

  async function punch() {
    setBusy(true);
    const { data, error } = await supabase.rpc('punch');
    setBusy(false);
    if (error) return Alert.alert('Punch failed', error.message);
    Alert.alert(data === 'in' ? 'Punched in' : 'Punched out', `Recorded at ${fmtTime(new Date())}`);
    load();
  }

  return (
    <Screen>
      <Card style={{ alignItems: 'center', paddingVertical: 24 }}>
        <Muted>{fmtDate(now)}</Muted>
        <Text style={styles.clock}>{fmtTime(now)}</Text>
        <Pressable
          onPress={busy ? undefined : punch}
          style={({ pressed }) => [styles.big, { backgroundColor: open ? colors.accent : colors.primary, opacity: pressed || busy ? 0.8 : 1 }]}
        >
          <Ionicons name="finger-print" size={46} color="#fff" />
          <Text style={styles.bigText}>{open ? 'Punch out' : 'Punch in'}</Text>
        </Pressable>
        <Text style={styles.state}>
          {open ? `On duty since ${fmtTime(open.clock_in)} · ${hoursText(hoursBetween(open.clock_in, now))}` : 'You are off duty'}
        </Text>
        <Muted>This week: {hoursText(myWeek)}</Muted>
      </Card>

      <Section title={`On duty now (${onDuty.length})`}>
        <Card style={{ paddingVertical: 4 }}>
          {onDuty.length === 0 ? <Empty icon="people-outline" text="Nobody is punched in" /> : null}
          {onDuty.map((r, i) => (
            <ListItem
              key={r.id}
              icon="person"
              title={r.staff?.full_name || 'Staff'}
              subtitle={`${r.staff?.staff_role || ''} · since ${fmtTime(r.clock_in)}`}
              right={<Badge label="In" tone="ok" />}
              last={i === onDuty.length - 1}
            />
          ))}
        </Card>
      </Section>

      {isAdmin ? (
        <Section title="Team hours this week">
          <Card style={{ paddingVertical: 4 }}>
            {Object.keys(team).length === 0 ? <Empty icon="time-outline" text="No punches yet this week" /> : null}
            {Object.entries(team).map(([id, t], i, all) => (
              <ListItem
                key={id}
                icon="time-outline"
                tone="info"
                title={t.name}
                subtitle={`${t.days.size} day${t.days.size === 1 ? '' : 's'} · ${t.role || ''}`}
                right={hoursText(t.hours)}
                last={i === all.length - 1}
              />
            ))}
          </Card>
        </Section>
      ) : null}

      <Section title="My punches this week">
        <Card style={{ paddingVertical: 4 }}>
          {mine.length === 0 ? <Empty icon="finger-print-outline" text="No punches yet" /> : null}
          {mine.map((r, i) => (
            <ListItem
              key={r.id}
              icon={r.clock_out ? 'checkmark-circle-outline' : 'radio-button-on'}
              tone={r.clock_out ? 'muted' : 'ok'}
              title={fmtDate(r.clock_in)}
              subtitle={`${fmtTime(r.clock_in)} – ${r.clock_out ? fmtTime(r.clock_out) : 'now'}`}
              right={hoursText(hoursBetween(r.clock_in, r.clock_out || now))}
              last={i === mine.length - 1}
            />
          ))}
        </Card>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  clock: { fontSize: 40, fontWeight: '800', color: colors.text, marginVertical: 6, letterSpacing: -1 },
  big: { width: 168, height: 168, borderRadius: 84, alignItems: 'center', justifyContent: 'center', marginVertical: 16, gap: 6 },
  bigText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  state: { fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: 4 },
});
