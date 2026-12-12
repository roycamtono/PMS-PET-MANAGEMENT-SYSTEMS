import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { addDays, dateKey, fmtTime, sameDay } from '../lib/format';
import { Chip, colors, Label, Muted } from './ui';

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function timeToMinutes(t) {
  const [h, m] = String(t || '09:00').split(':').map(Number);
  return h * 60 + (m || 0);
}

// Pick a day (next 14 days) and a free time slot at the clinic
export default function SlotPicker({ clinic, value, onChange }) {
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(new Date(), i)), []);
  const [day, setDay] = useState(days[0]);
  const [busy, setBusy] = useState([]);

  useEffect(() => {
    if (!clinic) return;
    let alive = true;
    supabase
      .rpc('clinic_busy_slots', { p_clinic: clinic.id, p_from: day.toISOString(), p_to: addDays(day, 1).toISOString() })
      .then(({ data }) => { if (alive) setBusy((data || []).map((t) => new Date(t).getTime())); });
    return () => { alive = false; };
  }, [clinic, day]);

  const slots = useMemo(() => {
    if (!clinic) return [];
    const open = timeToMinutes(clinic.open_time);
    const close = timeToMinutes(clinic.close_time);
    const step = clinic.slot_minutes || 30;
    const out = [];
    for (let m = open; m + step <= close; m += step) {
      const t = new Date(day);
      t.setHours(Math.floor(m / 60), m % 60, 0, 0);
      out.push(t);
    }
    return out;
  }, [clinic, day]);

  const now = Date.now();
  const free = slots.filter((s) => s.getTime() > now + 30 * 60000 && !busy.includes(s.getTime()));

  return (
    <View>
      <Label>Day</Label>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginBottom: 14 }}>
        {days.map((d) => {
          const on = sameDay(d, day);
          return (
            <Pressable key={dateKey(d)} onPress={() => { setDay(d); onChange(null); }} style={[styles.day, on && styles.dayOn]}>
              <Text style={[styles.dayName, on && { color: '#fff' }]}>{DAY[d.getDay()]}</Text>
              <Text style={[styles.dayNum, on && { color: '#fff' }]}>{d.getDate()}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <Label>Time</Label>
      {free.length === 0 ? <Muted style={{ marginBottom: 14 }}>No free times left on this day. Try another day.</Muted> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        {slots.map((s) => {
          const taken = !free.includes(s);
          return (
            <Chip
              key={s.getTime()}
              label={fmtTime(s)}
              disabled={taken}
              active={value && value.getTime() === s.getTime()}
              onPress={() => onChange(s)}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  day: {
    width: 54, paddingVertical: 10, borderRadius: 14, alignItems: 'center',
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line,
  },
  dayOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayName: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  dayNum: { fontSize: 18, color: colors.text, fontWeight: '800', marginTop: 2 },
});
