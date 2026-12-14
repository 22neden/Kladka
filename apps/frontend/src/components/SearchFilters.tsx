import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { C } from '../theme';
import { plural } from '../domain/logic';
import { EXPERIENCED_YEARS, emptyFilters, extrasFor, priceRange, toCriteria, units, type Criteria, type Extra, type Filters, type SearchKind, type Sort } from '../domain/search';
import { useCounts } from '../state/search';
import { LocationPicker } from './LocationPicker';
import { Button, Chip, ChoiceModal, Field, Icon, Row, T } from './UI';
import { WorkField, WorksModal } from './WorkPicker';

export const resultsLabel = (n: number) => `${n} ${plural(n, 'результат', 'результати', 'результатів')}`;
export const sortLabels: Record<Sort, string> = { recommended: 'Рекомендовані', newest: 'Спочатку нові', price: 'Спочатку дешевші', price_desc: 'Спочатку дорожчі', rating: 'За рейтингом', experience: 'За досвідом' };
const urgencyOptions = [['any', 'Будь-коли'], ['urgent', 'Терміново'], ['week', 'До тижня'], ['month', 'До місяця']] as const;
const providerOptions = [['any', 'Усі'], ['master', 'Майстри'], ['team', 'Бригади']] as const;
const extraLabels: Record<Extra, string> = { photos: 'Є фото робіт', priced: 'Вказана ціна', fresh: 'Опубліковано за тиждень', available: 'Майстер зараз вільний', experienced: `Досвід від ${EXPERIENCED_YEARS} років`, rated: 'Рейтинг від 4,0' };
const extraLabel = (kind: SearchKind, extra: Extra) => kind !== 'request' ? extraLabels[extra] : extra === 'photos' ? 'Є фото об’єкта' : extra === 'priced' ? 'Вказаний бюджет' : extraLabels[extra];

const amount = (n: number) => new Intl.NumberFormat('uk-UA').format(n);
function rangeLabel({ min, max }: Pick<Criteria, 'min' | 'max'>) {
  if (min !== null && max !== null) return `${amount(min)}–${amount(max)} ₴`;
  return min !== null ? `від ${amount(min)} ₴` : max !== null ? `до ${amount(max)} ₴` : '';
}
type Active = { id: string; title: string; remove: Partial<Filters> };
/** What the sheet has set, as removable chips. `criteria` are normalized, so a filter of another kind of search is not listed. */
export function activeFilters(criteria: Criteria, filters: Filters): Active[] {
  const range = rangeLabel(criteria);
  return [
    ...(range ? [{ id: 'price', title: range, remove: { minPrice: '', maxPrice: '' } }] : []),
    ...(criteria.unit ? [{ id: 'unit', title: `Ціна за ${criteria.unit}`, remove: { unit: '' } }] : []),
    ...(criteria.provider !== 'any' ? [{ id: 'provider', title: criteria.provider === 'team' ? 'Лише бригади' : 'Лише майстри', remove: { provider: 'any' as const } }] : []),
    ...(criteria.urgency !== 'any' ? [{ id: 'urgency', title: urgencyOptions.find(([id]) => id === criteria.urgency)![1], remove: { urgency: 'any' as const } }] : []),
    ...criteria.extras.map(extra => ({ id: extra, title: extraLabel(criteria.kind, extra), remove: { extras: filters.extras.filter(e => e !== extra) } })),
  ];
}

