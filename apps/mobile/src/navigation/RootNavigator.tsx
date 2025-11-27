// src/navigation/RootNavigator.tsx
import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import LoadingScreen from '../screens/LoadingScreen';
import ConfigQRScreen from '../screens/ConfigQRScreen';
import LoginScreen from '../screens/LoginScreen';
import MainTabs from './MainTabs';
import { hasCustomBase } from '../lib/config';
import { getCurrentUser } from '../lib/auth';

export type RootStackParamList = {
  Loading: undefined;
  ConfigQR: undefined;
  Login: undefined;
  Main: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootNavigator() {
  const [initialRoute, setInitialRoute] =
    useState<keyof RootStackParamList>('Loading');

  useEffect(() => {
    (async () => {
      try {
        const hasBase = await hasCustomBase();
        const user = await getCurrentUser();

        if (!hasBase) {
          setInitialRoute('ConfigQR');
        } else if (!user) {
          setInitialRoute('Login');
        } else {
          setInitialRoute('Main');
        }
      } catch (e) {
        console.warn('[RootNavigator] error inicializando', e);
        setInitialRoute('ConfigQR');
      }
    })();
  }, []);

  if (initialRoute === 'Loading') {
    return <LoadingScreen />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName={initialRoute}
        screenOptions={{ headerShown: false }}
      >
        <Stack.Screen name="ConfigQR" component={ConfigQRScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Main" component={MainTabs} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
