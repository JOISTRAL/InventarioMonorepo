// src/screens/ConfigQRScreen.tsx
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TextInput,
  Pressable,
  Alert,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/RootNavigator';
import { setApiBase } from '../lib/config';
import { pingHealth } from '../lib/api';

type Props = NativeStackScreenProps<RootStackParamList, 'ConfigQR'>;

function normalizeBaseUrl(raw: string): string {
  let value = raw.trim();

  // Si viene JSON, intenta parsear
  try {
    const parsed = JSON.parse(value) as any;
    if (parsed && typeof parsed === 'object') {
      // soportar varios nombres de campo:
      if (typeof parsed.baseUrl === 'string') {
        value = parsed.baseUrl;
      } else if (typeof parsed.lanBaseUrl === 'string') {
        value = parsed.lanBaseUrl;
      } else if (typeof parsed.api === 'string') {
        // 👈 ESTE es el caso de tu QR: { t, api, v }
        value = parsed.api;
      }
    }
  } catch {
    // no era JSON, seguimos con el string tal cual
  }

  value = value.trim();

  // Si no tiene esquema, asumimos http://
  if (!/^https?:\/\//i.test(value)) {
    value = 'http://' + value;
  }

  // quitar barras finales
  value = value.replace(/\/+$/, '');

  // validación super simple
  if (!value.includes(':')) {
    throw new Error('La URL debe incluir puerto, ej. 192.168.0.10:3000');
  }

  return value;
}

export default function ConfigQRScreen({ navigation }: Props) {
  const [permission, requestPermission] = useCameraPermissions();

  const [manualUrl, setManualUrl] = useState('');
  const [processing, setProcessing] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);

  // ref para asegurarnos de que solo se procesa un intento a la vez
  const isHandlingRef = useRef(false);

  // pedir permisos cámara al montar
  useEffect(() => {
    if (!permission) {
      requestPermission();
    }
  }, [permission, requestPermission]);

  const processBaseUrl = useCallback(
    async (raw: string) => {
      // si ya estamos procesando, ignorar
      if (isHandlingRef.current) return;

      isHandlingRef.current = true;
      setProcessing(true);
      setLastError(null);

      try {
        const baseUrl = normalizeBaseUrl(raw);
        console.log('[ConfigQR] probando baseUrl', baseUrl);

        // probamos /health usando esa base
        await pingHealth(baseUrl);

        // si pasó /health, guardamos la base
        await setApiBase(baseUrl);

        Alert.alert('Servidor configurado', baseUrl, [
          {
            text: 'OK',
            onPress: () => {
              navigation.reset({
                index: 0,
                routes: [{ name: 'Login' }],
              });
            },
          },
        ]);
      } catch (e: any) {
        console.warn('[ConfigQR] error al configurar servidor', e);
        const msg =
          e?.message ??
          'No se pudo validar el servidor. Revisa la IP/puerto o vuelve a escanear.';
        setLastError(msg);
        Alert.alert('Error', msg);
      } finally {
        setProcessing(false);
        isHandlingRef.current = false;
      }
    },
    [navigation],
  );

  const handleBarcodeScanned = useCallback(
    (result: { data: string }) => {
      if (processing || isHandlingRef.current) return;
      processBaseUrl(result.data);
    },
    [processing, processBaseUrl],
  );

  async function handleManualSave() {
    if (!manualUrl.trim()) {
      Alert.alert('Falta URL', 'Escribe la dirección del servidor.');
      return;
    }
    await processBaseUrl(manualUrl);
  }

  if (!permission) {
    // aún cargando permisos
    return (
      <View style={styles.centered}>
        <ActivityIndicator />
        <Text style={styles.muted}>Solicitando permisos de cámara…</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.centered}>
        <Text style={styles.headerTitle}>Se requiere cámara</Text>
        <Text style={styles.muted}>
          Otorga permiso de cámara para poder escanear el código QR de
          configuración.
        </Text>
        <Pressable
          style={[styles.button, { marginTop: 16 }]}
          onPress={requestPermission}
        >
          <Text style={styles.buttonText}>Conceder permisos</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.headerTitle}>Configurar servidor</Text>
      <Text style={styles.headerText}>
        Escanea el código QR desde la app de escritorio o escribe la URL
        manualmente (ej. 192.168.0.10:3000).
      </Text>

      <View style={styles.cameraContainer}>
        <CameraView
          style={styles.camera}
          facing="back"
          onBarcodeScanned={handleBarcodeScanned}
          barcodeScannerSettings={{
            barcodeTypes: ['qr'],
          }}
        />
        {processing && (
          <View style={styles.cameraOverlay}>
            <ActivityIndicator size="large" />
            <Text style={styles.muted}>Probando servidor…</Text>
          </View>
        )}
      </View>

      <View style={styles.manualBox}>
        <Text style={styles.sectionTitle}>Introducir servidor manualmente</Text>
        <TextInput
          style={styles.input}
          placeholder="http://192.168.0.10:3000"
          placeholderTextColor="#6b7280"
          value={manualUrl}
          onChangeText={setManualUrl}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Pressable
          style={[styles.button, processing && styles.buttonDisabled]}
          disabled={processing}
          onPress={handleManualSave}
        >
          <Text style={styles.buttonText}>Probar y guardar</Text>
        </Pressable>
      </View>

      {lastError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{lastError}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#020617', padding: 16 },
  centered: {
    flex: 1,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#020617',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#e5e7eb',
    marginBottom: 4,
  },
  headerText: {
    fontSize: 14,
    color: '#9ca3af',
    marginBottom: 12,
  },
  cameraContainer: {
    flex: 1,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000',
    marginBottom: 12,
  },
  camera: {
    flex: 1,
  },
  cameraOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15,23,42,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  manualBox: {
    marginTop: 4,
    paddingVertical: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#e5e7eb',
    marginBottom: 4,
  },
  input: {
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#4b5563',
    paddingHorizontal: 10,
    color: '#f9fafb',
    backgroundColor: '#020617',
    marginBottom: 8,
  },
  button: {
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: '#2563eb',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#f9fafb',
    fontSize: 14,
    fontWeight: '500',
  },
  muted: { marginTop: 8, fontSize: 14, color: '#9ca3af' },
  errorBox: { marginTop: 8 },
  errorText: { color: '#f97373', fontSize: 13 },
  errorHint: { marginTop: 2, color: '#60a5fa', fontSize: 13 },
});