function CheckRow({ label, checked, onPress }: { label: string; checked: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked }} aria-checked={checked} onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 46, opacity: pressed ? 0.7 : 1 })}>
    <View style={{ width: 24, height: 24, borderRadius: 8, borderWidth: 1.5, borderColor: checked ? C.lime : C.placeholder, backgroundColor: checked ? C.lime : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{checked ? <Icon name="check" size={15} color={C.dark} /> : null}</View>
    <T style={{ flex: 1 }}>{label}</T>
  </Pressable>;
}
function Section({ title, first = false, children }: { title: string; first?: boolean; children: React.ReactNode }) {
  return <View style={first ? null : { borderTopWidth: 1, borderColor: C.line, marginTop: 20, paddingTop: 20 }}><T accessibilityRole="header" weight="bold" style={{ fontSize: 16, marginBottom: 12 }}>{title}</T>{children}</View>;
}
function Options<V extends string>({ options, value, onChange }: { options: readonly (readonly [V, string])[]; value: V; onChange: (value: V) => void }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{options.map(([id, title]) => <Chip key={id} title={title} active={value === id} onPress={() => onChange(id)} />)}</View>;
}

/** Filters are changed in a draft and reach the results only with the bottom button, which shows how many there will be. */
export function SearchFilters({ open, onClose, kind, value, onApply }: { open: boolean; onClose: () => void; kind: SearchKind; value: Filters; onApply: (value: Filters) => void }) {
  const [wasOpen, setWasOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const [placeOpen, setPlaceOpen] = useState(false);
  const [worksOpen, setWorksOpen] = useState(false);
  if (open !== wasOpen) { setWasOpen(open); if (open) { setDraft(value); setPlaceOpen(false); } }
  const counted = useCounts(open ? toCriteria(kind, draft) : null, ['city']);

  const patch = (changes: Partial<Filters>) => setDraft(f => ({ ...f, ...changes }));
  const digits = (text: string) => text.replace(/[^0-9]/g, '').slice(0, 9);
  const request = kind === 'request';
  const range = priceRange(draft);
  const swapped = Boolean(draft.minPrice && draft.maxPrice) && Number(draft.minPrice) > Number(draft.maxPrice);
  const hint = { fontSize: 12, lineHeight: 18, color: C.muted };

  return <ChoiceModal title="Уточнимо пошук" open={open} onClose={onClose}>
    <Section title="Перелік робіт" first>
      <WorkField value={{ category: draft.category, works: draft.workItems }} emptyTitle="Усі види робіт" noWorks="Усі роботи розділу" onPress={() => setWorksOpen(true)} />
      {draft.workItems.length > 1 ? <T style={[hint, { marginTop: 8 }]}>Підійде кожен результат, де є хоча б одна з обраних робіт.</T> : null}
      {/* Всередині аркуша фільтрів: iOS не показує два сусідні Modal одночасно. */}
      <WorksModal open={worksOpen} onClose={() => setWorksOpen(false)} value={{ category: draft.category, works: draft.workItems }} onChange={({ category, works }) => patch({ category, workItems: works })} searchFor={({ category, works }) => toCriteria(kind, { ...draft, category, workItems: works })} submitLabel={({ works }, found) => (works.length ? `Обрати роботи: ${works.length}` : 'Готово') + (found === undefined ? '' : ` · ${resultsLabel(found)}`)} />
    </Section>

    <Section title={request ? 'Бюджет' : 'Ціна'}>
      <Row style={{ gap: 10 }}>
        <View style={{ flex: 1 }}><Field label="Від, ₴" accessibilityLabel="Ціна від" value={draft.minPrice} onChangeText={text => patch({ minPrice: digits(text) })} placeholder="0" keyboardType="numeric" /></View>
        <View style={{ flex: 1 }}><Field label="До, ₴" accessibilityLabel="Ціна до" value={draft.maxPrice} onChangeText={text => patch({ maxPrice: digits(text) })} placeholder="Без обмежень" keyboardType="numeric" /></View>
      </Row>
      {swapped ? <T style={[hint, { marginTop: -8, marginBottom: 14 }]}>«Від» більше за «до», тому шукаємо {rangeLabel(range)}.</T> : null}
      {request ? <T style={hint}>Заявки без указаного бюджету до діапазону не потрапляють.</T> : <>
        <T weight="bold" style={{ fontSize: 12, color: C.muted, marginBottom: 8 }}>Одиниця</T>
        <Options options={[['', 'Будь-яка'], ...units.map(unit => [unit, unit] as const)]} value={draft.unit} onChange={unit => patch({ unit })} />
        {(range.min !== null || range.max !== null) && !draft.unit ? <T style={[hint, { marginTop: 10 }]}>Ціна за м², точку й цілий об’єкт різна. Оберіть одиницю, щоб порівнювати однакове.</T> : null}
      </>}
    </Section>

    <Section title="Розташування">
      <Pressable accessibilityRole="button" accessibilityLabel="Обрати розташування" accessibilityState={{ expanded: placeOpen }} aria-expanded={placeOpen} onPress={() => setPlaceOpen(v => !v)} style={{ minHeight: 54, borderRadius: 14, borderWidth: 1, borderColor: draft.city ? C.accentLine : C.line, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Icon name={draft.city ? 'map-pin' : 'globe'} size={16} color={C.accent} />
        <T weight="medium" numberOfLines={1} style={{ flex: 1 }}>{draft.city || 'Уся Україна'}</T>
        <Icon name={placeOpen ? 'chevron-up' : 'chevron-down'} size={18} color={C.muted} />
      </Pressable>
      {placeOpen ? <View style={{ marginTop: 16 }}><LocationPicker value={draft.city} cities={counted?.facets.city} onChange={city => { patch({ city }); setPlaceOpen(false); }} /></View> : null}
    </Section>

    {request
      ? <Section title="Терміновість"><Options options={urgencyOptions} value={draft.urgency} onChange={urgency => patch({ urgency })} /></Section>
      : <Section title="Хто виконує"><Options options={providerOptions} value={draft.provider} onChange={provider => patch({ provider })} /></Section>}

    <Section title="Додаткові критерії">
      {extrasFor[kind].map(extra => <CheckRow key={extra} label={extraLabel(kind, extra)} checked={draft.extras.includes(extra)} onPress={() => patch({ extras: draft.extras.includes(extra) ? draft.extras.filter(e => e !== extra) : [...draft.extras, extra] })} />)}
    </Section>

    <View style={{ gap: 10, marginTop: 24 }}>
      <Button title={counted ? `Показати ${resultsLabel(counted.total)}` : 'Показати результати'} icon="arrow-right" onPress={() => { onApply(draft); onClose(); }} />
      <Button title="Очистити" variant="secondary" onPress={() => { setDraft({ ...emptyFilters, query: draft.query, sort: draft.sort }); setPlaceOpen(false); }} />
    </View>
  </ChoiceModal>;
}
