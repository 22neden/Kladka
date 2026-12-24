import React, { useEffect, useState } from 'react';
import { Animated, BackHandler, Easing, Platform, Pressable, View, useWindowDimensions } from 'react-native';
import { Tabs, router, type Href } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../../theme';
import { Button, ChoiceModal, Icon, T, type IconName } from '../../components/UI';
import { useStore } from '../../state/AppStore';
import { navigate } from '../../lib/navigation';
import { otherParticipant } from '../../domain/logic';
import { ProfileMenu } from '../../components/ProfileMenu';
import type { Route } from '../../domain/types';
const items: { name: string; label: string; icon: IconName; test: string }[] = [
  { name: 'index', label: 'Головна', icon: 'home', test: 'home' },
  { name: 'requests', label: 'Мої заявки', icon: 'clipboard', test: 'requests' },
  { name: 'create', label: 'Додати', icon: 'plus', test: 'create' },
  { name: 'chats', label: 'Чати', icon: 'message-circle', test: 'chats' },
  { name: 'profile', label: 'Профіль', icon: 'user', test: 'profile' },
];
type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];
function TabBar({ state, menuOpen, onProfile }: TabBarProps & { menuOpen: boolean; onProfile: () => void }) {
  const store = useStore();
  const insets = useSafeAreaInsets();
  const [createOpen, setCreateOpen] = useState(false);
  // Пошук відкривається з головної, «Обране» — з меню профілю: власних кнопок унизу вони не мають.
  const route = state.routes[state.index].name;
  const current = menuOpen || route === 'favorites' ? 'profile' : route === 'search' ? 'index' : route;
  const unread = store.messages.filter(m => {
    const conv = store.conversations.find(c => c.id === m.conversation_id);
    return conv && !store.blocked.includes(otherParticipant(conv, store.profile.id)) && m.sender_id !== store.profile.id && m.created_at > (store.readAt[m.conversation_id] || '');
  }).length;
  return <>
    <View style={{ backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.line, paddingBottom: Math.max(insets.bottom, 10), paddingTop: 8, flexDirection: 'row', alignItems: 'flex-end' }}>
      {items.map(t => {
        const create = t.name === 'create';
        const on = current === t.name;
        return <Pressable key={t.name} testID={'tab-' + t.test} accessibilityRole={create ? 'button' : 'tab'} accessibilityState={create ? undefined : { selected: on }} accessibilityLabel={t.label} onPress={() => create ? setCreateOpen(true) : t.name === 'profile' ? onProfile() : router.navigate((t.name === 'index' ? '/(tabs)' : `/(tabs)/${t.name}`) as Href)} style={({ pressed }) => ({ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: create ? 3 : 5, opacity: pressed ? 0.7 : 1 })}>
          <View style={create ? { width: 44, height: 44, marginTop: -4, borderRadius: 22, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' } : { width: 42, height: 28, alignItems: 'center', justifyContent: 'center' }}><Icon name={t.icon} size={25} solid={on} color={create ? C.white : on ? C.accent : C.muted} />{t.name === 'chats' && unread ? <View style={{ position: 'absolute', right: 4, top: 0, borderRadius: 6, width: 9, height: 9, borderWidth: 1.5, borderColor: C.card, backgroundColor: C.lime }} /> : null}</View>
          <T weight={on ? 'bold' : 'medium'} numberOfLines={1} style={{ fontSize: 11, lineHeight: 15, color: on ? C.accent : C.muted }}>{t.label}</T>
        </Pressable>;
      })}
    </View>
    <ChoiceModal title="Що хочете додати?" open={createOpen} onClose={() => setCreateOpen(false)}>
      <View style={{ gap: 16 }}><T style={{ color: C.muted, marginBottom: 8 }}>Оголошення — перший крок до спільного проєкту.</T><Button title="Пропоную будівельні послуги" icon="tool" onPress={() => { setCreateOpen(false); navigate({ name: 'edit', kind: 'service' }); }} /><Button title="Шукаю майстра / бригаду" icon="home" variant="secondary" onPress={() => { setCreateOpen(false); navigate({ name: 'edit', kind: 'request' }); }} /></View>
    </ChoiceModal>
  </>;
}
const easing = Easing.bezier(0.2, 0.8, 0.2, 1);
const nativeDriver = Platform.OS !== 'web';
export default function TabsLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuMounted, setMenuMounted] = useState(false);
  const [progress] = useState(() => new Animated.Value(0));
  const width = Math.min(useWindowDimensions().width, 520);
  useEffect(() => {
    Animated.timing(progress, { toValue: menuOpen ? 1 : 0, duration: menuOpen ? 320 : 240, easing, useNativeDriver: nativeDriver })
      .start(({ finished }) => { if (finished && !menuOpen) setMenuMounted(false); });
  }, [menuOpen, progress]);
  useEffect(() => {
    if (!menuOpen) return;
    const close = () => { setMenuOpen(false); return true; };
    const sub = BackHandler.addEventListener('hardwareBackPress', close);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    if (Platform.OS === 'web') window.addEventListener('keydown', onKey);
    return () => { sub.remove(); if (Platform.OS === 'web') window.removeEventListener('keydown', onKey); };
  }, [menuOpen]);
  const openMenu = () => { setMenuMounted(true); setMenuOpen(true); };
  // Routes inside the tabs replace the current tab, so the drawer closes; pushed screens open above it and Back returns here.
  const menuNavigate = (route: Route) => { if (['requests', 'favorites', 'search', 'tabs'].includes(route.name)) setMenuOpen(false); navigate(route); };
  const appStyle = {
    flex: 1, overflow: 'hidden' as const,
    borderRadius: progress.interpolate({ inputRange: [0, 1], outputRange: [0, 32] }),
    transform: [
      { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, width * 0.74] }) },
      { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0.84] }) },
    ],
  };
  return <View style={{ flex: 1, backgroundColor: C.shell }}>
    <Animated.View style={appStyle} aria-hidden={menuOpen} importantForAccessibility={menuOpen ? 'no-hide-descendants' : 'auto'}>
      <Tabs tabBar={props => <TabBar {...props} menuOpen={menuOpen} onProfile={openMenu} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.bg } }}>
        <Tabs.Screen name="index" options={{ title: 'Головна' }} />
        <Tabs.Screen name="search" options={{ title: 'Пошук' }} />
        <Tabs.Screen name="requests" options={{ title: 'Мої заявки' }} />
        <Tabs.Screen name="favorites" options={{ title: 'Обране' }} />
        <Tabs.Screen name="chats" options={{ title: 'Чати' }} />
        <Tabs.Screen name="profile" options={{ title: 'Профіль' }} />
      </Tabs>
      {menuMounted ? <Animated.View style={[{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: C.bg, opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0, 0.6] }) }, Platform.OS === 'web' ? ({ backdropFilter: 'blur(6px)' } as object) : null]}>
        <Pressable accessibilityLabel="Закрити меню профілю" style={{ flex: 1 }} onPress={() => setMenuOpen(false)} />
      </Animated.View> : null}
    </Animated.View>
    {menuMounted ? <Animated.View pointerEvents={menuOpen ? 'box-none' : 'none'} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: width * 0.84, opacity: progress, transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [-28, 0] }) }] }}>
      <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1 }}>
        <ProfileMenu navigate={menuNavigate} onClose={() => setMenuOpen(false)} />
      </SafeAreaView>
    </Animated.View> : null}
  </View>;
}
