import React, { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { Button, Card, Chip, ChipRow, Input, Label, Screen } from '../components/ui';

const CATS = ['Medicine', 'Vaccine', 'Food', 'Supplies', 'Retail'];

export default function ProductForm() {
  const { id } = useLocalSearchParams();
  const { clinic } = useAuth();
  const [f, setF] = useState({ name: '', category: 'Medicine', unit: 'pcs', start: '', low_stock_at: '5', cost_price: '', sell_price: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));

  useEffect(() => {
    if (!id) return;
    supabase.from('products').select('*').eq('id', id).single().then(({ data }) => {
      if (data) setF({
        name: data.name, category: data.category, unit: data.unit, start: '',
        low_stock_at: String(Number(data.low_stock_at)), cost_price: String(Number(data.cost_price)), sell_price: String(Number(data.sell_price)),
      });
    });
  }, [id]);

  async function save() {
    if (!f.name.trim()) return Alert.alert('Stock item', 'Enter a name.');
    const row = {
      name: f.name.trim(), category: f.category, unit: f.unit.trim() || 'pcs',
      low_stock_at: Number(f.low_stock_at) || 0, cost_price: Number(f.cost_price) || 0, sell_price: Number(f.sell_price) || 0,
    };
    setBusy(true);
    if (id) {
      const { error } = await supabase.from('products').update(row).eq('id', id);
      setBusy(false);
      if (error) return Alert.alert('Not saved', error.message);
      return router.back();
    }
    const { data, error } = await supabase.from('products').insert({ ...row, clinic_id: clinic.id, quantity: 0 }).select('id').single();
    if (!error && Number(f.start) > 0) {
      await supabase.from('stock_moves').insert({ clinic_id: clinic.id, product_id: data.id, change: Number(f.start), reason: 'restock', note: 'Opening stock' });
    }
    setBusy(false);
    if (error) return Alert.alert('Not saved', error.message);
    router.replace(`/product/${data.id}`);
  }

  async function archive() {
    await supabase.from('products').update({ active: false }).eq('id', id);
    router.dismissAll();
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: id ? 'Edit stock item' : 'New stock item' }} />
      <Card>
        <Input label="Name" value={f.name} onChangeText={set('name')} placeholder="e.g. Frontline Plus (dog M)" />
        <Label>Category</Label>
        <ChipRow>{CATS.map((c) => <Chip key={c} label={c} active={f.category === c} onPress={() => set('category')(c)} />)}</ChipRow>
        <Input label="Unit" value={f.unit} onChangeText={set('unit')} placeholder="pcs, box, vial, bag, ml" />
        {!id ? <Input label="How many do you have now?" value={f.start} onChangeText={set('start')} keyboardType="decimal-pad" /> : null}
        <Input label="Warn me when stock is at or below" value={f.low_stock_at} onChangeText={set('low_stock_at')} keyboardType="decimal-pad" />
        <Input label="Cost price (RM)" value={f.cost_price} onChangeText={set('cost_price')} keyboardType="decimal-pad" />
        <Input label="Selling price (RM)" value={f.sell_price} onChangeText={set('sell_price')} keyboardType="decimal-pad" />
        <Button title="Save" onPress={save} loading={busy} />
      </Card>
      {id ? <Button variant="danger" title="Remove from stock list" onPress={archive} /> : null}
    </Screen>
  );
}
