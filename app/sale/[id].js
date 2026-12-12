import React, { useCallback, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { usePay } from '../../lib/payments';
import { fmtDateTime, money } from '../../lib/format';
import { ownerName } from '../../components/PatientPicker';
import { Badge, Button, Card, Chip, ChipRow, colors, Empty, H1, Input, Label, ListItem, Loading, Muted, Row, Screen, Section, Segmented } from '../../components/ui';

const METHODS = ['Cash', 'Card', 'DuitNow QR', 'E-wallet', 'Bank transfer'];

// One sale / bill. Staff add items and take payment; pet owners pay in the app.
export default function SaleDetail() {
  const { id } = useLocalSearchParams();
  const { session, profile, clinic } = useAuth();
  const isStaff = profile?.role === 'staff';
  const pay = usePay();
  const [sale, setSale] = useState(null);
  const [items, setItems] = useState([]);
  const [services, setServices] = useState([]);
  const [products, setProducts] = useState([]);
  const [kind, setKind] = useState('service');
  const [qty, setQty] = useState('1');
  const [custom, setCustom] = useState({ description: '', price: '' });
  const [method, setMethod] = useState('Cash');
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    const [s, i] = await Promise.all([
      supabase.from('sales').select('*, clinic:clinics(name, address, phone), pet:pets(name, owner_name, owner:profiles(full_name))').eq('id', id).maybeSingle(),
      supabase.from('sale_items').select('*').eq('sale_id', id).order('created_at'),
    ]);
    setSale(s.data);
    setItems(i.data || []);
    if (isStaff && clinic) {
      const [sv, pr] = await Promise.all([
        supabase.from('services').select('id, name, price').eq('clinic_id', clinic.id).eq('active', true).order('name'),
        supabase.from('products').select('id, name, sell_price, quantity, unit').eq('clinic_id', clinic.id).eq('active', true).order('name'),
      ]);
      setServices(sv.data || []);
      setProducts(pr.data || []);
    }
  }, [id, isStaff, clinic?.id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!sale) return <Loading />;
  const editable = isStaff && sale.status === 'unpaid';

  async function addItem(row) {
    const n = Number(qty) || 1;
    const { error } = await supabase.from('sale_items').insert({ sale_id: sale.id, qty: n, ...row });
    if (error) return Alert.alert('Not added', error.message);
    setQty('1');
    load();
  }

  async function removeItem(itemId) {
    const { error } = await supabase.from('sale_items').delete().eq('id', itemId);
    if (error) return Alert.alert('Not removed', error.message);
    load();
  }

  async function markPaid() {
    if (!items.length) return Alert.alert('Empty sale', 'Add at least one item.');
    setBusy('paid');
    const { error } = await supabase.from('sales').update({ status: 'paid', payment_method: method, paid_at: new Date().toISOString() }).eq('id', sale.id);
    setBusy('');
    if (error) return Alert.alert('Not saved', error.message);
    load();
  }

  function voidSale() {
    Alert.alert('Void this sale?', 'Products go back into stock.', [
      { text: 'Keep', style: 'cancel' },
      { text: 'Void', style: 'destructive', onPress: async () => { await supabase.from('sales').update({ status: 'void' }).eq('id', sale.id); load(); } },
    ]);
  }

  async function payNow() {
    try {
      setBusy('pay');
      const ok = await pay({ kind: 'sale', sale_id: sale.id }, { name: profile.full_name, email: session.user.email });
      if (ok) {
        Alert.alert('Payment received', 'Thank you! Your receipt is in My bills.');
        setTimeout(load, 2500);
      }
    } catch (e) {
      Alert.alert('Payment', e.message);
    } finally {
      setBusy('');
    }
  }

  const who = sale.pet ? `${sale.pet.name} · ${ownerName(sale.pet)}` : sale.customer_name || 'Counter sale';

  return (
    <Screen>
      <Stack.Screen options={{ title: sale.number }} />
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Muted>{sale.clinic?.name}</Muted>
          <Badge status={sale.status} />
        </View>
        <H1 style={{ marginTop: 6 }}>{money(sale.total)}</H1>
        <Muted>{who}</Muted>
        <Muted>{fmtDateTime(sale.created_at)}</Muted>
        {sale.status === 'paid' ? <Row label="Paid" value={`${fmtDateTime(sale.paid_at)} · ${sale.payment_method || ''}`} /> : null}
      </Card>

      <Section title="Items" style={{ marginTop: 6 }}>
        <Card style={{ paddingVertical: 4 }}>
          {items.length === 0 ? <Empty icon="list-outline" text={editable ? 'Add services or products below' : 'No items'} /> : null}
          {items.map((it, i) => (
            <ListItem
              key={it.id}
              icon={it.product_id ? 'cube-outline' : 'medkit-outline'}
              title={it.description}
              subtitle={`${Number(it.qty)} × ${money(it.unit_price)}`}
              right={(
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Muted style={{ fontWeight: '700', color: colors.text }}>{money(Number(it.qty) * Number(it.unit_price))}</Muted>
                  {editable ? (
                    <Pressable onPress={() => removeItem(it.id)} hitSlop={10}>
                      <Ionicons name="close-circle" size={22} color={colors.danger} />
                    </Pressable>
                  ) : null}
                </View>
              )}
              last={i === items.length - 1}
            />
          ))}
        </Card>
      </Section>

      {editable ? (
        <Section title="Add item">
          <Card>
            <Segmented value={kind} onChange={setKind} options={[{ value: 'service', label: 'Service' }, { value: 'product', label: 'Product' }, { value: 'custom', label: 'Other' }]} />
            <Input label="Quantity" value={qty} onChangeText={setQty} keyboardType="decimal-pad" />
            {kind === 'service' ? (
              <ChipRow>
                {services.map((s) => <Chip key={s.id} label={`${s.name} ${money(s.price)}`} onPress={() => addItem({ description: s.name, unit_price: s.price })} />)}
              </ChipRow>
            ) : null}
            {kind === 'product' ? (
              <ChipRow>
                {products.map((p) => (
                  <Chip
                    key={p.id}
                    label={`${p.name} ${money(p.sell_price)} (${Number(p.quantity)} left)`}
                    disabled={Number(p.quantity) <= 0}
                    onPress={() => addItem({ description: p.name, unit_price: p.sell_price, product_id: p.id })}
                  />
                ))}
              </ChipRow>
            ) : null}
            {kind === 'custom' ? (
              <>
                <Input label="Description" value={custom.description} onChangeText={(t) => setCustom((c) => ({ ...c, description: t }))} />
                <Input label="Price (RM)" value={custom.price} onChangeText={(t) => setCustom((c) => ({ ...c, price: t }))} keyboardType="decimal-pad" />
                <Button small variant="secondary" title="Add" onPress={() => {
                  if (!custom.description.trim()) return;
                  addItem({ description: custom.description.trim(), unit_price: Number(custom.price) || 0 });
                  setCustom({ description: '', price: '' });
                }} />
              </>
            ) : null}
          </Card>
        </Section>
      ) : null}

      {editable ? (
        <Section title="Take payment">
          <Card>
            <Label>Paid by</Label>
            <ChipRow>{METHODS.map((m) => <Chip key={m} label={m} active={method === m} onPress={() => setMethod(m)} />)}</ChipRow>
            <Button title={`Mark paid · ${money(sale.total)}`} icon="checkmark-circle-outline" loading={busy === 'paid'} onPress={markPaid} />
            {sale.owner_id ? <Muted style={{ marginTop: 8 }}>The owner can also pay this bill in their app.</Muted> : null}
          </Card>
          <Button variant="danger" title="Void sale" onPress={voidSale} />
        </Section>
      ) : null}

      {!isStaff && sale.status === 'unpaid' ? (
        <Button variant="accent" icon="card-outline" title={`Pay ${money(sale.total)} now`} loading={busy === 'pay'} onPress={payNow} style={{ marginTop: 12 }} />
      ) : null}
    </Screen>
  );
}
