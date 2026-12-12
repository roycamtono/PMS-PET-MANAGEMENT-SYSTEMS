import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { speciesIcon } from '../lib/format';
import { Button, Card, Empty, Input, ListItem, Loading } from './ui';

export function ownerName(pet) {
  return pet?.owner?.full_name || pet?.owner_name || 'Walk-in client';
}

export function useClinicPatients() {
  const { clinic } = useAuth();
  const [pets, setPets] = useState(null);
  const load = async () => {
    if (!clinic) return;
    const { data } = await supabase
      .from('clinic_patients')
      .select('pet:pets(id, name, species, breed, owner_id, owner_name, owner_phone, owner:profiles(full_name, phone))')
      .eq('clinic_id', clinic.id)
      .order('created_at', { ascending: false });
    setPets((data || []).map((r) => r.pet).filter(Boolean));
  };
  useEffect(() => { load(); }, [clinic?.id]);
  return { pets, reload: load };
}

// Search the clinic's patients and pick one
export default function PatientPicker({ onPick, selectedId }) {
  const { pets } = useClinicPatients();
  const [q, setQ] = useState('');
  if (!pets) return <View style={{ height: 120 }}><Loading /></View>;

  const term = q.trim().toLowerCase();
  const shown = pets
    .filter((p) => !term || `${p.name} ${p.breed || ''} ${ownerName(p)} ${p.owner?.phone || p.owner_phone || ''}`.toLowerCase().includes(term))
    .slice(0, 30);

  return (
    <View>
      <Input placeholder="Search pet, owner or phone" value={q} onChangeText={setQ} />
      <Card style={{ paddingVertical: 4 }}>
        {shown.length === 0 ? <Empty icon="search-outline" text="No patients found" /> : null}
        {shown.map((p, i) => (
          <ListItem
            key={p.id}
            emoji={speciesIcon(p.species)}
            title={`${p.name}${selectedId === p.id ? '  ✓' : ''}`}
            subtitle={`${p.breed || p.species} · ${ownerName(p)}`}
            onPress={() => onPick(p)}
            last={i === shown.length - 1}
          />
        ))}
      </Card>
      <Button variant="secondary" icon="add" title="New walk-in patient" onPress={() => router.push('/pet-form?walkin=1')} />
    </View>
  );
}
