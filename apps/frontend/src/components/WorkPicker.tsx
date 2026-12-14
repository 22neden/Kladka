import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, categories, categoryTitle, workItems } from '../theme';
import type { CategoryId } from '../domain/types';
import { plural } from '../domain/logic';
import type { Criteria } from '../domain/search';
import { searchWorks, totalWorks, type WorkSelection } from '../domain/works';
import { useCounts } from '../state/search';
import { Button, Field, Icon, Sheet, T, thinScrollbar, type IconName } from './UI';

const worksLabel = (n: number) => `${n} ${plural(n, 'робота', 'роботи', 'робіт')}`;
const findCategory = (id: CategoryId | 'all') => categories.find(c => c.id === id);

// Останні переглянуті види робіт зберігаємо на пристрої.
const RECENT_KEY = 'kladka.recent-works.v1';
const RECENT_LIMIT = 3;
const recent: { ids: CategoryId[]; loaded?: Promise<void> } = { ids: [] };
function loadRecent() {
  recent.loaded ||= AsyncStorage.getItem(RECENT_KEY).then(raw => {
    const saved: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(saved) && !recent.ids.length) recent.ids = categories.filter(c => saved.includes(c.id)).sort((a, b) => saved.indexOf(a.id) - saved.indexOf(b.id)).map(c => c.id).slice(0, RECENT_LIMIT);
  }).catch(() => { /* Без історії список просто починається з усіх видів. */ });
}
function rememberRecent(id: CategoryId) {
  recent.ids = [id, ...recent.ids.filter(other => other !== id)].slice(0, RECENT_LIMIT);
  void AsyncStorage.setItem(RECENT_KEY, JSON.stringify(recent.ids)).catch(() => { /* Історія не критична. */ });
}

function Mark({ checked }: { checked: boolean }) {
  return <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: checked ? 0 : 1.5, borderColor: C.placeholder, backgroundColor: checked ? C.lime : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
    {checked ? <Icon name="check" size={16} color={C.dark} /> : null}
  </View>;
}

function WorkRow({ title, hint, icon, count, checked, role = 'button', onPress }: { title: string; hint?: string; icon?: IconName; count?: number; checked: boolean; role?: 'button' | 'checkbox'; onPress: () => void }) {
  return <Pressable accessibilityRole={role} accessibilityLabel={hint ? `${title}, ${hint}` : title} accessibilityState={role === 'checkbox' ? { checked } : { selected: checked }} aria-checked={role === 'checkbox' ? checked : undefined} onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 58, paddingVertical: 9, paddingHorizontal: 22, backgroundColor: pressed ? C.raised : 'transparent' })}>
    {icon ? <View style={{ width: 24, alignItems: 'center' }}><Icon name={icon} size={22} color={checked ? C.accent : C.muted} /></View> : null}
    <View style={{ flex: 1 }}>
      <T weight={checked ? 'bold' : 'medium'} style={{ fontSize: 15, lineHeight: 21 }}>{title}</T>
      {hint ? <T style={{ fontSize: 12, lineHeight: 17, color: checked ? C.accent : C.muted }}>{hint}</T> : null}
    </View>
    {count ? <T style={{ fontSize: 12, color: C.muted }}>{count}</T> : null}
    <Mark checked={checked} />
  </Pressable>;
}

const SectionLabel = ({ children }: { children: string }) => <T accessibilityRole="header" weight="bold" style={{ fontSize: 15, paddingHorizontal: 22, paddingTop: 8, paddingBottom: 4 }}>{children}</T>;

/** Closed state of the picker: shows the current choice and opens the sheet. */
export function WorkField({ value, emptyTitle, noWorks, onPress }: { value: WorkSelection; emptyTitle: string; noWorks: string; onPress: () => void }) {
  const category = findCategory(value.category);
  const hint = !category ? `${categories.length} видів · ${worksLabel(totalWorks)}` : value.works.length === 1 ? value.works[0] : value.works.length ? `Обрано ${worksLabel(value.works.length)}` : noWorks;
  return <Pressable accessibilityRole="button" accessibilityLabel="Обрати перелік робіт" accessibilityValue={{ text: `${category?.title ?? emptyTitle}, ${hint}` }} onPress={onPress} style={({ pressed }) => ({ minHeight: 64, borderRadius: 16, borderWidth: 1, borderColor: category ? C.accentLine : C.line, backgroundColor: pressed ? C.raised : C.card, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 })}>
    <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: category ? C.accentSoft : C.raised, alignItems: 'center', justifyContent: 'center' }}><Icon name={category?.icon ?? 'list'} size={19} color={category ? C.accent : C.muted} /></View>
    <View style={{ flex: 1 }}>
      <T weight="bold" style={{ fontSize: 14, lineHeight: 20 }}>{category?.title ?? emptyTitle}</T>
      <T numberOfLines={1} style={{ fontSize: 12, lineHeight: 17, color: C.muted }}>{hint}</T>
    </View>
    <Icon name="chevron-right" size={18} color={C.muted} />
  </Pressable>;
}

/**
 * Two-step sheet: a kind of work, then the works inside it. Nothing changes outside until the bottom button is pressed.
 * With `searchFor` it is a filter: no ticked works means any work, and every row shows how many results it has.
 * Without it, a listing form that needs a kind of work.
 */
