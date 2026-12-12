import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { C, categories, workItems } from '../theme';
import { Button, Chip, ChoiceModal, Empty, Field, Icon, ListingCard, Notice, Page, RoundButton, Row, T } from '../components/UI';
import { LocationPicker } from '../components/LocationPicker';
import { EXPERIENCED_YEARS, emptyFilters, filterListings, type Extra, type Filters } from '../domain/logic';
import type { ListingKind, Route } from '../domain/types';
import { useStore } from '../state/AppStore';

const SIDE = 22;

const popularQueries = ['Ремонт квартири', 'Електрика', 'Сантехніка', 'Плитка', 'Фарбування'];

const urgencyOptions = [['any', 'Будь-коли'], ['urgent', 'Терміново'], ['week', 'До тижня'], ['month', 'До місяця']] as const;

const WORKS_PREVIEW = 6;
function extraOptions(service: boolean): [Extra, string][] {
  return service
    ? [['photos', 'Є фото робіт'], ['priced', 'Вказана ціна'], ['fresh', 'Опубліковано за тиждень'], ['available', 'Майстер зараз вільний'], ['experienced', `Досвід від ${EXPERIENCED_YEARS} років`]]
    : [['photos', 'Є фото об’єкта'], ['priced', 'Вказаний бюджет'], ['fresh', 'Опубліковано за тиждень']];
}
const extraLabel = (service: boolean, extra: Extra) => extraOptions(service).find(([value]) => value === extra)?.[1] ?? extra;
const toggle = <V,>(list: V[], value: V) => list.includes(value) ? list.filter(v => v !== value) : [...list, value];

// Пам'ять на час сесії: фільтри не зникають, коли користувач відкрив оголошення і повернувся.
const savedFilters: Partial<Record<ListingKind, Filters>> = {};
let savedCity = '';

const restoreFilters = (kind: ListingKind, city: string): Filters => ({ ...(savedFilters[kind] ?? emptyFilters), city });

function plural(n: number, one: string, few: string, many: string) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

const resultsLabel = (n: number) => `${n} ${plural(n, 'результат', 'результати', 'результатів')}`;

// Якщо "від" більше за "до", міняємо значення місцями.
function normalizePrices(f: Filters): Filters {
  const swapped = Boolean(f.minPrice && f.maxPrice && Number(f.minPrice) > Number(f.maxPrice));
  return swapped ? { ...f, minPrice: f.maxPrice, maxPrice: f.minPrice } : f;
}

function priceLabel({ minPrice, maxPrice }: Filters) {
  if (minPrice && maxPrice) return `${minPrice}–${maxPrice} ₴`;
  return minPrice ? `від ${minPrice} ₴` : `до ${maxPrice} ₴`;
}

