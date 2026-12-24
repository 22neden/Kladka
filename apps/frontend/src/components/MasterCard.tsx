import React, { useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import { C, categories, shadow } from '../theme';
import { money, plural, priceLabel, providerLabel, yearsLabel } from '../domain/logic';
import { neededByLabel } from '../domain/dates';
import type { Picked } from '../domain/picks';
import { regionOf } from '../domain/places';
import { emptyFilters, toCriteria, type Master } from '../domain/search';
import type { Listing, Route } from '../domain/types';
import { imageSource } from '../lib/media';
import { useStore } from '../state/AppStore';
import { useSearch } from '../state/search';
import { Avatar, Icon, Pill, Rating, Reasons, Row, T, Trusted } from './UI';

const CATEGORIES_SHOWN = 3;
const shortTitle = (id: string) => categories.find(c => c.id === id)?.short ?? '';
const priceOf = (m: Master) => m.price === null ? 'Ціна договірна' : 'від ' + money(m.price, m.unit);
const frame = { backgroundColor: C.card, borderRadius: 24, borderWidth: 1, borderColor: C.line, boxShadow: shadow.soft };

/** A master or a team in the search results. */
export function MasterCard({ master, reasons, onPress }: { master: Master; reasons?: string[]; onPress: () => void }) {
  const { profile: p } = master;
  const facts = [p.experience_years ? `Досвід ${yearsLabel(p.experience_years)}` : '', p.jobs ? `${p.jobs} ${plural(p.jobs, 'замовлення', 'замовлення', 'замовлень')} виконано` : ''].filter(Boolean);
  const hidden = master.categories.length - CATEGORIES_SHOWN;
  return <Pressable accessibilityRole="button" accessibilityLabel={`${p.name}, ${providerLabel(p)}, ${p.city}`} onPress={onPress} style={({ pressed }) => [frame, { padding: 18, gap: 13, marginBottom: 16, opacity: pressed ? 0.85 : 1 }]}>
    <Row style={{ gap: 14, alignItems: 'flex-start' }}>
      <Avatar name={p.name} uri={p.avatar_url} size={56} />
      <View style={{ flex: 1, gap: 3 }}>
        <T weight="bold" numberOfLines={2} style={{ fontSize: 17, lineHeight: 23 }}>{p.name}</T>
        <T style={{ fontSize: 13, lineHeight: 19, color: C.muted }}>{providerLabel(p)} · {p.city}</T>
        <Rating person={p} size={13} full />
        <Trusted person={p} />
      </View>
    </Row>
    {master.photos.length ? <Row style={{ gap: 6 }}>{master.photos.map(uri => <Image key={uri} source={imageSource(uri)} resizeMode="cover" style={{ flex: 1, maxWidth: '50%', height: 92, borderRadius: 12, backgroundColor: C.raised }} />)}</Row> : null}
    <Row style={{ flexWrap: 'wrap', gap: 6 }}>
      {master.categories.slice(0, CATEGORIES_SHOWN).map(id => <View key={id} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 9, backgroundColor: C.raised }}><T weight="medium" style={{ fontSize: 12, lineHeight: 18, color: C.body }}>{shortTitle(id)}</T></View>)}
      {hidden > 0 ? <T style={{ fontSize: 12, color: C.muted }}>і ще {hidden}</T> : null}
      {p.availability === 'busy' ? <Pill lime>Зараз зайнятий</Pill> : null}
    </Row>
    {facts.length ? <T style={{ fontSize: 12, lineHeight: 18, color: C.muted }}>{facts.join(' · ')}</T> : null}
    <Row style={{ justifyContent: 'space-between', gap: 10 }}>
      <T weight="bold" style={{ fontSize: 16, color: C.accent }}>{priceOf(master)}</T>
      <Row style={{ gap: 6 }}>{master.services ? <T style={{ fontSize: 12, color: C.muted }}>{master.services} {plural(master.services, 'послуга', 'послуги', 'послуг')}</T> : null}<Icon name="arrow-up-right" color={C.accent} size={20} /></Row>
    </Row>
    <Reasons list={reasons} />
  </Pressable>;
}

