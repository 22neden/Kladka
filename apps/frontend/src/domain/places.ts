import { regionRows, specialCities } from './ukraine';

/** `value` is what is stored in filters and listings; `hint` tells where the place is. */
export type Place = { value: string; title: string; hint: string; kind: 'region' | 'raion' | 'city' };
type Area = { region: string; raion?: string };
type Resolved = { kind: Place['kind']; name: string; areas: Area[] };

// Колишні назви, які люди досі пишуть в оголошеннях.
const formerNames: Record<string, string> = {
  'Володимир-Волинський': 'Володимир', 'Дніпропетровськ': 'Дніпро', 'Кіровоград': 'Кропивницький', 'Красноград': 'Берестин',
  'Новоград-Волинський': 'Звягель', 'Новомосковськ': 'Самар', 'Первомайський': 'Златопіль', 'Сєвєродонецьк': 'Сіверськодонецьк',
  'Червоноград': 'Шептицький', 'Южне': 'Південне', 'Южноукраїнськ': 'Південноукраїнськ',
};

export const normalizePlace = (text: string) => text.trim().toLocaleLowerCase('uk')
  .replace(/['`ʼ‘]/g, '’')
  .replace(/\s+/g, ' ')
  .replace(/^(?:м\.\s*|с\.\s*|смт\.?\s+|місто\s+|село\s+|селище\s+)/, '')
  .replace(/\s(?:р-н|р\.)$/, ' район')
  .replace(/\sобл\.?$/, ' область');

const regions = regionRows.map(r => ({ name: r.name, centre: r.centre, raions: r.raions.map(([name]) => `${name} район`) }));
export const placeTree = regions;

type City = { name: string; area: Area; centre: boolean };
const cities: City[] = [
  ...specialCities.map(name => ({ name, area: { region: name }, centre: true })),
  ...regionRows.flatMap(r => r.raions.flatMap(([raion, list]) => list.split('|').filter(Boolean).map(name => ({ name, area: { region: r.name, raion: `${raion} район` }, centre: false })))),
];
for (const region of regionRows) {
  const centre = cities.find(c => c.name === region.centre && c.area.region === region.name);
  if (centre) centre.centre = true;
}

const citiesByName = new Map<string, City[]>();
for (const city of cities) {
  const key = normalizePlace(city.name);
  citiesByName.set(key, [...(citiesByName.get(key) || []), city]);
}
const former = new Map(Object.entries(formerNames).map(([old, name]) => [normalizePlace(old), normalizePlace(name)]));
const areas = new Map<string, { kind: 'region' | 'raion'; area: Area }>();
for (const region of regions) {
  areas.set(normalizePlace(region.name), { kind: 'region', area: { region: region.name } });
  for (const raion of region.raions) areas.set(normalizePlace(raion), { kind: 'raion', area: { region: region.name, raion } });
}

// Однойменні міста (Городок, Південне, Миколаїв) уточнюємо районом; обласний центр лишається без уточнення.
const cityValue = (city: City) => !city.centre && citiesByName.get(normalizePlace(city.name))!.length > 1 ? `${city.name}, ${city.area.raion}` : city.name;
const cityPlace = (city: City): Place => ({ value: cityValue(city), title: city.name, hint: city.area.raion ? `${city.area.raion}, ${city.area.region}` : 'Місто зі спеціальним статусом', kind: 'city' });

export const centres: string[] = [...specialCities, ...regionRows.map(r => r.centre)]
  .filter((name, index, all) => all.indexOf(name) === index)
  .sort((a, b) => Number(b === 'Київ') - Number(a === 'Київ') || a.localeCompare(b, 'uk'));

const places: Place[] = [
  ...cities.map(cityPlace),
  ...regions.flatMap(r => r.raions.map(raion => ({ value: raion, title: raion, hint: r.name, kind: 'raion' as const }))),
  ...regions.map(r => ({ value: r.name, title: r.name, hint: r.raions.length < 5 ? `${r.raions.length} райони` : `${r.raions.length} районів`, kind: 'region' as const })),
];
const centreValues = new Set(centres);

const overlaps = (a: Area, b: Area) => a.region === b.region && (!a.raion || !b.raion || a.raion === b.raion);

const cache = new Map<string, Resolved>();
function resolve(text: string): Resolved {
  const cached = cache.get(text);
  if (cached) return cached;
  const [head = '', ...rest] = text.split(',').map(normalizePlace);
  const area = areas.get(head);
  let result: Resolved;
  if (area) result = { kind: area.kind, name: head, areas: [area.area] };
  else {
    const name = former.get(head) ?? head;
    const found = citiesByName.get(name) || [];
    const given = rest.map(part => areas.get(part)?.area).filter((a): a is Area => Boolean(a));
    if (given.length) {
      // «Рівне, Вінницька область» — це село, а не обласний центр: уточнення важливіше за збіг назви.
      const matching = found.filter(c => given.every(a => overlaps(a, c.area)));
      const raion = given.find(a => a.raion);
      result = { kind: 'city', name, areas: matching.length ? matching.map(c => c.area) : raion ? [raion] : given };
    } else {
      const centre = found.find(c => c.centre);
      result = { kind: 'city', name, areas: (centre ? [centre] : found).map(c => c.area) };
    }
  }
  if (cache.size > 2000) cache.clear();
  cache.set(text, result);
  return result;
}

/** Whether a listing's free-text city lies in the chosen city, raion or region. */
export function matchesPlace(listingCity: string, chosen: string) {
  if (!chosen.trim()) return true;
  const wanted = resolve(chosen);
  const actual = resolve(listingCity);
  if (wanted.kind === 'region') return actual.areas.some(a => a.region === wanted.areas[0].region);
  if (wanted.kind === 'raion') return actual.areas.some(a => a.raion === wanted.areas[0].raion);
  return actual.kind === 'city' && actual.name === wanted.name &&
    (!actual.areas.length || !wanted.areas.length || actual.areas.some(a => wanted.areas.some(b => overlaps(a, b))));
}

/**
 * The same rule as `matchesPlace`, split for a database index: a listing stores `placeKeys` of its city
 * and is found when it has at least one of `placeCriteria` of the chosen place.
 */
export function placeKeys(city: string) {
  if (!city.trim()) return [];
  const { kind, name, areas: known } = resolve(city);
  const keys = known.flatMap(a => [`область:${a.region}`, ...(a.raion ? [`район:${a.raion}`] : [])]);
  if (kind === 'city') keys.push(`місто:${name}`, ...(known.length ? known.flatMap(a => [`місто:${name}|${a.region}`, `місто:${name}|${a.region}|${a.raion ?? ''}`]) : [`місто:${name}|?`]));
  return [...new Set(keys)];
}
export function placeCriteria(chosen: string): string[] | null {
  if (!chosen.trim()) return null;
  const { kind, name, areas: known } = resolve(chosen);
  if (kind === 'region') return [`область:${known[0].region}`];
  if (kind === 'raion') return [`район:${known[0].raion}`];
  if (!known.length) return [`місто:${name}`];
  return [`місто:${name}|?`, ...known.flatMap(a => a.raion ? [`місто:${name}|${a.region}|${a.raion}`, `місто:${name}|${a.region}|`] : [`місто:${name}|${a.region}`])];
}

const metropolitan: Record<string, string> = { 'Київ': 'Київська область', 'Севастополь': 'Автономна Республіка Крим' };
/** 3 — the same place, 2 — the same raion, 1 — the same region, 0 — far away or unknown. */
export function closeness(a: string, b: string) {
  if (!a.trim() || !b.trim()) return 0;
  const x = resolve(a), y = resolve(b);
  if (x.kind === 'city' && matchesPlace(b, a)) return 3;
  const share = (key: (area: Area) => string | undefined) => x.areas.some(p => y.areas.some(q => key(p) !== undefined && key(p) === key(q)));
  return share(p => p.raion) ? 2 : share(p => metropolitan[p.region] ?? p.region) ? 1 : 0;
}

/** True when the raion (or at least the region) of this text is known. */
export const isKnownPlace = (text: string) => resolve(text).areas.length > 0;
export const regionOf = (text: string) => text.trim() ? resolve(text).areas[0]?.region ?? '' : '';

export function searchPlaces(query: string, limit = 30): Place[] {
  const q = normalizePlace(query);
  if (!q) return [];
  const renamed = [...former].filter(([old]) => old.startsWith(q)).map(([, name]) => name);
  const score = (p: Place) => {
    const title = normalizePlace(p.title);
    const starts = title.startsWith(q) || (p.kind === 'city' && renamed.includes(title));
    if (!starts && !title.includes(q)) return -1;
    return (title === q ? 0 : starts ? 10 : 20) + (centreValues.has(p.value) ? 0 : p.kind === 'city' ? 1 : p.kind === 'raion' ? 2 : 3);
  };
  return places.map(place => ({ place, rank: score(place) })).filter(x => x.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.place.title.localeCompare(b.place.title, 'uk'))
    .slice(0, limit).map(x => x.place);
}

/** Suggestions for the free-text city field: cities first, then raions after a comma («Шпанів, Рів…»). */
export function suggestCities(text: string, limit = 6): Place[] {
  const comma = text.indexOf(',');
  if (comma < 0) return text.trim().length < 2 ? [] : searchPlaces(text, 200).filter(p => p.kind === 'city').slice(0, limit);
  const head = text.slice(0, comma).trim();
  const tail = text.slice(comma + 1).trim();
  if (!head || !tail) return [];
  return searchPlaces(tail, 200).filter(p => p.kind === 'raion').slice(0, limit).map(p => ({ ...p, value: `${head}, ${p.value}` }));
}
