import React, { useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, View, useWindowDimensions } from 'react-native';
import { C, categoryIcon } from '../theme';
import { Button, CardButton, Empty, Grid, Header, Icon, Page, panel, PillTabs, Place, Rating, Row, Status, T, Thumb } from '../components/UI';
import { neededByLabel } from '../domain/dates';
import { priceLabel, providerLabel, trustLabel } from '../domain/logic';
import { savedTab, type SavedTab } from '../domain/projects';
import type { Listing, Route } from '../domain/types';
import { imageSource } from '../lib/media';
import { useStore } from '../state/AppStore';
import { usePerson } from '../state/search';

const tabs = [['team', 'Бригади'], ['request', 'Замовлення'], ['master', 'Майстри']] as const;
const THUMBS = 4;
const errorText = (e: unknown) => e instanceof Error ? e.message : String(e);

function Photos({ images }: { images: string[] }) {
  if (!images.length) return null;
  const more = images.length - THUMBS;
  return <Row style={{ gap: 5 }}>{images.slice(0, THUMBS).map((uri, i) => <View key={uri + i} style={{ width: 40, height: 40, borderRadius: 9, overflow: 'hidden', backgroundColor: C.raised }}>
    <Image source={imageSource(uri)} resizeMode="cover" style={{ width: 40, height: 40 }} accessibilityIgnoresInvertColors />
    {more > 0 && i === THUMBS - 1 ? <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0D120B99' }}><T weight="bold" style={{ fontSize: 12, color: C.white }}>+{more}</T></View> : null}
  </View>)}</Row>;
}

function SavedCard({ listing, navigate }: { listing: Listing; navigate: (route: Route) => void }) {
  const store = useStore();
  const person = usePerson(listing.owner_id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const narrow = useWindowDimensions().width < 360;
  const request = listing.kind === 'request';
  const own = listing.owner_id === store.profile.id;
  const active = listing.status === 'active';
  const responded = store.offers.some(o => o.request_id === listing.id && o.provider_id === store.profile.id && o.status === 'pending');
  const name = request ? listing.title : listing.team_name || person?.name || 'Майстер';
  const open = () => navigate({ name: 'listing', id: listing.id });
  async function act(action: () => Promise<unknown>) {
    setBusy(true); setError('');
    try { await action(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }
  return <View style={[panel, { padding: 13, gap: 12, marginBottom: 14 }]}>
    <Pressable accessibilityRole="button" accessibilityLabel={request ? listing.title : `${name}. ${listing.title}`} onPress={open} style={({ pressed }) => ({ flexDirection: 'row', gap: 13, opacity: pressed ? 0.75 : 1 })}>
      <Thumb uri={listing.images[0]} icon={categoryIcon(listing.category)} size={narrow ? 84 : 118} height={narrow ? 104 : 132} radius={15} />
      <View style={{ flex: 1, gap: 6 }}>
        <View style={{ paddingRight: 34, gap: 6 }}>
          {!active ? <Status title="Неактивне" tone="plain" icon="eye-off" /> : !request && person ? <Status title={trustLabel(person) || providerLabel(person)} tone={person.trusted ? 'green' : 'plain'} icon={person.trusted ? 'check-circle' : person.provider_type === 'team' ? 'users' : 'user'} /> : null}
          <T weight="bold" numberOfLines={request ? 3 : 2} style={{ fontSize: 16, lineHeight: 21 }}>{name}</T>
        </View>
        {request ? null : <T numberOfLines={2} style={{ fontSize: 12.5, lineHeight: 17, color: C.body }}>{listing.title}</T>}
        <Place city={listing.city} />
        {request ? <>
          <T style={{ fontSize: 13, lineHeight: 19 }}>Бюджет: <T weight="bold" style={{ fontSize: 13, lineHeight: 19 }}>{listing.price === null ? 'договірний' : priceLabel(listing)}</T></T>
          <Row style={{ gap: 5 }}><Icon name="calendar" size={14} color={C.muted} /><T style={{ fontSize: 12.5, lineHeight: 18, color: C.muted }}>{neededByLabel(listing) || new Date(listing.created_at).toLocaleDateString('uk-UA')}</T></Row>
        </> : <><Rating person={person} size={13} full /><Photos images={listing.images.slice(1)} /></>}
      </View>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={`Прибрати з обраного: ${name}`} disabled={busy} hitSlop={8} onPress={() => { void act(() => store.toggleFavorite(listing.id)); }} style={({ pressed }) => ({ position: 'absolute', right: 10, top: 10, width: 36, height: 36, alignItems: 'center', justifyContent: 'center', opacity: busy || pressed ? 0.5 : 1 })}><Icon name="heart" size={24} solid color={C.heart} /></Pressable>
    {request ? <CardButton title={own ? 'Відкрити заявку' : !active ? 'Заявку вже закрито' : responded ? 'Моя пропозиція' : 'Відгукнутися'} disabled={!active && !own} onPress={open} /> : <View style={{ gap: 9 }}>
      <CardButton title="Переглянути профіль" onPress={() => navigate({ name: 'publicProfile', id: listing.owner_id })} />
      {/* Телефон є лише у власника акаунта (сторінка /privacy), тому зв’язок іде через чат. */}
      {!own ? <CardButton title="Написати" icon="message-circle" disabled={busy || !active} onPress={() => { void act(async () => navigate({ name: 'chat', id: await store.openConversation(listing) })); }} /> : null}
    </View>}
    {error ? <T accessibilityRole="alert" style={{ color: C.danger, fontSize: 13 }}>{error}</T> : null}
  </View>;
}

const texts: Record<SavedTab, { title: string; button: string; route: Route }> = {
  team: { title: 'Збережених бригад ще немає', button: 'Знайти бригаду', route: { name: 'search', kind: 'service', provider: 'team' } },
  request: { title: 'Збережених замовлень ще немає', button: 'Знайти роботу', route: { name: 'search', kind: 'request', browse: true } },
  master: { title: 'Збережених майстрів ще немає', button: 'Знайти майстра', route: { name: 'search', kind: 'service', provider: 'master' } },
};
export function FavoritesScreen({ navigate }: { navigate: (route: Route) => void }) {
  const store = useStore();
  const saved = store.listings.filter(l => store.favorites.includes(l.id) && !store.blocked.includes(l.owner_id))
    .map(listing => ({ listing, tab: savedTab(listing, listing.owner_id === store.profile.id ? store.profile : store.profiles.find(p => p.id === listing.owner_id)) }));
  // Спершу відкриваємо вкладку, де щось є.
  const [tab, setTab] = useState<SavedTab>(() => tabs.find(([id]) => saved.some(s => s.tab === id))?.[0] ?? 'team');
  const shown = saved.filter(s => s.tab === tab);
  const text = texts[tab];
  return <Page full>
    <Header title="Обране" center />
    <ScrollView refreshControl={<RefreshControl refreshing={store.syncing} onRefresh={() => { void store.refresh(); }} tintColor={C.accent} />} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 30 }}>
      <View style={{ marginBottom: 18 }}><PillTabs value={tab} options={tabs} onChange={setTab} /></View>
      {shown.length ? <Grid max={2}>{shown.map(({ listing }) => <SavedCard key={listing.id} listing={listing} navigate={navigate} />)}</Grid>
        : <Empty icon="heart" title={text.title} body="Натисніть сердечко на картці послуги або заявки, і вона з’явиться тут." action={<Button title={text.button} icon="search" onPress={() => navigate(text.route)} />} />}
    </ScrollView>
  </Page>;
}
