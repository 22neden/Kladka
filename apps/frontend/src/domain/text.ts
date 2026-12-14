/*
 * Пошук за словами, однаковий у застосунку й на сервері. Текст оголошення розкладаємо на слова, а в запиті
 * відкидаємо закінчення: «плитка» знаходить «плитки» й «плиточні», «електриком» — «електрика», «покрівельник» — «покрівельні».
 */
export const normalizeText = (text: string) => text.toLocaleLowerCase('uk').replace(/['`ʼ‘]/g, '’').replace(/ґ/g, 'г');

export const wordsOf = (text: string) => normalizeText(text).split(/[^\p{L}\p{N}’]+/u).map(w => w.replace(/^’+|’+$/g, '')).filter(Boolean);

/** Unique words for the index; single letters carry no meaning. */
export const termsOf = (parts: (string | null | undefined)[]) => [...new Set(parts.flatMap(part => part ? wordsOf(part) : []))].filter(w => w.length > 1);

// Закінчення від найдовшого і найкоротша основа, яку ще можна лишити: «щитка» → «щит», «дахи» → «дах».
const endings: [RegExp, number][] = [
  [/ни(?:к|ка|ки|ків|ця|ці|ком)$/, 4],
  [/(?:ами|ями|ими|ого|ому|ів|ом|ем|ам|ям|ах|ях|им|их|ей|к?[аеєиіїйоуюяь]+)$/, 4],
  [/(?:ок|к[аиоу])$/, 3],
  [/[аеиіїоуюя]$/, 3],
];
export function stem(word: string) {
  for (const [ending, min] of endings) {
    const short = word.replace(ending, '');
    if (short !== word && short.length >= min) return short;
  }
  return word;
}

const stopWords = new Set(['без', 'біля', 'від', 'для', 'до', 'за', 'зі', 'із', 'як', 'на', 'не', 'об', 'по', 'під', 'при', 'про', 'та', 'то', 'цей', 'чи', 'що',
  'потрібен', 'потрібна', 'потрібно', 'потрібні', 'треба', 'шукаю', 'знайти', 'майстер', 'майстра', 'майстри', 'майстрів', 'бригада', 'бригаду', 'бригади', 'бригад', 'послуга', 'послуги', 'роботи', 'робота']);

/** Word beginnings to look for. Service words are skipped unless the query has nothing else. */
export function queryStems(query: string) {
  const words = wordsOf(query).filter(w => w.length > 1);
  const meaningful = words.filter(w => !stopWords.has(w));
  return [...new Set((meaningful.length ? meaningful : words).map(stem))].slice(0, 8);
}

const has = (terms: string[], stem: string) => terms.some(t => t.startsWith(stem));
/** All words have to be found, or with `anyWord` at least one. */
export const matchesStems = (terms: string[], stems: string[], anyWord = false) => anyWord ? stems.some(s => has(terms, s)) : stems.every(s => has(terms, s));

/** How well the words fit: those from the title mean more than those mentioned somewhere in the text. */
export const textScore = (stems: string[], title: string[], terms: string[]) => stems.reduce((sum, s) => sum + (has(title, s) ? 20 : has(terms, s) ? 8 : 0), 0);