export function WorksModal({ open, onClose, value, onChange, searchFor, submitLabel }: {
  open: boolean; onClose: () => void; value: WorkSelection; onChange: (value: WorkSelection) => void; searchFor?: (value: WorkSelection) => Criteria; submitLabel: (value: WorkSelection, found?: number) => string;
}) {
  const insets = useSafeAreaInsets();
  const [wasOpen, setWasOpen] = useState(false);
  const [category, setCategory] = useState(value.category);
  // Вибір пам'ятаємо окремо для кожного виду, щоб перегляд сусіднього розділу нічого не стирав.
  const [picked, setPicked] = useState<Partial<Record<CategoryId, string[]>>>({});
  const [inside, setInside] = useState(false);
  const [query, setQuery] = useState('');
  const [recentIds, setRecentIds] = useState<CategoryId[]>([]);
  useEffect(loadRecent, []);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setCategory(value.category);
      setPicked(value.category === 'all' ? {} : { [value.category]: value.works });
      setInside(false); setQuery(''); setRecentIds(recent.ids);
    }
  }

  const search = query.trim();
  const found = useMemo(() => searchWorks(search), [search]);
  const current = findCategory(category);
  const works = (current && picked[current.id]) || [];
  const selection: WorkSelection = { category, works };
  const allowAll = Boolean(searchFor);
  const counted = useCounts(open && searchFor ? searchFor(selection) : null, ['category', 'work']);
  const counts = { ...counted?.facets.category, ...counted?.facets.work };
  // Роботи зі старих оголошень, яких немає в довіднику, теж показуємо, щоб їх можна було зняти.
  const items = current ? [...workItems[current.id], ...(value.category === current.id ? value.works.filter(w => !workItems[current.id].includes(w)) : [])] : [];
  const everything = allowAll ? !works.length : items.every(item => works.includes(item));

  function enter(id: CategoryId, work?: string) {
    setCategory(id);
    if (work) setPicked(p => p[id]?.includes(work) ? p : { ...p, [id]: [...(p[id] || []), work] });
    rememberRecent(id);
    setInside(true);
  }
  const setWorks = (next: string[]) => { if (current) setPicked(p => ({ ...p, [current.id]: next })); };
  const categoryRow = (id: CategoryId) => {
    const c = findCategory(id)!;
    const total = workItems[id].length;
    const active = id === category;
    return <WorkRow key={id} title={c.title} icon={c.icon} hint={active && works.length ? `Обрано ${works.length} з ${Math.max(total, items.length)}` : worksLabel(total)} count={counts[id]} checked={active} onPress={() => enter(id)} />;
  };
  const listStyle = { paddingTop: 4, paddingBottom: 20 };

  return <Sheet title={inside && current ? current.short : 'Перелік робіт'} open={open} onClose={onClose} onBack={inside ? () => setInside(false) : undefined} fill>
    {/* Список розділів лише ховаємо, щоб після повернення лишалася та сама прокрутка. */}
    <View style={{ flex: 1, display: inside ? 'none' : 'flex' }}>
      <View style={{ paddingHorizontal: 22, paddingTop: 4 }}>
        <Field accessibilityLabel="Пошук робіт" value={query} onChangeText={setQuery} placeholder="Пошук робіт" maxLength={80} autoCorrect={false} returnKeyType="search" style={{ paddingLeft: 42, paddingRight: 42, marginBottom: -8 }} />
        <View style={{ position: 'absolute', left: 37, top: 22 }} pointerEvents="none"><Icon name="search" color={C.muted} size={17} /></View>
        {query ? <Pressable accessibilityRole="button" accessibilityLabel="Очистити пошук робіт" hitSlop={14} onPress={() => setQuery('')} style={{ position: 'absolute', right: 37, top: 22 }}><Icon name="x" color={C.muted} size={17} /></Pressable> : null}
      </View>
      <ScrollView style={[{ flex: 1 }, thinScrollbar]} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets contentContainerStyle={listStyle}>
        {search ? <>
          {found.map(({ category: id, work }) => work
            ? <WorkRow key={id + work} title={work} hint={categoryTitle(id)} icon={findCategory(id)!.icon} count={counts[work]} checked={id === category && works.includes(work)} onPress={() => enter(id, work)} />
            : categoryRow(id))}
          {!found.length ? <T style={{ color: C.muted, paddingHorizontal: 22, paddingTop: 12 }}>Таких робіт у переліку немає. Спробуйте інше слово, наприклад «плитка» або «розетка».</T> : null}
        </> : <>
          {allowAll ? <WorkRow title="Усі види робіт" icon="compass" hint={`${categories.length} видів · ${worksLabel(totalWorks)}`} count={counts.all} checked={category === 'all'} onPress={() => setCategory('all')} /> : null}
          {recentIds.length ? <><SectionLabel>Переглянуті</SectionLabel>{recentIds.map(categoryRow)}</> : null}
          <SectionLabel>Види робіт</SectionLabel>
          {categories.map(c => categoryRow(c.id))}
        </>}
      </ScrollView>
    </View>
    {inside && current ? <ScrollView key={current.id} style={[{ flex: 1 }, thinScrollbar]} contentContainerStyle={listStyle}>
      <T style={{ color: C.muted, fontSize: 13, paddingHorizontal: 22, paddingBottom: 8 }}>{current.title}</T>
      <WorkRow role="checkbox" title="Усі роботи розділу" count={counts[current.id]} checked={everything} onPress={() => setWorks(allowAll || everything ? [] : items)} />
      <View style={{ height: 1, backgroundColor: C.line, marginHorizontal: 22, marginVertical: 4 }} />
      {items.map(item => <WorkRow key={item} role="checkbox" title={item} count={counts[item]} checked={works.includes(item)} onPress={() => setWorks(works.includes(item) ? works.filter(w => w !== item) : [...works, item])} />)}
    </ScrollView> : null}
    <View style={{ paddingHorizontal: 22, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 18), borderTopWidth: 1, borderColor: C.line }}>
      <Button testID="works-submit" title={submitLabel(selection, counted?.total)} disabled={!allowAll && category === 'all'} onPress={() => { onChange(selection); onClose(); }} />
    </View>
  </Sheet>;
}
