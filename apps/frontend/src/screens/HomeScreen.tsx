import React, { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, TextInput, View } from 'react-native';
import { C, categories, fonts, shadow } from '../theme';
import { Button, ChoiceModal, Empty, Grid, Icon, Page, panel, Place, Rating, Row, Status, T, Thumb, type IconName } from '../components/UI';
import { emptyFilters, toCriteria, type Master } from '../domain/search';
import { useWide } from '../lib/layout';
import { providerLabel, trustLabel } from '../domain/logic';
import type { CategoryId, ProviderType, Route } from '../domain/types';
import { useStore } from '../state/AppStore';
import { useSearch } from '../state/search';
import { CitySheet } from './CatalogScreen';

const SIDE = 20;
const SHOWN = 5, SHOWN_WIDE = 6;
type Navigate = (route: Route) => void;
// «Ремонт» — це слово для пошуку: окремого виду робіт із такою назвою в довіднику немає.
const popular: { title: string; icon: IconName; category?: CategoryId; query?: string }[] = [
  { title: 'Ремонт', icon: 'home', query: 'ремонт' },
  { title: 'Електрика', icon: 'zap', category: 'electric' },
  { title: 'Сантехніка', icon: 'tap', category: 'plumbing' },
  { title: 'Оздоблення', icon: 'roller', category: 'painting' },
];

function Section({ title, label, onAll }: { title: string; label: string; onAll: () => void }) {
  return <Row style={{ justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
    <T accessibilityRole="header" weight="bold" style={{ flex: 1, fontSize: 18, lineHeight: 25 }}>{title}</T>
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={12} onPress={onAll} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 5, opacity: pressed ? 0.6 : 1 })}><T weight="bold" style={{ fontSize: 14, color: C.accent }}>Всі</T><Icon name="arrow-right" size={17} color={C.accent} /></Pressable>
  </Row>;
}

