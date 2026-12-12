import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { daysUntil, firstName, fmtDate, fmtDateLong, fmtTime, money, speciesIcon } from '../../lib/format';
import { Badge, Button, Card, colors, Empty, H1, H2, ListItem, Muted, Screen, Section } from '../../components/ui';

export default function OwnerHome() {
  const { profile, clinic, membership, isMember, refresh } = useAuth();
  const [next, setNext] = useState(null);
  const [due, setDue] = useState([]);
  const [bills, setBills] = useState({ count: 0, total: 0 });
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!profile) return;
    const soon = new Date();
    soon.setDate(soon.getDate() + 45);
    const [a, v, s] = await Promise.all([
      supabase
        .from('appointments')
        .select('id, starts_at, status, reason, pet:pets(name, species), clinic:clinics(name)')
        .eq('owner_id', profile.id)
        .in('status', ['requested', 'confirmed'])
        .gte('starts_at', new Date().toISOString())
        .order('starts_at')
        .limit(1)
        .maybeSingle(),
      supabase
        .from('vaccinations')
        .select('id, vaccine, next_due, pet:pets!inner(name, species, owner_id)')
        .eq('pet.owner_id', profile.id)
        .not('next_due', 'is', null)
        .lte('next_due', soon.toISOString().slice(0, 10))
        .order('next_due'),
      supabase.from('sales').select('total').eq('owner_id', profile.id).eq('status', 'unpaid'),
    ]);
    setNext(a.data || null);
    // Only the latest dose of each vaccine per pet matters
    const seen = new Set();
    setDue((v.data || []).filter((x) => {
      const k = `${x.pet.name}-${x.vaccine}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }));
    const rows = s.data || [];
    setBills({ count: rows.length, total: rows.reduce((t, r) => t + Number(r.total), 0) });
  }, [profile?.id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([refresh(), load()]);
    setRefreshing(false);
  }

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      <H1>Hi {firstName(profile?.full_name)} 👋</H1>
      <Muted style={{ marginBottom: 16 }}>{clinic ? clinic.name : 'Welcome to WVAC'}</Muted>

      {isMember ? (
        <Card tone="primary" onPress={() => router.push('/membership')}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <H2 style={{ color: colors.primaryDark }}>{membership.plan === 'trial' ? 'Free trial' : 'Member'}</H2>
            <Badge label="Active" tone="ok" />
          </View>
          <Muted style={{ marginTop: 4 }}>
            {clinic?.name} · until {fmtDateLong(membership.expires_at)}
            {daysUntil(membership.expires_at) <= 14 ? `  ·  ${daysUntil(membership.expires_at)} days left` : ''}
          </Muted>
        </Card>
      ) : (
        <Card tone="accent">
          <H2>Become a member</H2>
          <Muted style={{ marginTop: 4, marginBottom: 12 }}>
            Members book visits in the app, get reminders and see every vet record for their babies.
          </Muted>
          <Button variant="accent" title={membership ? 'Renew membership' : 'Join a clinic'} icon="ribbon-outline" onPress={() => router.push('/membership')} />
        </Card>
      )}

      <Section title="Next visit" action={isMember ? 'Book' : undefined} onAction={() => router.push('/book')}>
        {next ? (
          <Card onPress={() => router.push(`/appointment/${next.id}`)}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <H2>{fmtDate(next.starts_at)}</H2>
              <Badge status={next.status} />
            </View>
            <Muted style={{ marginTop: 4 }}>
              {fmtTime(next.starts_at)} · {speciesIcon(next.pet?.species)} {next.pet?.name} · {next.reason}
            </Muted>
            <Muted>{next.clinic?.name}</Muted>
          </Card>
        ) : (
          <Card>
            <Empty icon="calendar-outline" text="No visits booked">
              {isMember ? <Button small title="Book a visit" icon="add" onPress={() => router.push('/book')} /> : null}
            </Empty>
          </Card>
        )}
      </Section>

      {due.length > 0 ? (
        <Section title="Vaccines coming due">
          <Card style={{ paddingVertical: 4 }}>
            {due.map((v, i) => {
              const d = daysUntil(v.next_due);
              return (
                <ListItem
                  key={v.id}
                  emoji={speciesIcon(v.pet.species)}
                  title={`${v.pet.name} · ${v.vaccine}`}
                  subtitle={d < 0 ? `Overdue since ${fmtDate(v.next_due)}` : `Due ${fmtDate(v.next_due)}`}
                  right={<Badge label={d < 0 ? 'Overdue' : `${d} days`} tone={d < 0 ? 'danger' : 'warn'} />}
                  last={i === due.length - 1}
                />
              );
            })}
          </Card>
        </Section>
      ) : null}

      {bills.count > 0 ? (
        <Section title="Bills">
          <Card onPress={() => router.push('/bills')}>
            <ListItem icon="receipt-outline" tone="warn" title={`${bills.count} unpaid bill${bills.count > 1 ? 's' : ''}`} subtitle="Tap to pay in the app" right={money(bills.total)} last />
          </Card>
        </Section>
      ) : null}
    </Screen>
  );
}