const MINI = 252;
function MiniCard({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [frame, { width: MINI, borderRadius: 20, padding: 15, gap: 9, opacity: pressed ? 0.85 : 1 }]}>{children}</Pressable>;
}
export function MiniMaster({ master, reasons, onPress }: { master: Master; reasons?: string[]; onPress: () => void }) {
  const { profile: p } = master;
  return <MiniCard label={`${p.name}, ${providerLabel(p)}, ${p.city}`} onPress={onPress}>
    <Row style={{ gap: 11 }}>
      <Avatar name={p.name} uri={p.avatar_url} size={44} />
      <View style={{ flex: 1 }}><T weight="bold" numberOfLines={1} style={{ fontSize: 14 }}>{p.name}</T><T numberOfLines={1} style={{ fontSize: 12, lineHeight: 17, color: C.muted }}>{providerLabel(p)} · {p.city}</T></View>
    </Row>
    <Row style={{ justifyContent: 'space-between', gap: 8 }}><T weight="bold" numberOfLines={1} style={{ flexShrink: 1, fontSize: 13, color: C.accent }}>{priceOf(master)}</T><Rating person={p} /></Row>
    <View style={{ flex: 1, justifyContent: 'flex-end' }}><Reasons list={reasons} /></View>
  </MiniCard>;
}
function MiniRequest({ listing, reasons, onPress }: { listing: Listing; reasons?: string[]; onPress: () => void }) {
  return <MiniCard label={listing.title} onPress={onPress}>
    <T numberOfLines={1} style={{ fontSize: 12, lineHeight: 17, color: C.muted }}>{shortTitle(listing.category)} · {listing.city}{listing.needed_by ? ` · ${neededByLabel(listing)}` : listing.urgency === 'urgent' ? ' · Терміново' : ''}</T>
    <T weight="bold" numberOfLines={2} style={{ fontSize: 14, lineHeight: 20 }}>{listing.title}</T>
    <T weight="bold" numberOfLines={1} style={{ fontSize: 13, color: C.accent }}>{priceLabel(listing)}</T>
    <View style={{ flex: 1, justifyContent: 'flex-end' }}><Reasons list={reasons} /></View>
  </MiniCard>;
}

/** A row of recommended people or requests that scrolls sideways. `side` is the page padding it runs through. */
export function PickStrip({ pick, side, navigate, onAll }: { pick: Pick<Picked, 'title' | 'hint' | 'listing_id' | 'result'>; side: number; navigate: (route: Route) => void; onAll?: () => void }) {
  const { items, masters, reasons } = pick.result;
  return <View style={{ marginBottom: 24 }}>
    <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, paddingHorizontal: side, marginBottom: 12 }}>
      <View style={{ flex: 1 }}><T accessibilityRole="header" weight="bold" style={{ fontSize: 17, lineHeight: 23 }}>{pick.title}</T>{pick.hint ? <T numberOfLines={1} style={{ fontSize: 12, lineHeight: 18, color: C.muted }}>{pick.hint}</T> : null}</View>
      {onAll ? <Pressable accessibilityRole="button" accessibilityLabel={`Показати всі: ${pick.title}`} hitSlop={10} onPress={onAll}><T weight="bold" style={{ fontSize: 13, lineHeight: 23, color: C.accent }}>Показати всі</T></Pressable> : null}
    </Row>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10, paddingHorizontal: side, paddingBottom: 6 }}>
      {masters.map(m => <MiniMaster key={m.id} master={m} reasons={reasons[m.id]} onPress={() => navigate({ name: 'publicProfile', id: m.id, request: pick.listing_id })} />)}
      {items.map(l => <MiniRequest key={l.id} listing={l} reasons={reasons[l.id]} onPress={() => navigate({ name: 'listing', id: l.id })} />)}
    </ScrollView>
  </View>;
}

/** Masters for the own request: from its region or, when nobody is there, from the whole country. */
export function SuitableMasters({ request, side, navigate }: { request: Listing; side: number; navigate: (route: Route) => void }) {
  const store = useStore();
  const region = regionOf(request.city);
  const [everywhere, setEverywhere] = useState(!region);
  const city = everywhere ? '' : region;
  const { result, loading } = useSearch(toCriteria('master', { ...emptyFilters, category: request.category, city }), { paused: true, facets: null });
  const masters = result?.masters.filter(m => m.id !== store.profile.id) ?? [];
  if (result && !loading && !masters.length && !everywhere) setEverywhere(true);
  if (!result || !masters.length) return null;
  return <PickStrip pick={{ title: 'Майстри для цієї заявки', hint: city || 'Уся Україна', listing_id: request.id, result: { ...result, masters: masters.slice(0, 8) } }} side={side} navigate={navigate} onAll={() => navigate({ name: 'search', kind: 'master', category: request.category, city })} />;
}
