import React from 'react';
import { router, Stack } from 'expo-router';
import PatientPicker from '../components/PatientPicker';
import { Screen } from '../components/ui';

export default function Patients() {
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Patients' }} />
      <PatientPicker onPick={(p) => router.push(`/pet/${p.id}`)} />
    </Screen>
  );
}
