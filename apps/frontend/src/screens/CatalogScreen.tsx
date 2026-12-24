import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { C, categories, shadow } from '../theme';
import { Button, Chip, ChoiceModal, Empty, Field, Icon, ListingCard, Notice, OptionRow, Page, RoundButton, Row, Segments, T, cellStyle, type IconName } from '../components/UI';
import { LocationPicker } from '../components/LocationPicker';
import { MasterCard, PickStrip } from '../components/MasterCard';
import { activeFilters, resultsLabel, SearchFilters, sortLabels } from '../components/SearchFilters';
import { WorkField, WorksModal } from '../components/WorkPicker';
import { emptyFilters, sortsFor, toCriteria, type Filters, type Master, type SearchKind } from '../domain/search';
import { searchWorks } from '../domain/works';
import type { Listing, Route } from '../domain/types';
import { useColumns } from '../lib/layout';
import { useWantedSearch } from '../lib/navigation';
import { useStore } from '../state/AppStore';
import { useCounts, usePicks, useSearch } from '../state/search';

const SIDE = 22, GAP = 16;
const kinds = [['service', 'Послуги'], ['master', 'Майстри та бригади'], ['request', 'Заявки']] as const;
const texts: Record<SearchKind, { title: string; about: string; field: string; placeholder: string; heading: string; all: string }> = {
  service: { title: 'Знайдіть. Порівняйте. Зробіть.', about: 'Послуги, бригади та рішення для вашого простору.', field: 'Пошук послуг', placeholder: 'Який майстер вам потрібен?', heading: 'Послуги майстрів', all: 'Усі послуги' },
  master: { title: 'Оберіть майстра чи бригаду.', about: 'Фах, досвід, ціни та відгуки замовників.', field: 'Пошук майстрів', placeholder: 'Ім’я, фах або вид робіт', heading: 'Майстри та бригади', all: 'Усі майстри' },
  request: { title: 'Знайдіть роботу поруч.', about: 'Реальні будівельні заявки від людей по всій Україні.', field: 'Пошук заявок', placeholder: 'Знайти роботи…', heading: 'Заявки на будівництво', all: 'Усі роботи' },
};
const popularQueries = ['Ремонт квартири', 'Електрика', 'Сантехніка', 'Плитка', 'Фарбування'];

// Пам'ять на час сесії: пошук не скидається, коли людина відкрила оголошення й повернулася. `other` — фільтри другого боку: заявок або майстрів.
const start = { user: '', kind: 'service' as SearchKind, filters: emptyFilters, other: emptyFilters };
const memory = { ...start, seen: 0 };

