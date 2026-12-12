import React, { useCallback, useState } from 'react';
import { Alert, View } from 'react-native';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { fmtDateTime, money } from '../../lib/format';
import { Badge, Button, Card, Empty, H1, Input, ListItem, Loading, Muted, Row, Screen, Section, Segmented } from '../../components/ui';

const REASON = { restock: 'Restocked', used: 'Used in clinic', adjust: 'Count adjusted', sale: 'Sold', sale_undo: 'Returned to stock' };

export default function ProductDetail() {
  const { id } = useLocalSearchParams();
  const { clinic } = useAuth();
  const [p, setP] = useState(null);
  const [moves, setMoves] = useState([]);
  const [mode, setMode] = useState('restock');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [a, b] = await Promise.all([
      supabase.from('products').select('*').eq('id', id).maybeSingle(),
      supabase.from('stock_moves').select('id, change, reason, note, created_at, by:profiles(full_name)').eq('product_id', id).order('created_at', { ascending: false }).limit(50),
    ]);
    setP(a.data);
    setMoves(b.data || []);
  }, [id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!p) return <Loading />;
  const qty = Number(p.quantity);
  const low = qty <= Number(p.low_stock_at);

  async function save() {
    const n = Number(amount);
    if (Number.isNaN(n) || amount === '') return Alert.alert('Stock', 'Enter a number.');
    let change = n;
    if (mode === 'used') change = -Math.abs(n);
    if (mode === 'restock') change = Math.abs(n);
    if (mode === 'adjust') change = n - qty; // n = what you counted on the shelf
    if (change === 0) return;
    setBusy(true);
    const { error } = await supabase.from('stock_moves').insert({ clinic_id: clinic.id, product_id: p.id, change, reason: mode, note: note.trim() || null });
    setBusy(false);
    if (error) return Alert.alert('Not saved', error.message);
    setAmount('');
    setNote('');
    load();
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: p.name, headerRight: () => <Button small variant="ghost" title="Edit" onPress={() => router.push(`/product-form?id=${p.id}`)} /> }} />
      <Card tone={low ? 'danger' : undefined}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Muted>{p.category}</Muted>
          <Badge tone={low ? 'danger' : 'ok'} label={low ? 'Low stock' : 'In stock'} />
        </View>
        <H1 style={{ fontSize: 40, marginTop: 4 }}>{qty} <Muted style={{ fontSize: 18 }}>{p.unit} left</Muted></H1>
        <Row label="Alert when at or below" value={`${Number(p.low_stock_at)} ${p.unit}`} />
        <Row label="Cost / sell price" value={`${money(p.cost_price)} / ${money(p.sell_price)}`} />
        <Row label="Stock value (cost)" value={money(qty * Number(p.cost_price))} />
      </Card>

      <Section title="Update stock">
        <Card>
          <Segmented value={mode} onChange={setMode} options={[{ value: 'restock', label: '+ Restock' }, { value: 'used', label: '− Used' }, { value: 'adjust', label: 'Count' }]} />
          <Input
            label={mode === 'adjust' ? `How many ${p.unit} are on the shelf?` : `How many ${p.unit}?`}
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
          />
          <Input label="Note (optional)" value={note} onChangeText={setNote} placeholder={mode === 'restock' ? 'Supplier / invoice no.' : 'Reason'} />
          <Button title="Save" onPress={save} loading={busy} />
        </Card>
      </Section>

      <Section title="History">
        <Card style={{ paddingVertical: 4 }}>
          {moves.length === 0 ? <Empty icon="time-outline" text="No changes yet" /> : null}
          {moves.map((m, i) => (
            <ListItem
              key={m.id}
              icon={Number(m.change) > 0 ? 'arrow-up-circle-outline' : 'arrow-down-circle-outline'}
              tone={Number(m.change) > 0 ? 'ok' : 'warn'}
              title={`${Number(m.change) > 0 ? '+' : ''}${Number(m.change)} ${p.unit} · ${REASON[m.reason] || m.reason}`}
              subtitle={[fmtDateTime(m.created_at), m.by?.full_name, m.note].filter(Boolean).join(' · ')}
              last={i === moves.length - 1}
            />
          ))}
        </Card>
      </Section>
    </Screen>
  );
}
