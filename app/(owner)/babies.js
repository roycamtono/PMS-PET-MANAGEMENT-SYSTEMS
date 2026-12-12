import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { age, daysUntil, fmtDate, speciesIcon } from '../../lib/format';
import MemberGate from '../../components/MemberGate';
import { Avatar, Badge, Button, Card, Empty, H2, Muted, Screen } from '../../components/ui';

// "Babies" = each pet's health at a glance
function Babies() {
  const { profile } = useAuth();
  const [pets, setPets] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('pets')
      .select('id, name, species, breed, sex, birth_date, weight_kg, vaccinations(vaccine, next_due), medical_records(visit_date, diagnosis)')
      .eq('owner_id', profile.id)
      .order('created_at');
    setPets(data || []);
  }, [profile?.id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <Screen refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }}>
      {pets && pets.length === 0 ? (
        <Card><Empty icon="paw-outline" text="Add your first baby to keep their health records here." /></Card>
      ) : null}
      {(pets || []).map((p) => {
        const nextVax = (p.vaccinations || [])
          .filter((v) => v.next_due)
          .sort((a, b) => a.next_due.localeCompare(b.next_due))
          .find((v) => daysUntil(v.next_due) >= -60);
        const lastVisit = (p.medical_records || []).sort((a, b) => b.visit_date.localeCompare(a.visit_date))[0];
        const d = nextVax ? daysUntil(nextVax.next_due) : null;
        return (
          <Card key={p.id} onPress={() => router.push(`/pet/${p.id}`)}>
            <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
              <Avatar emoji={speciesIcon(p.species)} size={56} tone="accent" />
              <View style={{ flex: 1 }}>
                <H2>{p.name}</H2>
                <Muted>{[p.breed || p.species, p.sex, age(p.birth_date), p.weight_kg ? `${p.weight_kg} kg` : null].filter(Boolean).join(' · ')}</Muted>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
              {nextVax ? (
                <Badge tone={d < 0 ? 'danger' : d <= 30 ? 'warn' : 'ok'} label={`${nextVax.vaccine} ${d < 0 ? 'overdue' : `due ${fmtDate(nextVax.next_due)}`}`} />
              ) : <Badge tone="muted" label="No vaccines recorded" />}
              {lastVisit ? <Badge tone="info" label={`Last visit ${fmtDate(lastVisit.visit_date)}`} /> : null}
            </View>
          </Card>
        );
      })}
      <Button variant="secondary" icon="add" title="Add a baby" onPress={() => router.push('/pet-form')} />
    </Screen>
  );
}

export default function BabiesTab() {
  return <MemberGate><Babies /></MemberGate>;
}
