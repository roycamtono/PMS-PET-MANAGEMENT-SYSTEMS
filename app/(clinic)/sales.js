import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { addDays, dateKey, fmtDate, fmtTime, money, startOfMonth } from '../../lib/format';
import { ownerName } from '../../components/PatientPicker';
import { Badge, Button, Card, colors, Empty, ListItem, Screen, Section, Segmented, Stat } from '../../components/ui';

const DAY = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export default function Sales() {
  const { clinic } = useAuth();
  const [sales, setSales] = useState([]);
  const [filter, setFilter] = useState('all');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!clinic) return;
    const from = new Date(Math.min(startOfMonth().getTime(), addDays(new Date(), -6).getTime()));
    const { data } = await supabase
      .from('sales')
      .select('id, number, status, total, payment_method, paid_at, created_at, customer_name, pet:pets(name, owner_name, owner:profiles(full_name))')
      .eq('clinic_id', clinic.id)
      .gte('created_at', from.toISOString())
      .order('created_at', { ascending: false });
    setSales(data || []);
  }, [clinic?.id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const paid = sales.filter((s) => s.status === 'paid');
  const todayKey = dateKey();
  const monthStart = startOfMonth();
  const today = paid.filter((s) => dateKey(s.paid_at || s.created_at) === todayKey).reduce((t, s) => t + Number(s.total), 0);
  const month = paid.filter((s) => new Date(s.paid_at || s.created_at) >= monthStart).reduce((t, s) => t + Number(s.total), 0);
  const unpaid = sales.filter((s) => s.status === 'unpaid').reduce((t, s) => t + Number(s.total), 0);

  // Last 7 days bar chart
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(new Date(), i - 6);
    const total = paid.filter((s) => dateKey(s.paid_at || s.created_at) === dateKey(d)).reduce((t, s) => t + Number(s.total), 0);
    return { d, total };
  });
  const max = Math.max(1, ...week.map((w) => w.total));

  const shown = sales.filter((s) => filter === 'all' || s.status === filter);

  return (
    <Screen refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Stat label="Today" value={money(today)} icon="today-outline" />
        <Stat label="This month" value={money(month)} tone="ok" icon="trending-up-outline" />
      </View>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
        <Stat label="Waiting payment" value={money(unpaid)} tone="warn" icon="hourglass-outline" />
        <Stat label="Sales this month" value={String(paid.filter((s) => new Date(s.paid_at || s.created_at) >= monthStart).length)} tone="info" icon="receipt-outline" />
      </View>

      <Card style={{ marginTop: 12 }}>
        <Text style={styles.chartTitle}>Last 7 days</Text>
        <View style={styles.chart}>
          {week.map((w) => (
            <View key={dateKey(w.d)} style={styles.barCol}>
              <Text style={styles.barValue}>{w.total ? Math.round(w.total) : ''}</Text>
              <View style={[styles.bar, { height: Math.max(4, (w.total / max) * 96), backgroundColor: dateKey(w.d) === todayKey ? colors.accent : colors.primary }]} />
              <Text style={styles.barDay}>{DAY[w.d.getDay()]}</Text>
            </View>
          ))}
        </View>
      </Card>

      <Button title="New sale" icon="add" onPress={() => router.push('/sale-new')} />

      <Section title="Sales">
        <Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'unpaid', label: 'Unpaid' }, { value: 'paid', label: 'Paid' }]} />
        <Card style={{ paddingVertical: 4 }}>
          {shown.length === 0 ? <Empty icon="receipt-outline" text="No sales here yet" /> : null}
          {shown.map((s, i) => (
            <ListItem
              key={s.id}
              icon={s.status === 'paid' ? 'checkmark-circle-outline' : 'receipt-outline'}
              tone={s.status === 'paid' ? 'ok' : s.status === 'void' ? 'muted' : 'warn'}
              title={`${money(s.total)}  ·  ${s.pet ? `${s.pet.name} (${ownerName(s.pet)})` : s.customer_name || 'Counter sale'}`}
              subtitle={`${s.number} · ${fmtDate(s.created_at)} ${fmtTime(s.created_at)}${s.payment_method ? ` · ${s.payment_method}` : ''}`}
              right={<Badge status={s.status} />}
              onPress={() => router.push(`/sale/${s.id}`)}
              last={i === shown.length - 1}
            />
          ))}
        </Card>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chartTitle: { fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: 10 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 130 },
  barCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: 22, borderRadius: 7 },
  barValue: { fontSize: 10, color: colors.muted, marginBottom: 4 },
  barDay: { fontSize: 12, color: colors.muted, marginTop: 6, fontWeight: '600' },
});
