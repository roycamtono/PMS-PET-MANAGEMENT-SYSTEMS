import React, { useCallback, useState } from 'react';
import { Alert, View } from 'react-native';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { age, daysUntil, fmtDate, fmtDateLong, speciesIcon } from '../../lib/format';
import { ownerName } from '../../components/PatientPicker';
import { Avatar, Badge, Body, Button, Card, Empty, H1, ListItem, Loading, Muted, Row, Screen, Section } from '../../components/ui';

// A pet's health: vaccinations and vet visit records
export default function PetDetail() {
  const { id } = useLocalSearchParams();
  const { profile, clinic } = useAuth();
  const isStaff = profile?.role === 'staff';
  const [pet, setPet] = useState(null);
  const [vax, setVax] = useState([]);
  const [records, setRecords] = useState([]);

  const load = useCallback(async () => {
    const [p, v, r] = await Promise.all([
      supabase.from('pets').select('*, owner:profiles(full_name, phone)').eq('id', id).maybeSingle(),
      supabase.from('vaccinations').select('*').eq('pet_id', id).order('given_on', { ascending: false }),
      supabase.from('medical_records').select('*, vet:profiles(full_name), clinic:clinics(name)').eq('pet_id', id).order('visit_date', { ascending: false }),
    ]);
    setPet(p.data);
    setVax(v.data || []);
    setRecords(r.data || []);
  }, [id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!pet) return <Loading />;

  async function newBill() {
    const { data, error } = await supabase.from('sales').insert({ clinic_id: clinic.id, pet_id: pet.id }).select('id').single();
    if (error) return Alert.alert('Bill not created', error.message);
    router.push(`/sale/${data.id}`);
  }

  // Latest dose per vaccine decides what's due
  const latest = {};
  vax.forEach((v) => { if (!latest[v.vaccine]) latest[v.vaccine] = v; });
  const due = Object.values(latest).filter((v) => v.next_due).sort((a, b) => a.next_due.localeCompare(b.next_due));

  return (
    <Screen>
      <Stack.Screen options={{ title: pet.name, headerRight: () => (isStaff || pet.owner_id === profile?.id) ? (
        <Button small variant="ghost" title="Edit" onPress={() => router.push(`/pet-form?id=${pet.id}`)} />
      ) : null }} />
      <Card>
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          <Avatar emoji={speciesIcon(pet.species)} size={68} tone="accent" />
          <View style={{ flex: 1 }}>
            <H1 style={{ fontSize: 24 }}>{pet.name}</H1>
            <Muted>{[pet.breed || pet.species, pet.sex].filter(Boolean).join(' · ')}</Muted>
          </View>
        </View>
        <View style={{ marginTop: 10 }}>
          <Row label="Age" value={pet.birth_date ? `${age(pet.birth_date)} (born ${fmtDateLong(pet.birth_date)})` : null} />
          <Row label="Weight" value={pet.weight_kg ? `${pet.weight_kg} kg` : null} />
          {isStaff ? <Row label="Owner" value={`${ownerName(pet)}${pet.owner?.phone || pet.owner_phone ? ` · ${pet.owner?.phone || pet.owner_phone}` : ''}`} /> : null}
          {pet.notes ? <Row label="Notes" value={pet.notes} /> : null}
        </View>
      </Card>

      {isStaff ? (
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Button small icon="document-text-outline" title="Record" onPress={() => router.push(`/record-form?petId=${pet.id}`)} style={{ flexGrow: 1 }} />
          <Button small variant="secondary" icon="eyedrop-outline" title="Vaccine" onPress={() => router.push(`/vaccine-form?petId=${pet.id}`)} style={{ flexGrow: 1 }} />
          <Button small variant="secondary" icon="receipt-outline" title="Bill" onPress={newBill} style={{ flexGrow: 1 }} />
        </View>
      ) : null}

      <Section title="Vaccines">
        <Card style={{ paddingVertical: 4 }}>
          {due.length === 0 ? <Empty icon="eyedrop-outline" text="No vaccinations recorded yet" /> : null}
          {due.map((v, i) => {
            const d = daysUntil(v.next_due);
            return (
              <ListItem
                key={v.id}
                icon="shield-checkmark-outline"
                tone={d < 0 ? 'danger' : d <= 30 ? 'warn' : 'ok'}
                title={v.vaccine}
                subtitle={`Last given ${fmtDate(v.given_on)} · next due ${fmtDateLong(v.next_due)}`}
                right={<Badge tone={d < 0 ? 'danger' : d <= 30 ? 'warn' : 'ok'} label={d < 0 ? 'Overdue' : d <= 30 ? `${d}d` : 'OK'} />}
                last={i === due.length - 1}
              />
            );
          })}
        </Card>
      </Section>

      <Section title="Vet visits">
        {records.length === 0 ? <Card><Empty icon="document-text-outline" text="No visit records yet" /></Card> : null}
        {records.map((r) => (
          <Card key={r.id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Body style={{ fontWeight: '700' }}>{fmtDateLong(r.visit_date)}</Body>
              {r.weight_kg ? <Badge tone="info" label={`${r.weight_kg} kg`} /> : null}
            </View>
            {r.diagnosis ? <Body style={{ marginTop: 6 }}><Body style={{ fontWeight: '700' }}>Diagnosis: </Body>{r.diagnosis}</Body> : null}
            {r.treatment ? <Body style={{ marginTop: 4 }}><Body style={{ fontWeight: '700' }}>Treatment: </Body>{r.treatment}</Body> : null}
            {r.notes ? <Muted style={{ marginTop: 4 }}>{r.notes}</Muted> : null}
            <Muted style={{ marginTop: 6 }}>{[r.vet?.full_name, r.clinic?.name].filter(Boolean).join(' · ')}</Muted>
          </Card>
        ))}
      </Section>
    </Screen>
  );
}
