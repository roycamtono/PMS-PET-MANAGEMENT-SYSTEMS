import React, { useCallback, useState } from 'react';
import { Alert, Switch, View } from 'react-native';
import { Stack, useFocusEffect } from 'expo-router';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { money } from '../lib/format';
import { Button, Card, colors, Input, ListItem, Screen, Section } from '../components/ui';

// Price list used for bookings and sales
export default function Services() {
  const { clinic } = useAuth();
  const [rows, setRows] = useState([]);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');

  const load = useCallback(async () => {
    const { data } = await supabase.from('services').select('*').eq('clinic_id', clinic.id).order('name');
    setRows(data || []);
  }, [clinic?.id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function add() {
    if (!name.trim()) return;
    const { error } = await supabase.from('services').insert({ clinic_id: clinic.id, name: name.trim(), price: Number(price) || 0 });
    if (error) return Alert.alert('Not added', error.message);
    setName('');
    setPrice('');
    load();
  }

  async function toggle(s) {
    await supabase.from('services').update({ active: !s.active }).eq('id', s.id);
    load();
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Price list' }} />
      <Card style={{ paddingVertical: 4 }}>
        {rows.map((s, i) => (
          <ListItem
            key={s.id}
            icon="medkit-outline"
            tone={s.active ? 'primary' : 'muted'}
            title={s.name}
            subtitle={s.active ? money(s.price) : `${money(s.price)} · hidden`}
            right={<Switch value={s.active} onValueChange={() => toggle(s)} trackColor={{ true: colors.primary }} />}
            last={i === rows.length - 1}
          />
        ))}
      </Card>
      <Section title="Add a service">
        <Card>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 2 }}><Input label="Service" value={name} onChangeText={setName} placeholder="e.g. Microchipping" /></View>
            <View style={{ flex: 1 }}><Input label="Price (RM)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" /></View>
          </View>
          <Button title="Add" icon="add" onPress={add} />
        </Card>
      </Section>
    </Screen>
  );
}
