import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { money } from '../../lib/format';
import { Badge, Card, Chip, ChipRow, Empty, Input, ListItem, Screen, Stat } from '../../components/ui';

const CATS = ['All', 'Low stock', 'Medicine', 'Vaccine', 'Food', 'Supplies', 'Retail'];
const ICON = { Medicine: 'medkit-outline', Vaccine: 'eyedrop-outline', Food: 'nutrition-outline', Supplies: 'bandage-outline', Retail: 'pricetag-outline' };

// What's left in stock
export default function Stock() {
  const { clinic } = useAuth();
  const [items, setItems] = useState([]);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!clinic) return;
    const { data } = await supabase.from('products').select('*').eq('clinic_id', clinic.id).eq('active', true).order('name');
    setItems(data || []);
  }, [clinic?.id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const low = items.filter((p) => Number(p.quantity) <= Number(p.low_stock_at));
  const value = items.reduce((t, p) => t + Number(p.quantity) * Number(p.cost_price), 0);
  const term = q.trim().toLowerCase();
  const shown = items.filter((p) => {
    if (cat === 'Low stock' && Number(p.quantity) > Number(p.low_stock_at)) return false;
    if (!['All', 'Low stock'].includes(cat) && p.category !== cat) return false;
    return !term || p.name.toLowerCase().includes(term);
  });

  return (
    <Screen refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }}>
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
        <Stat label="Items" value={String(items.length)} icon="cube-outline" />
        <Stat label="Low stock" value={String(low.length)} tone={low.length ? 'danger' : 'ok'} icon="alert-circle-outline" />
        <Stat label="Stock value" value={money(value).replace('.00', '')} tone="info" icon="wallet-outline" />
      </View>
      <Input placeholder="Search stock" value={q} onChangeText={setQ} />
      <ChipRow scroll>
        {CATS.map((c) => <Chip key={c} label={c} active={cat === c} onPress={() => setCat(c)} />)}
      </ChipRow>
      <Card style={{ paddingVertical: 4 }}>
        {shown.length === 0 ? <Empty icon="cube-outline" text={items.length ? 'Nothing matches' : 'Tap + to add your first stock item'} /> : null}
        {shown.map((p, i) => {
          const isLow = Number(p.quantity) <= Number(p.low_stock_at);
          return (
            <ListItem
              key={p.id}
              icon={ICON[p.category] || 'cube-outline'}
              tone={isLow ? 'danger' : 'primary'}
              title={p.name}
              subtitle={`${p.category} · sells at ${money(p.sell_price)}`}
              right={<Badge tone={isLow ? 'danger' : 'ok'} label={`${Number(p.quantity)} ${p.unit}`} />}
              onPress={() => router.push(`/product/${p.id}`)}
              last={i === shown.length - 1}
            />
          );
        })}
      </Card>
    </Screen>
  );
}