function WayCard({ title, hint, icon, primary = false, onPress }: { title: string; hint: string; icon: IconName; primary?: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${hint}`} onPress={onPress} style={({ pressed }) => [panel, { flex: 1, minHeight: 138, padding: 15, justifyContent: 'space-between', gap: 12, opacity: pressed ? 0.85 : 1 }, primary && { backgroundColor: C.lime, borderColor: C.lime, boxShadow: shadow.glow }]}>
    <Icon name={icon} size={32} solid={primary} color={primary ? C.dark : C.accent} />
    <View style={{ gap: 5 }}>
      <Row style={{ gap: 6 }}><T weight="display" style={{ flex: 1, fontSize: 18, lineHeight: 22, color: primary ? C.dark : C.text }}>{title}</T><Icon name="chevron-right" size={20} color={primary ? C.dark : C.text} /></Row>
      <T style={{ fontSize: 12, lineHeight: 17, color: primary ? C.dark : C.muted }}>{hint}</T>
    </View>
  </Pressable>;
}

function TeamCard({ master, onPress }: { master: Master; onPress: () => void }) {
  const { profile: p } = master;
  const team = p.provider_type === 'team';
  return <Pressable accessibilityRole="button" accessibilityLabel={`${p.name}, ${providerLabel(p)}, ${p.city}`} onPress={onPress} style={({ pressed }) => [panel, { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 11, marginBottom: 12, opacity: pressed ? 0.85 : 1 }]}>
    <Thumb uri={master.photos[0] ?? p.avatar_url} icon={team ? 'users' : 'user'} size={104} />
    <View style={{ flex: 1, gap: 5 }}>
      <Status title={trustLabel(p) || providerLabel(p)} tone={p.trusted ? 'green' : 'plain'} icon={p.trusted ? 'check-circle' : team ? 'users' : 'user'} />
      <T weight="bold" numberOfLines={2} style={{ fontSize: 17, lineHeight: 22 }}>{p.name}</T>
      <Place city={p.city} />
      {p.reviews ? <Rating person={p} size={13} full /> : <T style={{ fontSize: 12.5, lineHeight: 18, color: C.muted }}>Відгуків ще немає</T>}
    </View>
    <Icon name="chevron-right" size={20} color={C.muted} />
  </Pressable>;
}

/** Teams from the chosen place; when there are none — from the whole country, then any masters. The heading says which. */
function Recommended({ city, navigate }: { city: string; navigate: Navigate }) {
  const store = useStore();
  const wide = useWide();
  const [step, setStep] = useState(0);
  const attempts: { provider: ProviderType | 'any'; city: string }[] = [...(city ? [{ provider: 'team' as const, city }] : []), { provider: 'team', city: '' }, { provider: 'any', city: '' }];
  const now = attempts[step];
  const { result, loading, error, reload } = useSearch(toCriteria('master', { ...emptyFilters, ...now }), { facets: null });
  const masters = result?.masters.filter(m => m.id !== store.profile.id) ?? [];
  const nothing = Boolean(result) && !loading && !masters.length;
  if (nothing && step < attempts.length - 1) setStep(step + 1);
  const teams = now.provider === 'team';
  return <View>
    <Section title={teams ? 'Рекомендовані бригади' : 'Рекомендовані майстри'} label={teams ? 'Усі бригади' : 'Усі майстри'} onAll={() => navigate({ name: 'search', kind: 'master', city: now.city, provider: teams ? 'team' : undefined, browse: !teams })} />
    {masters.length && !loading && city && !now.city ? <T style={{ fontSize: 12.5, lineHeight: 18, color: C.muted, marginTop: -6, marginBottom: 12 }}>{city}: бригад поки немає. Показуємо з усієї України.</T> : null}
    {masters.length && !loading ? <Grid>{masters.slice(0, wide ? SHOWN_WIDE : SHOWN).map(m => <TeamCard key={m.id} master={m} onPress={() => navigate({ name: 'publicProfile', id: m.id })} />)}</Grid>
      : error ? <Empty icon="wifi-off" title="Не вдалося завантажити" body={error} action={<Button title="Спробувати ще раз" icon="refresh-cw" onPress={() => { void reload(); }} />} />
      : nothing && step === attempts.length - 1 ? <Empty icon="users" title="Бригад ще немає" body="Опишіть задачу в заявці, і майстри самі надішлють свої ціни." action={<Button title="Створити заявку" icon="plus" onPress={() => navigate({ name: 'edit', kind: 'request' })} />} />
      : <View accessibilityLabel="Завантажуємо бригади" style={{ paddingVertical: 48 }}><ActivityIndicator color={C.accent} /></View>}
  </View>;
}

export function HomeScreen({ navigate }: { navigate: Navigate }) {
  const store = useStore();
  const wide = useWide();
  // Поки людина не обрала місто тут, діє місто з профілю.
  const [chosen, setChosen] = useState<string | null>(null);
  const city = chosen ?? store.profile.city.trim();
  const [query, setQuery] = useState('');
  const [sheet, setSheet] = useState<'city' | 'works' | null>(null);
  const [pulls, setPulls] = useState(0);
  const [pulling, setPulling] = useState(false);
  const typed = query.trim();
  const search = () => navigate({ name: 'search', kind: 'service', city, query: typed, browse: !typed });
  async function refresh() {
    setPulling(true);
    try { await store.refresh(); setPulls(n => n + 1); } finally { setPulling(false); }
  }
  return <Page full>
    <ScrollView keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={pulling} onRefresh={() => { void refresh(); }} tintColor={C.accent} colors={[C.accent]} />} contentContainerStyle={{ paddingHorizontal: SIDE, paddingTop: 14, paddingBottom: 26 }}>
      <Row style={{ justifyContent: 'space-between', gap: 12, minHeight: 44, marginBottom: 14 }}>
        {wide ? <View /> : <T weight="display" style={{ fontSize: 23, lineHeight: 30, letterSpacing: 0.4, color: C.accent }}>KLADKA</T>}
        <Pressable accessibilityRole="button" accessibilityLabel={`Обрати місто. Зараз: ${city || 'Уся Україна'}`} hitSlop={6} onPress={() => setSheet('city')} style={({ pressed }) => ({ flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, opacity: pressed ? 0.6 : 1 })}>
          <Icon name="map-pin" size={18} color={C.accent} /><T weight="medium" numberOfLines={1} style={{ flexShrink: 1, fontSize: 14 }}>{city || 'Уся Україна'}</T><Icon name="chevron-down" size={16} color={C.muted} />
        </Pressable>
      </Row>
      <View style={wide ? { flexDirection: 'row', alignItems: 'center', gap: 40, marginBottom: 14 } : null}>
      <View style={wide ? { flex: 1 } : null}>
      <T accessibilityRole="header" weight="display" style={{ fontSize: wide ? 42 : 30, lineHeight: wide ? 50 : 37, letterSpacing: -0.9, marginBottom: 10 }}>Будуйте з тими,{'\n'}кому довіряють.</T>
      <T style={{ fontSize: 15, lineHeight: 22, color: C.muted, marginBottom: 18 }}>Знаходьте майстрів, бригади та реальні будівельні замовлення.</T>

      <View style={[panel, { flexDirection: 'row', alignItems: 'center', paddingLeft: 15, paddingRight: 6, minHeight: 54, marginBottom: 16 }]}>
        <Icon name="search" size={20} color={C.muted} />
        <TextInput accessibilityLabel="Що шукаєте?" placeholder="Що шукаєте?" placeholderTextColor={C.placeholder} selectionColor={C.accent} value={query} onChangeText={setQuery} onSubmitEditing={search} returnKeyType="search" maxLength={100} style={{ flex: 1, minWidth: 0, minHeight: 50, paddingHorizontal: 11, fontFamily: fonts.regular, fontSize: 16, color: C.text }} />
        {typed ? <Pressable accessibilityRole="button" accessibilityLabel="Знайти" onPress={search} style={({ pressed }) => ({ width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: C.lime, opacity: pressed ? 0.8 : 1 })}><Icon name="arrow-right" size={20} color={C.dark} /></Pressable> : null}
      </View>
      </View>
      <View style={wide ? { flex: 1 } : null}>
      <Row style={{ gap: 12, alignItems: 'stretch', marginBottom: 26 }}>
        <WayCard primary title={'Знайти\nбригаду'} hint="Майстри та послуги" icon="users" onPress={() => navigate({ name: 'search', kind: 'master', city, browse: true })} />
        <WayCard title={'Знайти\nроботу'} hint="Замовлення клієнтів" icon="briefcase" onPress={() => navigate({ name: 'search', kind: 'request', city, browse: true })} />
      </Row>
      </View>
      </View>

      <Section title="Популярні напрямки" label="Усі напрямки" onAll={() => setSheet('works')} />
      <Row style={{ gap: 9, alignItems: 'stretch', marginBottom: 26 }}>
        {popular.map(p => <Pressable key={p.title} accessibilityRole="button" accessibilityLabel={p.title} onPress={() => navigate({ name: 'search', kind: 'service', city, category: p.category, query: p.query })} style={({ pressed }) => [panel, { flex: 1, minHeight: 88, borderRadius: 17, paddingHorizontal: 2, alignItems: 'center', justifyContent: 'center', gap: 9, opacity: pressed ? 0.8 : 1 }]}>
          <Icon name={p.icon} size={28} color={C.accent} /><T weight="medium" numberOfLines={1} style={{ fontSize: 11.5, lineHeight: 16 }}>{p.title}</T>
        </Pressable>)}
      </Row>

      <Recommended key={`${city}|${pulls}`} city={city} navigate={navigate} />
      {!store.remote ? <T style={{ fontSize: 11, color: C.muted, marginTop: 6 }}>Локальна версія · приклади та ваші записи</T> : null}
    </ScrollView>

    <CitySheet open={sheet === 'city'} onClose={() => setSheet(null)} criteria={toCriteria('service', { ...emptyFilters, city })} onChange={next => { setChosen(next); setSheet(null); }} />
    <ChoiceModal title="Усі напрямки" open={sheet === 'works'} onClose={() => setSheet(null)}>
      {categories.map(c => <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={c.title} onPress={() => { setSheet(null); navigate({ name: 'search', kind: 'service', city, category: c.id }); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 56, paddingHorizontal: 8, borderRadius: 14, backgroundColor: pressed ? C.raised : 'transparent' })}>
        <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={c.icon} size={21} color={C.accent} /></View><T weight="medium" style={{ flex: 1 }}>{c.title}</T><Icon name="chevron-right" size={18} color={C.muted} />
      </Pressable>)}
    </ChoiceModal>
  </Page>;
}
