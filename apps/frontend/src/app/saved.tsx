import React from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { MyListingsScreen } from '../screens/ProfileScreen';
import { back, navigate } from '../lib/navigation';
export default function SavedRoute() {
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  // Старі посилання на «Обране» ведуть на його вкладку.
  return kind === 'mine' ? <MyListingsScreen onBack={back} navigate={navigate} /> : <Redirect href="/(tabs)/favorites" />;
}
