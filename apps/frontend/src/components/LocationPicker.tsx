import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { C } from '../theme';
import { centres, isKnownPlace, matchesPlace, normalizePlace, placeTree, regionOf, searchPlaces, suggestCities, type Place } from '../domain/places';
import { Button, Chip, Field, Icon, Row, T, type IconName } from './UI';

const kindIcon: Record<Place['kind'], IconName> = { city: 'map-pin', raion: 'map', region: 'layers' };

function PlaceRow({ title, hint, icon, count, active, onPress, indent = false }: { title: string; hint?: string; icon?: IconName; count: number; active: boolean; onPress: () => void; indent?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={hint ? `${title}, ${hint}` : title} accessibilityState={{ selected: active }} onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 46, paddingVertical: 8, paddingHorizontal: 12, marginLeft: indent ? 12 : 0, borderRadius: 12, backgroundColor: active ? C.accentSoft : pressed ? C.raised : 'transparent' })}>
    {icon ? <Icon name={icon} size={16} color={active ? C.accent : C.muted} /> : null}
    <View style={{ flex: 1 }}>
      <T weight={active ? 'bold' : 'medium'} style={{ fontSize: 13, lineHeight: 19, color: active ? C.accent : C.text }}>{title}</T>
      {hint ? <T style={{ fontSize: 11, lineHeight: 16, color: C.muted }}>{hint}</T> : null}
    </View>
    {count ? <T style={{ fontSize: 11, color: C.muted }}>{count}</T> : null}
    {active ? <Icon name="check" size={16} color={C.accent} /> : null}
  </Pressable>;
}

/** Chooses a city, raion or region. `cities` are the cities of matching listings, used for the counters. */
export function LocationPicker({ value, cities, onChange }: { value: string; cities: string[]; onChange: (value: string) => void }) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'centres' | 'regions'>(() => value && !centres.includes(value) ? 'regions' : 'centres');
  const [openRegion, setOpenRegion] = useState(() => regionOf(value));
  const search = query.trim();
  const found = useMemo(() => searchPlaces(search), [search]);
  const count = (place: string) => cities.filter(city => matchesPlace(city, place)).length;
  const exact = found.some(p => normalizePlace(p.title) === normalizePlace(search));

  return <View>
    <Field label="Місто, район або область" accessibilityLabel="Пошук місця" value={query} onChangeText={setQuery} placeholder="Наприклад, Рівне або Дубенський район" maxLength={80} autoCorrect={false} />
    {search ? <View style={{ marginBottom: 12 }}>
      {found.map(p => <PlaceRow key={p.kind + p.value} title={p.title} hint={p.hint} icon={kindIcon[p.kind]} count={count(p.value)} active={p.value === value} onPress={() => onChange(p.value)} />)}
      {!found.length ? <T style={{ color: C.muted, fontSize: 12, marginBottom: 12 }}>Такого міста, району чи області немає в довіднику. Село або селище можна шукати за точною назвою.</T> : null}
      {search.length >= 2 && !exact ? <Button title={'Шукати: ' + search} variant="secondary" icon="search" style={{ marginTop: 8 }} onPress={() => onChange(search)} /> : null}
    </View> : <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        <Chip title="Уся Україна" icon="globe" active={!value} onPress={() => onChange('')} />
        {value && !centres.includes(value) ? <Chip title={value} icon="map-pin" active /> : null}
      </View>
      <Row style={{ backgroundColor: C.raised, borderRadius: 14, padding: 4, marginBottom: 16 }}>
        {([['centres', 'Обласні центри'], ['regions', 'Області та райони']] as const).map(([id, title]) => <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: tab === id }} aria-selected={tab === id} onPress={() => setTab(id)} style={{ flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: tab === id ? C.card : 'transparent' }}>
          <T weight={tab === id ? 'bold' : 'medium'} style={{ fontSize: 12, color: tab === id ? C.text : C.muted }}>{title}</T>
        </Pressable>)}
      </Row>
      {tab === 'centres' ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginBottom: 18 }}>
        {centres.map(city => { const n = count(city); return <Chip key={city} title={n ? `${city} · ${n}` : city} active={city === value} onPress={() => onChange(city)} />; })}
      </View> : <View style={{ marginBottom: 12 }}>
        {placeTree.map(region => {
          const open = openRegion === region.name;
          const n = count(region.name);
          return <View key={region.name} style={{ borderBottomWidth: 1, borderColor: C.line, paddingBottom: open ? 8 : 0 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={region.name} accessibilityState={{ expanded: open }} aria-expanded={open} onPress={() => setOpenRegion(open ? '' : region.name)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, opacity: pressed ? 0.7 : 1 })}>
              <T weight={open ? 'bold' : 'medium'} style={{ flex: 1, fontSize: 14 }}>{region.name}</T>
              {n ? <T style={{ fontSize: 11, color: C.muted }}>{n}</T> : null}
              <Icon name={open ? 'chevron-up' : 'chevron-down'} size={17} color={C.muted} />
            </Pressable>
            {open ? <>
              <PlaceRow indent title={region.name.endsWith('область') ? 'Уся область' : 'Увесь Крим'} count={n} active={value === region.name} onPress={() => onChange(region.name)} />
              {region.raions.map(raion => <PlaceRow key={raion} indent title={raion} count={count(raion)} active={value === raion} onPress={() => onChange(raion)} />)}
            </> : null}
          </View>;
        })}
      </View>}
    </>}
  </View>;
}

/** Free-text city field with suggestions, so that a listing can be found by its raion and region. */
export function CityField({ label, accessibilityLabel, value, onChange }: { label: string; accessibilityLabel: string; value: string; onChange: (value: string) => void }) {
  const suggestions = suggestCities(value).filter(p => p.value !== value.trim());
  const known = isKnownPlace(value);
  const show = !known || value.includes(',') ? suggestions : suggestions.filter(p => normalizePlace(p.title) === normalizePlace(value));
  return <View>
    <Field label={label} accessibilityLabel={accessibilityLabel} placeholder="Рівне" value={value} onChangeText={onChange} maxLength={80} />
    {show.length && !(known && value.includes(',')) ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -8, marginBottom: 18 }}>
      {show.map(p => <Chip key={p.value} title={p.value} icon="map-pin" onPress={() => onChange(p.value)} />)}
    </View> : null}
    {value.trim().length >= 2 && !known ? <T style={{ color: C.muted, fontSize: 11, lineHeight: 17, marginTop: -8, marginBottom: 18 }}>Для села чи селища додайте район через кому, наприклад «Шпанів, Рівненський район». Тоді вас знайдуть і за районом, і за областю.</T> : null}
  </View>;
}
