// src/screens/SettingsScreen.tsx
import React from 'react';
import { View, Text, Button } from 'react-native';
import { doLogout } from '../lib/auth';
import { clearApiBase } from '../lib/config';

export default function SettingsScreen({ navigation }: any) {
  async function handleLogout() {
    await doLogout();
    navigation.reset({
      index: 0,
      routes: [{ name: 'Login' }],
    });
  }

  async function handleReconfig() {
    await doLogout();
    await clearApiBase();
    navigation.reset({
      index: 0,
      routes: [{ name: 'ConfigQR' }],
    });
  }

  return (
    <View style={{ flex: 1, padding: 16 }}>
      <Text style={{ fontSize: 20, marginBottom: 16 }}>Más / Ajustes</Text>
      <Button title="Cerrar sesión" onPress={handleLogout} />
      <View style={{ height: 12 }} />
      <Button
        title="Reconfigurar servidor (QR)"
        onPress={handleReconfig}
      />
    </View>
  );
}
