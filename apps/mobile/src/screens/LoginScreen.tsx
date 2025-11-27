// src/screens/LoginScreen.tsx
import React, { useState } from 'react';
import { View, Text, TextInput, Button, Alert } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/RootNavigator';
import { doLogin, doLogout } from '../lib/auth';
import { clearApiBase } from '../lib/config';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export default function LoginScreen({ navigation }: Props) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    try {
      setLoading(true);
      await doLogin(username, password);
      navigation.replace('Main');
    } catch (e: any) {
      console.warn(e);
      Alert.alert('Error de login', e?.message ?? 'No se pudo iniciar sesión');
    } finally {
      setLoading(false);
    }
  }

  async function handleChangeServer() {
    await doLogout();        // limpia token
    await clearApiBase();    // limpia base guardada
    navigation.replace('ConfigQR');
  }

  function handleScanUserQR() {
    Alert.alert(
      'QR de usuario',
      'Aquí se implementará el escaneo de QR de usuario.'
    );
  }

  return (
    <View style={{ flex: 1, padding: 16, justifyContent: 'center' }}>
      <Text style={{ fontSize: 24, marginBottom: 16 }}>Iniciar sesión</Text>

      <Text>Usuario</Text>
      <TextInput
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
        style={{
          borderWidth: 1,
          borderRadius: 8,
          padding: 8,
          marginBottom: 12,
        }}
      />

      <Text>Contraseña</Text>
      <TextInput
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        style={{
          borderWidth: 1,
          borderRadius: 8,
          padding: 8,
          marginBottom: 16,
        }}
      />

      <Button
        title={loading ? 'Entrando...' : 'Entrar'}
        onPress={handleLogin}
        disabled={loading}
      />

      <View style={{ height: 12 }} />
      <Button title="Escanear QR de usuario" onPress={handleScanUserQR} />

      <View style={{ height: 12 }} />
      <Button
        title="Cambiar servidor (re-escanear QR)"
        onPress={handleChangeServer}
      />
    </View>
  );
}