function useDebounced<V>(value: V, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

function CategoryTile({ title, label, icon, active, count, onPress }: { title: string; label: string; icon: IconName; active: boolean; count?: number; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={count === undefined ? label : `${label}, ${resultsLabel(count)}`} accessibilityState={{ selected: active }} onPress={onPress} style={({ pressed }) => ({ alignItems: 'center', gap: 9, width: 68, opacity: pressed ? 0.7 : count === 0 && !active ? 0.45 : 1 })}>
    <View style={{ width: 56, height: 56, borderRadius: 19, backgroundColor: active ? C.lime : C.card, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={23} color={active ? C.dark : C.muted} /></View>
    <T weight="medium" numberOfLines={1} style={{ fontSize: 10.5, lineHeight: 15, color: active ? C.text : C.muted }}>{title}</T>
    <T style={{ fontSize: 10, lineHeight: 14, color: C.muted, marginTop: -6 }}>{count ?? ' '}</T>
  </Pressable>;
}

export function CatalogScreen({ navigate }: { navigate: (route: Route) => void }) {
  const store = useStore();
  const user = store.profile.id;
  const columns = useColumns();
  const wide = columns > 1;
  const [saved] = useState(() => memory.user === user ? { ...memory } : start);
  const [kind, setKind] = useState(saved.kind);
  const [filters, setFilters] = useState<Filters>(saved.filters);
  const [other, setOther] = useState<Filters>(saved.other);
  const [sheet, setSheet] = useState<'filters' | 'city' | 'works' | 'sort' | null>(null);
  const [showTop, setShowTop] = useState(false);
  const [pulling, setPulling] = useState(false);
  // Після вибору показуємо саме результати. `wait`: аркуш, закриваючись, повертає фокус на свою кнопку і прокрутив би список назад.
  const [jump, setJump] = useState({ n: 0, wait: 0, top: false });
  const listRef = useRef<FlatList<Listing | Master>>(null);
  const resultsTop = useRef(0);

  const showResults = (wait: number, top = false) => setJump(({ n }) => ({ n: n + 1, wait, top }));

  // Пошук, відкритий з іншого екрана: «Показати всі» на сторінці заявки чи майстра.
  const wanted = useWantedSearch();
  const [seen, setSeen] = useState(memory.seen);
  if (wanted && wanted.n !== seen) {
    setSeen(wanted.n);
    open(wanted.kind, wanted);
  }
  useEffect(() => { Object.assign(memory, { user, kind, filters, other, seen }); }, [user, kind, filters, other, seen]);
  useEffect(() => {
    if (!jump.n) return;
    const timer = setTimeout(() => listRef.current?.scrollToOffset({ offset: jump.top ? 0 : Math.max(0, resultsTop.current - 14), animated: true }), jump.wait);
    return () => clearTimeout(timer);
  }, [jump]);

  // Пошук іде після паузи в наборі, а не на кожну літеру; очищене поле діє одразу.
  const query = useDebounced(filters.query, 300);
  const criteria = toCriteria(kind, { ...filters, query: filters.query.trim() ? query : '' });
  const { result, loading, error, loadingMore, loadMore, reload, more } = useSearch(criteria, { paused: showTop });
  const rows: (Listing | Master)[] = (kind === 'master' ? result?.masters : result?.items) ?? [];
  const nothing = Boolean(result) && !loading && !rows.length;
  // Скільки знайдеться, якщо прибрати місто (для порожнього стану).
  const everywhere = useCounts(nothing && criteria.city ? { ...criteria, city: '' } : null)?.total;

  const text = texts[kind];
  const chips = activeFilters(criteria, filters);
  const category = categories.find(c => c.id === filters.category);
  const filtered = Boolean(filters.city || filters.query.trim() || category || chips.length);
  const picks = usePicks(kind === 'service' && !filtered);
  const typed = filters.query.trim();
  const suggestions = useMemo(() => typed.length > 1 && !popularQueries.includes(typed) ? searchWorks(typed).slice(0, 8) : [], [typed]);
  const counts = result?.facets.category;

  const patch = (changes: Partial<Filters>) => setFilters(f => ({ ...f, ...changes }));
  // Перелік робіт залежить від виду робіт, тож зміна категорії скидає відмічені роботи.
  const setCategory = (next: Filters['category'], work?: string) => patch({ category: next, workItems: work ? [work] : [] });
  const reset = () => setFilters({ ...emptyFilters });
  const create = (next: 'service' | 'request') => navigate({ name: 'edit', kind: next });
  function open(next: SearchKind, { category: wantedCategory, city, query: words, provider, browse }: { category?: Filters['category']; city?: string; query?: string; provider?: Filters['provider']; browse?: boolean }) {
    setKind(next); setFilters({ ...emptyFilters, category: wantedCategory ?? 'all', city: city ?? '', query: words ?? '', provider: provider ?? 'any' }); showResults(150, browse);
  }
  function switchKind(next: SearchKind) {
    // Що й де шукають, лишається. Ціни та критерії заявок окремі: бюджет об’єкта не порівняти з ціною за м².
    if ((next === 'request') !== (kind === 'request')) {
      setOther(filters);
      setFilters({ ...other, query: filters.query, city: filters.city, category: filters.category, workItems: filters.workItems });
    }
    setKind(next);
  }
  async function refresh() {
    setPulling(true);
    try { await Promise.all([reload(), store.refresh()]); } finally { setPulling(false); }
  }

  // Саме елемент, а не компонент: інакше поле пошуку губить фокус під час набору.
  // Висота верхнього блока — це й місце, де починаються результати (у вебі onLayout повідомляє лише про зміну розміру, а не положення).
  const header = <View><View onLayout={e => { resultsTop.current = e.nativeEvent.layout.height; }}>
    <Row style={{ paddingHorizontal: SIDE, paddingTop: wide ? 4 : 16, paddingBottom: 18, justifyContent: 'space-between' }}>
      <Row style={{ gap: 9, opacity: wide ? 0 : 1 }}>
        <View style={{ width: 33, height: 33, backgroundColor: C.lime, borderRadius: 10, justifyContent: 'center', alignItems: 'center' }}><Icon name="layers" color={C.dark} size={18} /></View>
        <T weight="display" style={{ fontSize: 10, lineHeight: 14, letterSpacing: 0.4 }}>KLADKA.UA</T>
      </Row>
      <Pressable accessibilityRole="button" accessibilityLabel={`Обрати місто. Зараз: ${filters.city || 'Уся Україна'}`} onPress={() => setSheet('city')} style={{ backgroundColor: C.card, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name="map-pin" size={13} color={C.accent} />
        <T weight="medium" numberOfLines={1} style={{ fontSize: 11, maxWidth: 150 }}>{filters.city || 'Уся Україна'}</T>
        <Icon name="chevron-down" size={13} color={C.muted} />
      </Pressable>
    </Row>

    <View style={{ paddingHorizontal: SIDE }}>
      <T accessibilityRole="header" weight="display" style={{ fontSize: wide ? 36 : 28, lineHeight: wide ? 44 : 34, letterSpacing: -1, marginBottom: 8 }}>{text.title}</T>
      <T style={{ color: C.muted, fontSize: 14, lineHeight: 21, marginBottom: 16 }}>{text.about}</T>
      <View style={{ marginBottom: 14 }}><Segments value={kind} options={kinds} onChange={switchKind} /></View>
      <View>
        <Field accessibilityLabel={text.field} placeholder={text.placeholder} value={filters.query} onChangeText={value => patch({ query: value })} onSubmitEditing={() => showResults(0)} maxLength={100} returnKeyType="search" style={{ paddingLeft: 42, paddingRight: 42, marginBottom: -18 }} />
        <View style={{ position: 'absolute', left: 15, top: 18 }} pointerEvents="none"><Icon name="search" color={C.muted} size={17} /></View>
        {filters.query ? <Pressable accessibilityRole="button" accessibilityLabel="Очистити пошук" hitSlop={14} onPress={() => patch({ query: '' })} style={{ position: 'absolute', right: 15, top: 18 }}><Icon name="x" color={C.muted} size={17} /></Pressable> : null}
      </View>
      <Row style={{ gap: 8, marginTop: 8, marginBottom: 14 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ gap: 8 }}>
          {suggestions.length
            ? suggestions.map(({ category: id, work }) => { const c = categories.find(x => x.id === id)!; return <Chip key={id + (work ?? '')} title={work ?? c.title} icon={c.icon} onPress={() => patch({ query: '', category: id, workItems: work ? [work] : [] })} />; })
            : popularQueries.map(popular => <Chip key={popular} title={popular} active={typed === popular} onPress={() => patch({ query: typed === popular ? '' : popular })} />)}
        </ScrollView>
        <View>
          <RoundButton icon="sliders" label={chips.length ? `Фільтри, увімкнено: ${chips.length}` : 'Фільтри'} active={chips.length > 0} onPress={() => setSheet('filters')} />
          {chips.length ? <View pointerEvents="none" style={{ position: 'absolute', right: -3, top: -3, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: C.text, alignItems: 'center', justifyContent: 'center' }}><T weight="bold" style={{ fontSize: 9, lineHeight: 13, color: C.white }}>{chips.length}</T></View> : null}
        </View>
      </Row>
      <View style={{ marginBottom: 18 }}><WorkField value={{ category: filters.category, works: filters.workItems }} emptyTitle="Усі види робіт" noWorks="Усі роботи розділу" onPress={() => setSheet('works')} /></View>
    </View>

    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: SIDE, gap: 13, paddingBottom: 24 }}>
      <CategoryTile title={text.all} label={text.all} icon="compass" active={!category} count={counts ? counts.all ?? 0 : undefined} onPress={() => setCategory('all')} />
      {categories.map(c => <CategoryTile key={c.id} title={c.short} label={c.title} icon={c.icon} active={filters.category === c.id} count={counts ? counts[c.id] ?? 0 : undefined} onPress={() => setCategory(filters.category === c.id ? 'all' : c.id)} />)}
    </ScrollView>

    {kind === 'service' && !filtered ? picks.map(pick => <PickStrip key={pick.id} pick={pick} side={SIDE} navigate={navigate} onAll={() => open(pick.kind, pick)} />) : null}
    </View>

    <View style={{ paddingHorizontal: SIDE }}>
      {!store.remote ? <Row style={{ gap: 7, marginBottom: 22 }}><View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: C.lime }} /><T style={{ fontSize: 10, color: C.muted }}>Локальна версія · приклади та ваші записи</T></Row> : null}
      <T accessibilityRole="header" weight="bold" style={{ fontSize: 20, lineHeight: 27 }}>{text.heading}</T>
      <Row style={{ justifyContent: 'space-between', marginBottom: 14, gap: 10, minHeight: 44 }}>
        <T aria-live="polite" style={{ fontSize: 13, color: C.muted }}>{loading ? 'Шукаємо…' : result ? resultsLabel(result.total) : ''}</T>
        <Pressable accessibilityRole="button" accessibilityLabel={`Сортування: ${sortLabels[criteria.sort]}`} hitSlop={8} onPress={() => setSheet('sort')} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, opacity: pressed ? 0.6 : 1 })}>
          <T weight="medium" style={{ fontSize: 13, color: C.accent }}>{sortLabels[criteria.sort]}</T><Icon name="chevron-down" size={16} color={C.accent} />
        </Pressable>
      </Row>
      {filtered ? <Row style={{ gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
        {filters.city ? <Chip title={filters.city} removable active onPress={() => patch({ city: '' })} /> : null}
        {category ? <Chip title={category.short} removable active onPress={() => setCategory('all')} /> : null}
        {filters.workItems.length ? <Chip title={filters.workItems.length === 1 ? filters.workItems[0] : `Роботи: ${filters.workItems.length}`} removable active onPress={() => patch({ workItems: [] })} /> : null}
        {typed ? <Chip title={`«${typed}»`} removable active onPress={() => patch({ query: '' })} /> : null}
        {chips.map(chip => <Chip key={chip.id} title={chip.title} removable active onPress={() => patch(chip.remove)} />)}
        <Chip title="Скинути все" icon="x" onPress={reset} />
      </Row> : null}
      {result?.anyWord && rows.length ? <Notice>Усіх слів запиту разом ніде немає. Показуємо те, де є хоча б одне з них.</Notice> : null}
    </View>
  </View>;

  const empty = <View style={{ paddingHorizontal: SIDE }}>
    {error ? <Empty icon="wifi-off" title="Не вдалося завантажити" body={error} action={<Button title="Спробувати ще раз" icon="refresh-cw" onPress={() => { void reload(); }} />} />
      : !nothing ? <View style={{ paddingVertical: 60 }}><ActivityIndicator color={C.accent} /></View>
      : filtered ? <>
        {everywhere ? <View style={{ marginBottom: 12 }}><Button title={`По всій Україні: ${resultsLabel(everywhere)}`} icon="map-pin" onPress={() => patch({ city: '' })} /></View> : null}
        <Empty title="Поки без збігів" body={kind === 'request' ? 'Змініть місто, вид робіт або бюджет.' : 'Змініть місто, вид робіт або критерії. Або опишіть задачу в заявці, і майстри самі надішлють свої ціни.'}
          action={<View style={{ gap: 10 }}>{kind !== 'request' ? <Button title="Створити заявку" icon="plus" onPress={() => create('request')} /> : null}<Button title="Скинути фільтри" variant={kind === 'request' ? 'primary' : 'secondary'} onPress={reset} /></View>} />
      </>
      : <Empty title="Тут починається спільнота" body={kind === 'master' ? 'Тут з’являться майстри й бригади, які опублікували послугу або вказали фах і місто у профілі.' : 'Опублікуйте перше оголошення. У підключеному сервісі воно з’явиться після перевірки.'} action={<Button title={kind === 'request' ? 'Створити заявку' : 'Додати послугу'} icon="plus" onPress={() => create(kind === 'request' ? 'request' : 'service')} />} />}
  </View>;

  const footer = <View style={{ paddingTop: 5, paddingBottom: 10, paddingHorizontal: SIDE }}>
    {error && rows.length ? <View style={{ gap: 10, marginBottom: 14 }}><T accessibilityRole="alert" style={{ color: C.danger, textAlign: 'center' }}>{error}</T><Button title="Завантажити далі" icon="refresh-cw" variant="secondary" onPress={() => { void loadMore(); }} /></View>
      : loadingMore || (more && rows.length) ? <View style={{ paddingVertical: 18 }}><ActivityIndicator color={C.accent} /></View>
      : <T style={{ fontSize: 10, color: C.muted, textAlign: 'center', letterSpacing: 1 }}>ВІД ІДЕЇ — ДО ВАШОГО ПРОСТОРУ</T>}
  </View>;

  const closeSheet = () => setSheet(null);
  const own = kind === 'service' ? 'service' : 'request';
  return <Page full>
    <FlatList<Listing | Master>
      key={columns}
      numColumns={columns}
      columnWrapperStyle={wide ? { gap: GAP, paddingHorizontal: SIDE } : undefined}
      ref={listRef}
      data={rows}
      keyExtractor={item => item.id}
      renderItem={({ item }) => <View style={wide ? cellStyle(columns, GAP) : { paddingHorizontal: SIDE }}>{'profile' in item
        ? <MasterCard master={item} reasons={item.id === user ? ['Це ваш профіль'] : result?.reasons[item.id]} onPress={() => navigate({ name: 'publicProfile', id: item.id })} />
        : <ListingCard listing={item} author={result?.profiles.find(p => p.id === item.owner_id)} reasons={item.owner_id === user ? ['Ваше оголошення'] : result?.reasons[item.id]} onPress={() => navigate({ name: 'listing', id: item.id })} />}</View>}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      ListFooterComponent={footer}
      initialNumToRender={6}
      windowSize={9}
      onEndReached={() => { if (!error) void loadMore(); }}
      onEndReachedThreshold={0.8}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => setShowTop(e.nativeEvent.contentOffset.y > 600)}
      scrollEventThrottle={100}
      refreshControl={<RefreshControl refreshing={pulling} onRefresh={() => { void refresh(); }} tintColor={C.accent} colors={[C.accent]} progressBackgroundColor={C.card} />}
      contentContainerStyle={{ paddingBottom: 96 }}
    />

    <View pointerEvents="box-none" style={{ position: 'absolute', right: SIDE, bottom: 18, alignItems: 'flex-end', gap: 10 }}>
      {showTop ? <View style={{ borderRadius: 20, boxShadow: shadow.soft }}><RoundButton icon="arrow-up" label="Нагору" onPress={() => listRef.current?.scrollToOffset({ offset: 0, animated: true })} /></View> : null}
      {wide ? null : <Pressable accessibilityRole="button" onPress={() => create(own)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.lime, paddingHorizontal: 18, paddingVertical: 14, borderRadius: 26, opacity: pressed ? 0.8 : 1, boxShadow: '0 4px 14px rgba(13, 18, 11, 0.25)' })}>
        <Icon name="plus" size={18} color={C.dark} />
        <T weight="bold" style={{ fontSize: 12, color: C.dark }}>{own === 'service' ? 'Додати послугу' : 'Створити заявку'}</T>
      </Pressable>}
    </View>

    <CitySheet open={sheet === 'city'} onClose={closeSheet} criteria={criteria} onChange={city => { patch({ city }); closeSheet(); }} />
    <WorksModal open={sheet === 'works'} onClose={closeSheet} value={{ category: filters.category, works: filters.workItems }} onChange={({ category: id, works }) => { patch({ category: id, workItems: works }); showResults(450); }} searchFor={({ category: id, works }) => toCriteria(kind, { ...filters, category: id, workItems: works })} submitLabel={(_, found) => found === undefined ? 'Показати результати' : `Показати ${resultsLabel(found)}`} />
    <SearchFilters open={sheet === 'filters'} onClose={closeSheet} kind={kind} value={filters} onApply={next => { setFilters(next); showResults(450); }} />
    <ChoiceModal title="Сортування" open={sheet === 'sort'} onClose={closeSheet}>
      <View accessibilityRole="radiogroup" style={{ gap: 4 }}>
        {sortsFor[kind].map(sort => <OptionRow key={sort} title={sortLabels[sort]} active={criteria.sort === sort} onPress={() => { patch({ sort }); closeSheet(); }}
          hint={sort === 'recommended' ? (kind === 'request' ? 'За вашими містом і фахом, збереженим, терміновістю та свіжістю заявки' : 'За вашим містом, заявками та збереженим, а ще за відгуками, досвідом і повнотою оголошення') : kind === 'service' && sort === 'price' && !criteria.unit ? 'Щоб порівнювати однакове, оберіть одиницю у фільтрах' : undefined} />)}
      </View>
    </ChoiceModal>
  </Page>;
}

export function CitySheet({ open, onClose, criteria, onChange }: { open: boolean; onClose: () => void; criteria: ReturnType<typeof toCriteria>; onChange: (city: string) => void }) {
  const counted = useCounts(open ? criteria : null, ['city']);
  return <ChoiceModal title="Де шукаємо?" open={open} onClose={onClose} fill><LocationPicker value={criteria.city} cities={counted?.facets.city} onChange={onChange} /></ChoiceModal>;
}
