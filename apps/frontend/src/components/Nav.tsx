import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { usePathname } from 'expo-router';
import { C } from '../theme';
import { SIDEBAR } from '../lib/layout';
import { navigate, openTab, type Tab } from '../lib/navigation';
import { otherParticipant } from '../domain/logic';
import { useStore } from '../state/AppStore';
import { Button, ChoiceModal, Icon, Place, Row, T, Avatar, type IconName } from './UI';

export function useUnread() {
  const store = useStore();
  return store.messages.filter(m => {
    const conv = store.conversations.find(c => c.id === m.conversation_id);
    return conv && !store.blocked.includes(otherParticipant(conv, store.profile.id)) && m.sender_id !== store.profile.id && m.created_at > (store.readAt[m.conversation_id] || '');
  }).length;
}

export function CreateSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return <ChoiceModal title="Що хочете додати?" open={open} onClose={onClose}>
    <View style={{ gap: 16 }}><T style={{ color: C.muted, marginBottom: 8 }}>Оголошення — перший крок до спільного проєкту.</T><Button title="Пропоную будівельні послуги" icon="tool" onPress={() => { onClose(); navigate({ name: 'edit', kind: 'service' }); }} /><Button title="Шукаю майстра / бригаду" icon="home" variant="secondary" onPress={() => { onClose(); navigate({ name: 'edit', kind: 'request' }); }} /></View>
  </ChoiceModal>;
}

const links: { tab: Tab; title: string; icon: IconName; paths: RegExp }[] = [
  { tab: 'index', title: 'Головна', icon: 'home', paths: /^\/$/ },
  { tab: 'search', title: 'Пошук', icon: 'search', paths: /^\/search/ },
  { tab: 'requests', title: 'Мої заявки', icon: 'clipboard', paths: /^\/requests/ },
  { tab: 'favorites', title: 'Обране', icon: 'heart', paths: /^\/favorites/ },
  { tab: 'chats', title: 'Чати', icon: 'message-circle', paths: /^\/chats?(\/|$)/ },
];
/** The menu of the wide layout: always visible, beside every screen. */
export function SideNav() {
  const store = useStore();
  const path = usePathname();
  const unread = useUnread();
  const [create, setCreate] = useState(false);
  const profileOn = /^\/(profile|settings|saved|about)/.test(path);
  return <View role="navigation" aria-label="Головне меню" style={{ width: SIDEBAR, backgroundColor: C.card, borderRightWidth: 1, borderRightColor: C.line, paddingHorizontal: 16, paddingVertical: 24, gap: 4 }}>
    <T weight="display" style={{ fontSize: 24, lineHeight: 31, letterSpacing: 0.4, color: C.accent, paddingHorizontal: 12, marginBottom: 20 }}>KLADKA</T>
    <View style={{ marginBottom: 18 }}><Button title="Додати" icon="plus" onPress={() => setCreate(true)} /></View>
    {links.map(({ tab, title, icon, paths }) => {
      const on = paths.test(path);
      return <Pressable key={tab} testID={'side-' + tab} accessibilityRole="link" aria-current={on ? 'page' : undefined} accessibilityLabel={tab === 'chats' && unread ? `${title}, непрочитаних: ${unread}` : title} onPress={() => openTab(tab)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 48, paddingHorizontal: 12, borderRadius: 14, backgroundColor: on ? C.accentSoft : pressed ? C.raised : 'transparent' })}>
        <Icon name={icon} size={22} solid={on} color={on ? C.accent : C.muted} /><T weight={on ? 'bold' : 'medium'} style={{ flex: 1, fontSize: 15, color: on ? C.accent : C.body }}>{title}</T>
        {tab === 'chats' && unread ? <View style={{ minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' }}><T weight="bold" style={{ color: C.dark, fontSize: 11, lineHeight: 14 }}>{unread}</T></View> : null}
      </Pressable>;
    })}
    <View style={{ flex: 1 }} />
    <Pressable testID="side-profile" accessibilityRole="link" accessibilityLabel="Профіль" aria-current={profileOn ? 'page' : undefined} onPress={() => openTab('profile')} style={({ pressed }) => ({ padding: 10, borderRadius: 16, backgroundColor: profileOn ? C.accentSoft : pressed ? C.raised : 'transparent' })}>
      <Row style={{ gap: 11 }}><Avatar name={store.profile.name} uri={store.profile.avatar_url} size={42} /><View style={{ flex: 1 }}><T weight="bold" numberOfLines={1}>{store.profile.name || 'Профіль'}</T><Place city={store.profile.city} /></View></Row>
    </Pressable>
    <CreateSheet open={create} onClose={() => setCreate(false)} />
  </View>;
}
