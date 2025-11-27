// src/navigation/MainTabs.tsx
import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import HomeScreen from '../screens/HomeScreen';
import ItemsScreen from '../screens/ItemsScreen';
import ScanScreen from '../screens/ScanScreen';
import SettingsScreen from '../screens/SettingsScreen';

export type MainTabParamList = {
  Home: undefined;
  Items: undefined;
  Scan: undefined;
  Settings: undefined;
};

const Tab = createBottomTabNavigator<MainTabParamList>();

export default function MainTabs() {
  return (
    <Tab.Navigator>
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{ title: 'Inicio' }}
      />
      <Tab.Screen
        name="Items"
        component={ItemsScreen}
        options={{ title: 'Inventario' }}
      />
      {/* Dejamos Scan para después */}
      {/* <Tab.Screen name="Scan" component={ScanScreen} options={{ title: 'Escanear' }} /> */}
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ title: 'Más' }}
      />
    </Tab.Navigator>
  );
}
