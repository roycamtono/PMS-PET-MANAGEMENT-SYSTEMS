import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { fmtDate, fmtTime, speciesIcon } from '../../lib/format';
import MemberGate from '../../components/MemberGate';
import { Badge, Button, Card, Empty, H2, Muted, Screen, Section } from '../../components/ui';

function VisitCard({ a }) {
  return (
    <Card onPress={() => router.push(`/appointment/${a.id}`)}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <H2>{fmtDate(a.starts_at)}</H2>
        <Badge status={a.status} />
      </View>
      <Muted style={{ marginTop: 4 }}>
        {fmtTime(a.starts_at)} · {speciesIcon(a.pet?.species)} {a.pet?.name} · {a.reason}
      </Muted>
      <Muted>{a.clinic?.name}</Muted>
    </Card>
  );
}

function Visits() {
  const { profile } = useAuth();
  const [upcoming, setUpcoming] = useState(null);
  const [past, setPast] = useState([]);
  const [showPast, setShowPast] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const now = new Date().toISOString();
    const base = () => supabase
      .from('appointments')
      .select('id, starts_at, status, reason, pet:pets(name, species), clinic:clinics(name)')
      .eq('owner_id', profile.id);
    const [u, p] = await Promise.all([
      base().gte('starts_at', now).neq('status', 'cancelled').order('starts_at'),
      base().lt('starts_at', now).order('starts_at', { ascending: false }).limit(20),
    ]);
    setUpcoming(u.data || []);
    setPast(p.data || []);
  }, [profile?.id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <Screen refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }}>
      <Button title="Book a visit" icon="add-circle-outline" onPress={() => router.push('/book')} />
      <Section title="Upcoming">
        {upcoming && upcoming.length === 0 ? (
          <Card><Empty icon="calendar-outline" text="Nothing booked yet. Tap “Book a visit” to pick a time." /></Card>
        ) : null}
        {(upcoming || []).map((a) => <VisitCard key={a.id} a={a} />)}
      </Section>
      {past.length > 0 ? (
        <Section title="History" action={showPast ? 'Hide' : `Show (${past.length})`} onAction={() => setShowPast(!showPast)}>
          {showPast ? past.map((a) => <VisitCard key={a.id} a={a} />) : null}
        </Section>
      ) : null}
    </Screen>
  );
}

export default function VisitsTab() {
  return <MemberGate><Visits /></MemberGate>;
}
