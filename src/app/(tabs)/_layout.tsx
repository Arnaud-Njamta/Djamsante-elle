import { Feather } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { useWindowDimensions, type ColorValue } from 'react-native';
import { Tabs } from 'expo-router';
import { useSession } from '../../state/session';
import { font } from '../../ui/theme';
import { PUBLIQUE } from '../../version.ts';

type IconName = ComponentProps<typeof Feather>['name'];

function TabIcon({ name, color }: { name: IconName; color: ColorValue }) {
  return <Feather name={name} size={22} color={typeof color === 'string' ? color : undefined} />;
}

function icon(name: IconName) {
  return function TabBarIcon({ color }: { color: ColorValue }) {
    return <TabIcon name={name} color={color} />;
  };
}

export default function TabsLayout() {
  const { t, palette: p } = useSession();
  const { width } = useWindowDimensions();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: p.primary,
        tabBarInactiveTintColor: p.muted,
        tabBarStyle: { backgroundColor: p.surface, borderTopColor: p.line, minHeight: 64 },
        tabBarLabelStyle: { fontFamily: font.bold, fontSize: width < 350 ? 9 : width < 410 ? 10 : 11 },
        tabBarItemStyle: { paddingHorizontal: 0 },
      }}
    >
      <Tabs.Screen name="accueil" options={{ title: t.tabs.accueil, tabBarIcon: icon('home') }} />
      <Tabs.Screen name="cycle" options={{ title: t.tabs.cycle, tabBarIcon: icon('calendar') }} />
      <Tabs.Screen name="communaute" options={{ title: t.tabs.communaute, tabBarIcon: icon('users'), ...(PUBLIQUE ? { href: null } : {}) }} />
      <Tabs.Screen name="apprendre" options={{ title: t.tabs.apprendre, tabBarIcon: icon('file-text') }} />
      <Tabs.Screen name="profil" options={{ title: t.tabs.profil, tabBarIcon: icon('user') }} />
      {/* L'assistant reste accessible depuis l'accueil, hors de la barre d'onglets. */}
      <Tabs.Screen name="assistant" options={{ title: t.tabs.assistant, href: null }} />
    </Tabs>
  );
}
