import React, { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { addDays, dateKey, fmtDate, fmtTime, sameDay, speciesIcon } from '../../lib/format';
import { ownerName } from '../../components/PatientPicker';
import { Badge, Button, Card, colors, Empty, Muted, Screen, Section, Stat } from '../../components/ui';

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SELECT = 'id, starts_at, status, reason, notes, pet:pets(id, name, species, breed, owner_name, owner:profiles(full_name, phone))';

export default function Schedule() {
  const { clinic } = useAuth();
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(new Date(), i - 3)), []);
  const [day, setDay] = useState(addDays(new Date(), 0));
  const [list, setList] = useState([]);
  const [requests, setRequests] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!clinic) return;
    const [d, r] = await Promise.all([
      supabase.from('appointments').select(SELECT).eq('clinic_id', clinic.id)
        .gte('starts_at', day.toISOString()).lt('starts_at', addDays(day, 1).toISOString())
        .order('starts_at'),
      supabase.from('appointments').select(SELECT).eq('clinic_id', clinic.id).eq('status', 'requested')
        .gte('starts_at', new Date().toISOString()).order('starts_at').limit(20),
    ]);
    setList(d.data || []);
    setRequests(r.data || []);
  }, [clinic?.id, day]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function setStatus(id, status) {
    const { error } = await supabase.from('appointments').update({ status }).eq('id', id);
    if (error) return Alert.alert('Not updated', error.message);
    load();
  }

  const active = list.filter((a) => a.status !== 'cancelled');
  const waiting = list.filter((a) => a.status === 'checked_in').length;
  const done = list.filter((a) => a.status === 'completed').length;

  return (
    <Screen refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }}>
      {requests.length > 0 ? (
        <Section title={`New requests (${requests.length})`} style={{ marginTop: 0 }}>
          {requests.map((a) => (
            <Card key={a.id} tone="warn">
              <Text style={styles.reqTitle}>{speciesIcon(a.pet?.species)} {a.pet?.name} · {a.reason}</Text>
              <Muted>{fmtDate(a.starts_at)} at {fmtTime(a.starts_at)} · {ownerName(a.pet)}</Muted>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <Button small title="Confirm" icon="checkmark" onPress={() => setStatus(a.id, 'confirmed')} style={{ flex: 1 }} />
                <Button small variant="danger" title="Decline" onPress={() => setStatus(a.id, 'cancelled')} style={{ flex: 1 }} />
              </View>
            </Card>
          ))}
        </Section>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginTop: requests.length ? 18 : 0, marginBottom: 14 }}>
        {days.map((d) => {
          const on = sameDay(d, day);
          const today = sameDay(d, new Date());
          return (
            <Pressable key={dateKey(d)} onPress={() => setDay(d)} style={[styles.day, on && styles.dayOn]}>
              <Text style={[styles.dayName, on && { color: '#fff' }]}>{today ? 'Today' : DAY[d.getDay()]}</Text>
              <Text style={[styles.dayNum, on && { color: '#fff' }]}>{d.getDate()}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Stat label="Booked" value={String(active.length)} icon="calendar-outline" />
        <Stat label="Waiting" value={String(waiting)} tone="accent" icon="time-outline" />
        <Stat label="Done" value={String(done)} tone="ok" icon="checkmark-done-outline" />
      </View>

      <Section title={sameDay(day, new Date()) ? 'Today' : fmtDate(day)}>
        {list.length === 0 ? <Card><Empty icon="calendar-clear-outline" text="No appointments on this day" /></Card> : null}
        {list.map((a) => (
          <Card key={a.id} onPress={() => router.push(`/appointment/${a.id}`)} style={a.status === 'cancelled' ? { opacity: 0.5 } : null}>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={styles.time}>
                <Text style={styles.timeText}>{fmtTime(a.starts_at).replace(' ', '\n')}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={styles.reqTitle}>{speciesIcon(a.pet?.species)} {a.pet?.name}</Text>
                  <Badge status={a.status} />
                </View>
                <Muted>{a.reason} · {ownerName(a.pet)}</Muted>
              </View>
            </View>
          </Card>
        ))}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  reqTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  day: { width: 56, paddingVertical: 10, borderRadius: 14, alignItems: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  dayOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayName: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  dayNum: { fontSize: 18, color: colors.text, fontWeight: '800', marginTop: 2 },
  time: { width: 58, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', paddingVertical: 6 },
  timeText: { fontSize: 13, fontWeight: '800', color: colors.primaryDark, textAlign: 'center' },
});