function useDebounced<V>(value: V, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

function CheckRow({ label, checked, count, onPress }: { label: string; checked: boolean; count?: number; onPress: () => void }) {
  return <Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked }} aria-checked={checked} onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, opacity: pressed ? 0.7 : 1 })}>
    <View style={{ width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, borderColor: checked ? C.lime : C.line, backgroundColor: checked ? C.lime : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{checked ? <Icon name="check" size={14} color={C.dark} /> : null}</View>
    <T style={{ flex: 1, fontSize: 13, lineHeight: 19, color: checked ? C.text : C.body }}>{label}</T>
    {count !== undefined ? <T style={{ fontSize: 11, color: C.muted }}>{count}</T> : null}
  </Pressable>;
}

function SheetTitle({ title, action }: { title: string; action?: React.ReactNode }) {
  return <Row style={{ justifyContent: 'space-between', marginBottom: 12, marginTop: 6, gap: 10 }}><T weight="bold" style={{ fontSize: 16 }}>{title}</T>{action}</Row>;
}

function CategoryTile({ title, label, icon, active, count, onPress }: {
  title: string;
  label: string;
  icon: React.ComponentProps<typeof Icon>['name'];
  active: boolean;
  count: number;
  onPress: () => void;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${resultsLabel(count)}`} accessibilityState={{ selected: active }} onPress={onPress} style={({ pressed }) => ({ alignItems: 'center', gap: 9, width: 66, opacity: pressed ? 0.7 : count || active ? 1 : 0.45 })}>
    <View style={{ width: 56, height: 56, borderRadius: 19, backgroundColor: active ? C.lime : C.card, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={23} color={active ? C.dark : C.muted} />
    </View>
    <T weight="medium" numberOfLines={1} style={{ fontSize: 10, color: active ? C.text : C.muted }}>{title}</T>
    <T style={{ fontSize: 9, color: C.muted, marginTop: -6 }}>{count}</T>
  </Pressable>;
}

export function CatalogScreen({ kind, navigate }: { kind: ListingKind; navigate: (route: Route) => void }) {
  const store = useStore();
  const [activeKind, setActiveKind] = useState<ListingKind>(kind);
  const [propKind, setPropKind] = useState<ListingKind>(kind);
  const [filters, setFilters] = useState<Filters>(() => restoreFilters(kind, savedCity));
  const [draft, setDraft] = useState<Filters>({ ...emptyFilters });
  const [filterOpen, setFilterOpen] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);
  const [draftCityOpen, setDraftCityOpen] = useState(false);
  const [showTop, setShowTop] = useState(false);
  const [allWorks, setAllWorks] = useState(false);
  const listRef = useRef<FlatList>(null);

  // Екран реагує, якщо навігація передала інший kind.
  if (kind !== propKind) {
    setPropKind(kind);
    setActiveKind(kind);
    setFilters(restoreFilters(kind, filters.city));
  }

  useEffect(() => {
    savedFilters[activeKind] = filters;
    savedCity = filters.city;
  }, [activeKind, filters]);

  // Пошук фільтрує після паузи в наборі, а не на кожну літеру.
  const debouncedQuery = useDebounced(filters.query, 250);
  const applied = useMemo<Filters>(() => ({ ...filters, query: filters.query ? debouncedQuery : '' }), [filters, debouncedQuery]);

  const listings = useMemo(() => filterListings(store.listings, activeKind, applied, store.blocked, store.profiles), [store.listings, store.blocked, store.profiles, activeKind, applied]);

  const categoryCounts = useMemo(() => {
    const count = (category: Filters['category']) => filterListings(store.listings, activeKind, { ...applied, category, workItems: category === applied.category ? applied.workItems : [] }, store.blocked, store.profiles).length;
    return new Map<Filters['category'], number>([['all', count('all')], ...categories.map(c => [c.id, count(c.id)] as [Filters['category'], number])]);
  }, [store.listings, store.blocked, store.profiles, activeKind, applied]);

  // Скільки знайдеться з чернеткою фільтрів, ще до натискання кнопки.
  const draftCount = useMemo(() => filterOpen ? filterListings(store.listings, activeKind, normalizePrices(draft), store.blocked, store.profiles).length : 0, [filterOpen, store.listings, store.blocked, store.profiles, activeKind, draft]);

  // Скільки оголошень містить кожну роботу з переліку (з рештою чернетки фільтрів).
  const workCounts = useMemo(() => {
    if (!filterOpen || draft.category === 'all') return new Map<string, number>();
    const base = filterListings(store.listings, activeKind, { ...normalizePrices(draft), workItems: [] }, store.blocked, store.profiles);
    return new Map((workItems[draft.category] || []).map(item => [item, base.filter(l => l.work_items?.includes(item)).length]));
  }, [filterOpen, store.listings, store.blocked, store.profiles, activeKind, draft]);

  // Міста оголошень для лічильників біля районів та областей (решта фільтрів уже врахована).
  const placeCities = useMemo(() => cityOpen || filterOpen ? filterListings(store.listings, activeKind, { ...normalizePrices(filterOpen ? draft : applied), city: '' }, store.blocked, store.profiles).map(l => l.city) : [], [cityOpen, filterOpen, store.listings, store.blocked, store.profiles, activeKind, draft, applied]);

  // Скільки знайдеться, якщо прибрати місто (для порожнього стану).
  const countEverywhere = useMemo(() => applied.city && !listings.length ? filterListings(store.listings, activeKind, { ...applied, city: '' }, store.blocked, store.profiles).length : 0, [applied, listings.length, store.listings, store.blocked, store.profiles, activeKind]);

  const service = activeKind === 'service';
  const hasPrice = Boolean(filters.minPrice || filters.maxPrice);
  const filtered = Boolean(filters.city || hasPrice || filters.urgency !== 'any' || filters.category !== 'all' || filters.query || filters.workItems.length || filters.extras.length);
  const modalFilterCount = [hasPrice, filters.urgency !== 'any', filters.sort !== 'newest', filters.workItems.length > 0, filters.extras.length > 0].filter(Boolean).length;
  const draftWorks = draft.category === 'all' ? [] : workItems[draft.category] || [];
  const shownWorks = allWorks ? draftWorks : draftWorks.slice(0, WORKS_PREVIEW);
  const category = categories.find(c => c.id === filters.category);
  const draftSwapped = normalizePrices(draft) !== draft;

  const patch = (changes: Partial<Filters>) => setFilters(f => ({ ...f, ...changes }));
  // Перелік робіт залежить від виду робіт, тож зміна категорії скидає відмічені роботи.
  const setCategory = (category: Filters['category']) => patch({ category, workItems: [] });
  const patchDraft = (changes: Partial<Filters>) => setDraft(f => ({ ...f, ...changes }));
  const reset = () => setFilters({ ...emptyFilters });
  const create = () => navigate({ name: 'edit', kind: activeKind });
  const scrollToTop = () => listRef.current?.scrollToOffset({ offset: 0, animated: true });

  function switchKind(next: ListingKind) {
    if (next === activeKind) return;
    setActiveKind(next);
    setFilters(restoreFilters(next, filters.city));
  }

  function openFilter() {
    setDraft({ ...filters });
    setAllWorks(false);
    setDraftCityOpen(false);
    setFilterOpen(true);
  }

  const closeCity = () => setCityOpen(false);

  function chooseCity(city: string) {
    patch({ city });
    closeCity();
  }

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    setShowTop(e.nativeEvent.contentOffset.y > 600);
  }

  // Саме елемент, а не компонент: інакше поле пошуку губить фокус під час набору.
  const header = <View>
    <Row style={{ paddingHorizontal: SIDE, paddingTop: 16, paddingBottom: 28, justifyContent: 'space-between' }}>
      <Row style={{ gap: 9 }}>
        <View style={{ width: 33, height: 33, backgroundColor: C.lime, borderRadius: 10, justifyContent: 'center', alignItems: 'center' }}><Icon name="layers" color={C.dark} size={18} /></View>
        <T weight="display" style={{ fontSize: 10, lineHeight: 14, letterSpacing: 0.4 }}>KLADKA.UA</T>
      </Row>
      <Pressable accessibilityRole="button" accessibilityLabel="Обрати місто" onPress={() => setCityOpen(true)} style={{ backgroundColor: C.card, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name="map-pin" size={13} color={C.accent} />
        <T weight="medium" numberOfLines={1} style={{ fontSize: 11, maxWidth: 150 }}>{filters.city || 'Уся Україна'}</T>
        <Icon name="chevron-down" size={13} color={C.muted} />
      </Pressable>
    </Row>

    <View style={{ paddingHorizontal: SIDE }}>
      <T weight="bold" style={{ fontSize: 10, letterSpacing: 2, color: C.accent, marginBottom: 10 }}>KLADKA MARKET · БУДІВНИЦТВО</T>
      <T weight="display" style={{ fontSize: 35, lineHeight: 42, letterSpacing: -1.3, marginBottom: 12 }}>{service ? 'Знайдіть.\nПорівняйте.\nЗробіть.' : 'Потрібен майстер?\nОпишіть задачу.'}</T>
      <T style={{ color: C.muted, fontSize: 13, lineHeight: 21, marginBottom: 18 }}>{service ? 'Послуги, бригади та рішення для вашого простору.' : 'Реальні будівельні заявки від людей по всій Україні.'}</T>
      <Row style={{ gap: 8, marginBottom: 18, flexWrap: 'wrap' }}>
        <Chip title="Послуги майстрів" active={service} icon="tool" onPress={() => switchKind('service')} />
        <Chip title="Заявки на роботи" active={!service} icon="layers" onPress={() => switchKind('request')} />
      </Row>
      <View style={{ marginBottom: 14 }}>
        <View style={{ position: 'relative' }}>
          <Field accessibilityLabel="Пошук оголошень" placeholder={service ? 'Який майстер вам потрібен?' : 'Знайти роботи…'} value={filters.query} onChangeText={query => patch({ query })} returnKeyType="search" style={{ paddingLeft: 42, paddingRight: 42, marginBottom: -18 }} />
          <View style={{ position: 'absolute', left: 15, top: 18 }} pointerEvents="none"><Icon name="search" color={C.muted} size={17} /></View>
          {filters.query ? <Pressable accessibilityRole="button" accessibilityLabel="Очистити пошук" hitSlop={14} onPress={() => patch({ query: '' })} style={{ position: 'absolute', right: 15, top: 18 }}><Icon name="x" color={C.muted} size={17} /></Pressable> : null}
        </View>
        <Row style={{ gap: 8, marginTop: 8 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ gap: 8 }}>
            {popularQueries.map(query => <Chip key={query} title={query} active={filters.query === query} onPress={() => patch({ query: filters.query === query ? '' : query })} />)}
          </ScrollView>
          <View>
            <RoundButton icon="sliders" label="Фільтри" active={modalFilterCount > 0} onPress={openFilter} />
            {modalFilterCount ? <View pointerEvents="none" style={{ position: 'absolute', right: -3, top: -3, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: C.text, alignItems: 'center', justifyContent: 'center' }}><T weight="bold" style={{ fontSize: 9, color: C.dark }}>{modalFilterCount}</T></View> : null}
          </View>
        </Row>
      </View>
    </View>

    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: SIDE, gap: 15, paddingBottom: 23 }}>
      <CategoryTile title={service ? 'Усі послуги' : 'Усі роботи'} label={service ? 'Усі послуги' : 'Усі роботи'} icon="compass" active={filters.category === 'all'} count={categoryCounts.get('all') ?? 0} onPress={() => setCategory('all')} />
      {categories.map(cat => <CategoryTile key={cat.id} title={cat.short} label={cat.title} icon={cat.icon} active={filters.category === cat.id} count={categoryCounts.get(cat.id) ?? 0} onPress={() => setCategory(filters.category === cat.id ? 'all' : cat.id)} />)}
    </ScrollView>

    <View style={{ paddingHorizontal: SIDE }}>
      {!store.remote ? <Row style={{ gap: 7, marginBottom: 22 }}><View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: C.lime }} /><T style={{ fontSize: 10, color: C.muted }}>Локальна версія · приклади та ваші записи</T></Row> : null}
      <Row style={{ justifyContent: 'space-between', marginBottom: 18, gap: 10 }}>
        <T weight="bold" style={{ fontSize: 19, flexShrink: 1 }}>{service ? 'Послуги та майстри' : 'Заявки на будівництво'}</T>
        <T style={{ fontSize: 11, color: C.muted }}>{resultsLabel(listings.length)}</T>
      </Row>
      {filtered || filters.sort !== 'newest' ? <Row style={{ gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
        {filters.city ? <Chip title={filters.city + ' ×'} active onPress={() => patch({ city: '' })} /> : null}
        {category ? <Chip title={category.short + ' ×'} active onPress={() => setCategory('all')} /> : null}
        {filters.workItems.length ? <Chip title={(filters.workItems.length === 1 ? filters.workItems[0] : `Роботи: ${filters.workItems.length}`) + ' ×'} active onPress={() => patch({ workItems: [] })} /> : null}
        {filters.query ? <Chip title={`«${filters.query}» ×`} active onPress={() => patch({ query: '' })} /> : null}
        {hasPrice ? <Chip title={priceLabel(filters) + ' ×'} active onPress={() => patch({ minPrice: '', maxPrice: '' })} /> : null}
        {filters.urgency !== 'any' ? <Chip title={(urgencyOptions.find(([v]) => v === filters.urgency)?.[1] ?? '') + ' ×'} active onPress={() => patch({ urgency: 'any' })} /> : null}
        {filters.extras.map(extra => <Chip key={extra} title={extraLabel(service, extra) + ' ×'} active onPress={() => patch({ extras: filters.extras.filter(e => e !== extra) })} />)}
        {filters.sort === 'price' ? <Chip title="Спочатку дешевші ×" active onPress={() => patch({ sort: 'newest' })} /> : null}
        <Chip title="Скинути все" icon="x" onPress={reset} />
      </Row> : null}
    </View>
  </View>;

  const empty = <View style={{ paddingHorizontal: SIDE }}>
    {countEverywhere ? <View style={{ marginBottom: 12 }}><Button title={`По всій Україні: ${resultsLabel(countEverywhere)}`} icon="map-pin" onPress={() => patch({ city: '' })} /></View> : null}
    <Empty
      title={filtered ? 'Поки без збігів' : 'Тут починається спільнота'}
      body={filtered ? 'Змініть місто, категорію, перелік робіт або додаткові критерії.' : 'Опублікуйте перше оголошення. У підключеному сервісі воно з’явиться після перевірки.'}
      action={<Button title={filtered ? 'Скинути фільтри' : 'Додати оголошення'} onPress={filtered ? reset : create} />}
    />
  </View>;

  return <Page>
    <FlatList
      ref={listRef}
      data={listings}
      keyExtractor={item => String(item.id)}
      renderItem={({ item }) => <View style={{ paddingHorizontal: SIDE }}><ListingCard listing={item} onPress={() => navigate({ name: 'listing', id: item.id })} /></View>}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      ListFooterComponent={<View style={{ paddingTop: 5, paddingBottom: 10 }}><T style={{ fontSize: 10, color: C.muted, textAlign: 'center', letterSpacing: 1 }}>ВІД ІДЕЇ — ДО ВАШОГО ПРОСТОРУ</T></View>}
      initialNumToRender={6}
      windowSize={9}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      onScroll={onScroll}
      scrollEventThrottle={100}
      refreshControl={<RefreshControl refreshing={store.syncing} onRefresh={() => { void store.refresh(); }} tintColor={C.accent} colors={[C.accent]} progressBackgroundColor={C.card} />}
      contentContainerStyle={{ paddingBottom: 96 }}
    />

    <View pointerEvents="box-none" style={{ position: 'absolute', right: SIDE, bottom: 18, alignItems: 'flex-end', gap: 10 }}>
      {showTop ? <RoundButton icon="arrow-up" label="Нагору" active={false} onPress={scrollToTop} /> : null}
      <Pressable accessibilityRole="button" onPress={create} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.lime, paddingHorizontal: 18, paddingVertical: 14, borderRadius: 26, opacity: pressed ? 0.8 : 1, elevation: 5, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } })}>
        <Icon name="plus" size={18} color={C.dark} />
        <T weight="bold" style={{ fontSize: 12, color: C.dark }}>{service ? 'Додати послугу' : 'Створити заявку'}</T>
      </Pressable>
    </View>

    <ChoiceModal title="Де шукаємо?" open={cityOpen} onClose={closeCity}>
      <LocationPicker value={filters.city} cities={placeCities} onChange={chooseCity} />
    </ChoiceModal>

    <ChoiceModal title="Уточнимо пошук" open={filterOpen} onClose={() => setFilterOpen(false)}>
      <SheetTitle title="Перелік робіт" action={draft.workItems.length ? <Pressable accessibilityRole="button" accessibilityLabel="Скинути перелік робіт" hitSlop={8} onPress={() => patchDraft({ workItems: [] })}><T style={{ color: C.accent, fontSize: 12 }}>Обрано {draft.workItems.length} · скинути</T></Pressable> : undefined} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingBottom: 6 }}>
        <Chip title="Усі види" active={draft.category === 'all'} onPress={() => { patchDraft({ category: 'all', workItems: [] }); setAllWorks(false); }} />
        {categories.map(cat => <Chip key={cat.id} title={cat.short} icon={cat.icon} active={draft.category === cat.id} onPress={() => { patchDraft({ category: cat.id, workItems: [] }); setAllWorks(false); }} />)}
      </ScrollView>
      {draftWorks.length ? <View style={{ marginTop: 4 }}>
        {shownWorks.map(item => <CheckRow key={item} label={item} checked={draft.workItems.includes(item)} count={workCounts.get(item)} onPress={() => patchDraft({ workItems: toggle(draft.workItems, item) })} />)}
        {draftWorks.length > WORKS_PREVIEW ? <Pressable accessibilityRole="button" onPress={() => setAllWorks(v => !v)} style={{ paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name={allWorks ? 'chevron-up' : 'chevron-down'} size={15} color={C.accent} /><T weight="medium" style={{ color: C.accent, fontSize: 12 }}>{allWorks ? 'Згорнути' : `Показати всі роботи (${draftWorks.length})`}</T></Pressable> : null}
        {draft.workItems.length > 1 ? <T style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>Показуємо оголошення, де є хоча б одна з обраних робіт.</T> : null}
      </View> : <T style={{ fontSize: 12, color: C.muted, marginTop: 6 }}>Оберіть вид робіт, щоб відмітити конкретні роботи.</T>}

      <View style={{ height: 1, backgroundColor: C.line, marginVertical: 20 }} />
      <SheetTitle title={service ? 'Ціна' : 'Бюджет'} />
      <Row style={{ gap: 10 }}>
        <View style={{ flex: 1 }}><Field label="Від, ₴" accessibilityLabel="Ціна від" value={draft.minPrice} onChangeText={minPrice => patchDraft({ minPrice: minPrice.replace(/[^0-9]/g, '') })} placeholder="0" keyboardType="numeric" /></View>
        <View style={{ flex: 1 }}><Field label="До, ₴" accessibilityLabel="Ціна до" value={draft.maxPrice} onChangeText={maxPrice => patchDraft({ maxPrice: maxPrice.replace(/[^0-9]/g, '') })} placeholder="Без обмежень" keyboardType="numeric" /></View>
      </Row>
      {draftSwapped ? <T style={{ fontSize: 11, color: C.muted, marginBottom: 14, marginTop: -8 }}>«Від» більше за «до», тому застосуємо діапазон {priceLabel(normalizePrices(draft))}.</T> : null}
      <Notice>Звертайте увагу на одиниці: ціна за м², точку та весь об’єкт відрізняється. Остаточний кошторис погоджується з майстром.</Notice>

      <SheetTitle title="Розташування" />
      <Pressable accessibilityRole="button" accessibilityLabel="Обрати розташування" accessibilityState={{ expanded: draftCityOpen }} aria-expanded={draftCityOpen} onPress={() => setDraftCityOpen(v => !v)} style={{ minHeight: 54, borderRadius: 14, borderWidth: 1, borderColor: C.line, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Icon name={draft.city ? 'map-pin' : 'globe'} size={16} color={C.accent} />
        <T weight="medium" numberOfLines={1} style={{ flex: 1 }}>{draft.city || 'Уся Україна'}</T>
        <Icon name={draftCityOpen ? 'chevron-up' : 'chevron-down'} size={18} color={C.muted} />
      </Pressable>
      {draftCityOpen ? <View style={{ marginTop: 16 }}><LocationPicker value={draft.city} cities={placeCities} onChange={city => { patchDraft({ city }); setDraftCityOpen(false); }} /></View> : null}

      {!service ? <>
        <View style={{ height: 1, backgroundColor: C.line, marginVertical: 20 }} />
        <SheetTitle title="Терміновість" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {urgencyOptions.map(([value, title]) => <Chip key={value} title={title} active={draft.urgency === value} onPress={() => patchDraft({ urgency: value })} />)}
        </View>
      </> : null}

      <View style={{ height: 1, backgroundColor: C.line, marginVertical: 20 }} />
      <SheetTitle title="Додаткові критерії" />
      {extraOptions(service).map(([value, title]) => <CheckRow key={value} label={title} checked={draft.extras.includes(value)} onPress={() => patchDraft({ extras: toggle(draft.extras, value) })} />)}

      <View style={{ height: 1, backgroundColor: C.line, marginVertical: 20 }} />
      <SheetTitle title="Сортування" />
      <Row style={{ gap: 8, marginBottom: 24 }}>
        <Chip title="Спочатку нові" active={draft.sort === 'newest'} onPress={() => patchDraft({ sort: 'newest' })} />
        <Chip title="Спочатку дешевші" active={draft.sort === 'price'} onPress={() => patchDraft({ sort: 'price' })} />
      </Row>
      <Row style={{ marginBottom: 12 }}>
        <Chip title="Очистити" icon="x" onPress={() => setDraft(f => ({ ...emptyFilters, query: f.query }))} />
      </Row>
      <Button title={`Показати ${resultsLabel(draftCount)}`} icon="arrow-right" onPress={() => { setFilters(normalizePrices(draft)); setFilterOpen(false); }} />
    </ChoiceModal>
  </Page>;
}