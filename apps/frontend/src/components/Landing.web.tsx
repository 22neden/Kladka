import React, { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { C, categories, shadow, workItems } from '../theme';
import { Button, Icon, Row, T, type IconName } from './UI';
import { Dots, Glow } from './Decor';
import type { LandingProps } from './Landing';
import { privacyUrl as privacy, supportEmail as support, termsUrl as terms } from '../lib/links';

export const hasLanding = true;

/*
 * Web landing for signed-out visitors, adapted from the fintech brief to a construction marketplace.
 * Every claim below describes what the app actually does today: no store apps, no 24/7 promise,
 * no invented prices or user counts.
 */

const totalWorks = Object.values(workItems).reduce((sum, list) => sum + list.length, 0);
const COOKIE_KEY = 'kladka.storage-notice';

type SectionId = 'top' | 'how' | 'benefits' | 'mobile' | 'faq';

// Six "ticker" blocks under the hero: popular work directions with the number of work types each covers.
const tickers = (['rough', 'electric', 'plumbing', 'tile', 'painting', 'roof'] as const).map(id => {
  const c = categories.find(cat => cat.id === id)!;
  return { id, title: c.short, icon: c.icon as IconName, works: workItems[id]?.length ?? 0 };
});

const faq: [string, string][] = [
  ['Що таке Kladka.UA?', 'Майданчик, де замовники публікують заявки на будівельні роботи, а майстри й бригади — свої послуги. Ви знаходите одне одного, порівнюєте умови й домовляєтеся в чаті.'],
  ['Скільки коштує користування?', 'Реєстрація, публікація оголошень і заявок безкоштовні. Оплату за роботи ви погоджуєте напряму з виконавцем — Kladka.UA не проводить платежів.'],
  ['Як знайти майстра?', 'У пошуку є окремі розділи: послуги, майстри та бригади, заявки. Оберіть вид робіт, місто, ціну й критерії — наприклад, лише бригади, лише вільні зараз або з рейтингом від 4,0 — і порядок: рекомендовані, дешевші, за рейтингом.'],
  ['Звідки береться рейтинг?', 'З відгуків замовників. Відгук можна залишити лише після завершеного замовлення, один на кожне, і під ним стоїть ім’я автора.'],
  ['Як працюють рекомендації?', 'Вище показуємо ближчих до вас, відповідних до вашої заявки або фаху, з добрими відгуками й повнішими оголошеннями. Перегляди та листування не аналізуємо, платного просування немає.'],
  ['Як отримати пропозиції на свою заявку?', 'Опишіть задачу та бюджет. Майстри надсилають ціну й коментар, ви порівнюєте їх і приймаєте одну — так створюється замовлення зі статусами «у роботі» та «завершено».'],
  ['Чому моє оголошення не видно одразу?', 'Нові оголошення проходять перевірку. Після схвалення вони з’являються в каталозі, а до того їх бачите лише ви.'],
  ['Чи перевіряєте ви майстрів?', 'Ми модеруємо оголошення та реагуємо на скарги, але не перевіряємо особу чи кваліфікацію. Досвід у профілі вказується зі слів користувача — уточнюйте деталі в чаті й дивіться фото робіт.'],
  ['Як спілкуватися з виконавцем?', 'У вбудованому чаті. Можна надсилати текст і фото; фото з чату бачать лише його учасники.'],
  ['Що робити, якщо хтось поводиться недобросовісно?', 'Поскаржтеся на оголошення чи користувача і за потреби заблокуйте його — після цього він не зможе вам писати.'],
  ['Чи є мобільний застосунок?', 'Kladka.UA працює в браузері телефона: відкрийте сайт і додайте його на головний екран. Окремого застосунку в App Store чи Google Play поки немає.'],
  ['Як захищені мої дані?', 'Паролі не зберігаються у відкритому вигляді, вхід підтверджується кодом із пошти, а зміна пароля завершує інші сесії. Телефон і налаштування бачите лише ви.'],
  ['Чи можна видалити акаунт?', 'Так, у меню профілю. Разом з акаунтом видаляються ваші оголошення, фото та переписка.'],
  ['Як зв’язатися з підтримкою?', support ? `Напишіть нам на ${support} — опишіть питання, і ми відповімо.` : 'Контакт підтримки з’явиться тут після запуску сервісу.'],
];

function useStorageNotice() {
  const [seen, setSeen] = useState(() => { try { return window.localStorage.getItem(COOKIE_KEY) === '1'; } catch { return true; } });
  const accept = () => { try { window.localStorage.setItem(COOKIE_KEY, '1'); } catch { /* private mode */ } setSeen(true); };
  return { seen, accept };
}

function Section({ id, onLayout, children, tint = false }: { id: SectionId; onLayout: (id: SectionId, e: LayoutChangeEvent) => void; children: React.ReactNode; tint?: boolean }) {
  return <View onLayout={e => onLayout(id, e)} style={{ backgroundColor: tint ? C.card : 'transparent', position: 'relative', overflow: 'hidden' }}>{children}</View>;
}

function Eyebrow({ children }: { children: string }) {
  return <T weight="bold" style={{ color: C.accent, fontSize: 12, letterSpacing: 2, marginBottom: 12 }}>{children}</T>;
}

function Feature({ icon, title, body }: { icon: IconName; title: string; body: string }) {
  return <View style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-start' }}>
    <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={20} color={C.accent} /></View>
    <View style={{ flex: 1, gap: 4 }}><T weight="bold" style={{ fontSize: 16 }}>{title}</T><T style={{ color: C.muted, lineHeight: 22 }}>{body}</T></View>
  </View>;
}

/** Placeholder mockup of a listing card with an incoming offer (no real data). */
function OfferMockup() {
  return <View style={{ width: 340, maxWidth: '100%', alignSelf: 'center', gap: 14 }}>
    <View style={{ backgroundColor: C.card, borderRadius: 24, padding: 18, gap: 12, boxShadow: shadow.lift, transform: [{ rotate: '-2deg' }] }}>
      <Row style={{ gap: 8 }}><View style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: C.accentSoft }}><T weight="bold" style={{ fontSize: 10, color: C.accent }}>ЗАЯВКА · ПЛИТКА</T></View><T style={{ fontSize: 11, color: C.muted }}>Рівне</T></Row>
      <T weight="bold" style={{ fontSize: 18, lineHeight: 24 }}>Покласти плитку у ванній, 20 м²</T>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: C.raised, width: '90%' }} />
      <View style={{ height: 8, borderRadius: 4, backgroundColor: C.raised, width: '65%' }} />
    </View>
    <View style={{ backgroundColor: C.card, borderRadius: 20, padding: 16, gap: 10, marginLeft: 40, boxShadow: shadow.soft, borderWidth: 1, borderColor: C.accentLine }}>
      <Row style={{ gap: 10 }}><View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' }}><Icon name="tool" size={16} color={C.dark} /></View><View style={{ flex: 1 }}><T weight="bold" style={{ fontSize: 13 }}>Нова пропозиція</T><T style={{ fontSize: 11, color: C.muted }}>Майстер · приклад</T></View><Icon name="check-circle" size={20} color={C.accent} /></Row>
      <Row style={{ gap: 8 }}><View style={{ flex: 1, height: 36, borderRadius: 12, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' }}><T weight="bold" style={{ fontSize: 12, color: C.dark }}>Прийняти</T></View><View style={{ flex: 1, height: 36, borderRadius: 12, backgroundColor: C.raised, alignItems: 'center', justifyContent: 'center' }}><T weight="bold" style={{ fontSize: 12 }}>Написати</T></View></Row>
    </View>
  </View>;
}

/** Placeholder phone with a miniature catalog. */
function PhoneMockup() {
  return <View style={{ width: 230, height: 460, borderRadius: 40, borderWidth: 9, borderColor: C.text, backgroundColor: C.bg, overflow: 'hidden', boxShadow: shadow.lift, alignSelf: 'center' }}>
    <View style={{ alignSelf: 'center', width: 70, height: 18, borderRadius: 10, backgroundColor: C.text, marginTop: 8 }} />
    <View style={{ padding: 14, gap: 10 }}>
      <Row style={{ gap: 6 }}><View style={{ width: 20, height: 20, borderRadius: 6, backgroundColor: C.lime }} /><T weight="display" style={{ fontSize: 9 }}>KLADKA.UA</T></Row>
      <T weight="display" style={{ fontSize: 17, lineHeight: 20 }}>Знайдіть.{'\n'}Порівняйте.{'\n'}Зробіть.</T>
      <View style={{ height: 26, borderRadius: 10, backgroundColor: C.card, borderWidth: 1, borderColor: C.line }} />
      {[0, 1].map(i => <View key={i} style={{ backgroundColor: C.card, borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: C.line }}>
        <View style={{ height: 70, backgroundColor: i ? C.raised : C.accentSoft }} />
        <View style={{ padding: 8, gap: 5 }}><View style={{ height: 6, width: '80%', borderRadius: 3, backgroundColor: C.line }} /><View style={{ height: 6, width: '40%', borderRadius: 3, backgroundColor: C.lime }} /></View>
      </View>)}
    </View>
  </View>;
}

export function Landing({ form, formTitle, formSubtitle, onRegister, onLogin }: LandingProps) {
  const { width } = useWindowDimensions();
  const wide = width >= 980, mid = width >= 700;
  const pad = wide ? 56 : mid ? 36 : 20;
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef<Partial<Record<SectionId, number>>>({});
  const [open, setOpen] = useState<number | null>(0);
  const notice = useStorageNotice();
  const onLayout = (id: SectionId, e: LayoutChangeEvent) => { offsets.current[id] = e.nativeEvent.layout.y; };
  const go = (id: SectionId) => scroll.current?.scrollTo({ y: Math.max(0, (offsets.current[id] ?? 0) - 12), animated: true });
  // The form sits beside the hero on desktop and below it on phones, so scroll to the card itself.
  const toForm = () => { const card = document.getElementById('auth'); if (card) card.scrollIntoView({ behavior: 'smooth', block: wide ? 'center' : 'start' }); else go('top'); };
  // Поле для коду з листа коротше за форму реєстрації: без цього на телефоні воно лишається вище за екран.
  useEffect(() => { const card = document.getElementById('auth'); if (card && card.getBoundingClientRect().top < 0) card.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [formTitle]);
  const register = () => { onRegister(); toForm(); };
  const login = () => { onLogin(); toForm(); };
  const inner = { width: '100%' as const, maxWidth: 1180, alignSelf: 'center' as const, paddingHorizontal: pad };
  const h2 = { fontSize: wide ? 44 : 32, lineHeight: wide ? 52 : 39, letterSpacing: -1.2, marginBottom: 14 };
  const cols = { flexDirection: (mid ? 'row' : 'column') as 'row' | 'column', gap: 18 };
  const colItem = (_n: number) => (mid ? { flex: 1 } : {});
  const nav: [SectionId, string][] = [['how', 'Як це працює'], ['benefits', 'Переваги'], ['mobile', 'На телефоні'], ['faq', 'Питання']];

  return <View style={{ flex: 1, backgroundColor: C.bg }}>
    <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: notice.seen ? 0 : 90 }}>
      {/* 0. Навігація */}
      <View style={[inner, { paddingVertical: 18 }]}>
        <Row style={{ justifyContent: 'space-between', gap: 16 }}>
          <Row style={{ gap: 10 }}><View style={{ backgroundColor: C.lime, borderRadius: 12, padding: 9 }}><Icon name="layers" size={18} color={C.dark} /></View><T weight="display" style={{ fontSize: 20 }}>Kladka<T weight="display" style={{ fontSize: 20, color: C.accent }}>.UA</T></T></Row>
          {wide ? <Row style={{ gap: 28 }}>{nav.map(([id, title]) => <Pressable key={id} accessibilityRole="link" onPress={() => go(id)}><T weight="medium" style={{ color: C.muted }}>{title}</T></Pressable>)}</Row> : null}
          <Button title="Вхід" variant="secondary" icon="log-in" onPress={login} style={{ minHeight: 44, paddingHorizontal: 16 }} />
        </Row>
      </View>

      {/* 1. Hero: заголовок, підзаголовок, дві CTA і форма входу/реєстрації */}
      <Section id="top" onLayout={onLayout}>
        <Dots fade={wide ? 'right' : 'center'} />
        <View style={[inner, { flexDirection: wide ? 'row' : 'column', gap: wide ? 56 : 32, paddingTop: wide ? 40 : 16, paddingBottom: 40, alignItems: wide ? 'center' : 'stretch' }]}>
          <View style={{ flex: wide ? 1.1 : undefined, gap: 20 }}>
            <Eyebrow>БУДІВЕЛЬНИЙ МАРКЕТПЛЕЙС УКРАЇНИ</Eyebrow>
            <T weight="display" style={{ fontSize: wide ? 64 : mid ? 52 : 40, lineHeight: wide ? 70 : mid ? 58 : 46, letterSpacing: -2, marginTop: -12 }}>Ремонт без{'\n'}зайвих кроків.</T>
            <T style={{ fontSize: wide ? 19 : 16, lineHeight: wide ? 30 : 25, color: C.muted, maxWidth: 520 }}>Опублікуйте заявку, отримайте пропозиції від майстрів і домовтеся в чаті. Для тих, хто робить ремонт уперше, і для тих, хто будує щодня.</T>
            <Row style={{ gap: 12, flexWrap: 'wrap' }}>
              <Button title="Почати зараз" icon="arrow-right" onPress={register} style={{ paddingHorizontal: 26 }} />
              <Button title="Застосунок на телефоні" icon="smartphone" variant="secondary" onPress={() => go('mobile')} style={{ paddingHorizontal: 22 }} />
            </Row>
            <Row style={{ gap: 18, flexWrap: 'wrap', marginTop: 4 }}>
              {[['shield', 'Модерація оголошень'], ['message-circle', 'Чат без посередників'], ['gift', 'Безкоштовно']].map(([icon, text]) => <Row key={text} style={{ gap: 7 }}><Icon name={icon as IconName} size={15} color={C.accent} /><T style={{ fontSize: 13, color: C.muted }}>{text}</T></Row>)}
            </Row>
          </View>
          <View nativeID="auth" style={{ width: wide ? 440 : '100%', maxWidth: 520, alignSelf: 'center', position: 'relative' }}>
            <Glow size={wide ? 560 : 420} top={-90} left={wide ? -60 : -40} />
            <View style={{ backgroundColor: C.card, borderRadius: 30, padding: mid ? 28 : 20, gap: 18, boxShadow: shadow.lift, borderWidth: 1, borderColor: C.line }}>
              <View style={{ gap: 6 }}><T weight="display" style={{ fontSize: 26, lineHeight: 32, letterSpacing: -0.6 }}>{formTitle}</T><T style={{ color: C.muted, fontSize: 13, lineHeight: 20 }}>{formSubtitle}</T></View>
              {form}
            </View>
          </View>
        </View>
        {/* 6 тікер-блоків: популярні напрями робіт */}
        <View style={[inner, { paddingBottom: 56 }]}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {tickers.map(t => <View key={t.id} style={{ flexGrow: 1, flexBasis: wide ? '15%' : mid ? '30%' : '45%', backgroundColor: C.card, borderRadius: 20, padding: 16, gap: 10, borderWidth: 1, borderColor: C.line, boxShadow: shadow.soft }}>
              <Row style={{ justifyContent: 'space-between' }}><View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={t.icon} size={17} color={C.accent} /></View><Icon name="arrow-up-right" size={16} color={C.muted} /></Row>
              <T weight="bold" style={{ fontSize: 15 }}>{t.title}</T>
              <T style={{ fontSize: 12, color: C.accent }}>{t.works} видів робіт</T>
            </View>)}
          </View>
        </View>
      </Section>

      {/* 2. Як це працює: мокап заявки з пропозицією + 3 переваги */}
      <Section id="how" onLayout={onLayout} tint>
        <View style={[inner, { flexDirection: wide ? 'row' : 'column', gap: 48, paddingVertical: wide ? 96 : 64, alignItems: 'center' }]}>
          <View style={{ flex: wide ? 1 : undefined, width: '100%', minHeight: 330, justifyContent: 'center', position: 'relative' }}>
            <Glow size={460} top={-60} left={wide ? 20 : -40} opacity={0.8} />
            <OfferMockup />
          </View>
          <View style={{ flex: wide ? 1 : undefined, gap: 22, width: '100%' }}>
            <View><Eyebrow>ЗАЯВКА → ПРОПОЗИЦІЇ → ЗАМОВЛЕННЯ</Eyebrow><T weight="display" style={h2}>Одна заявка — кілька пропозицій.</T><T style={{ color: C.muted, fontSize: 16, lineHeight: 26 }}>Опишіть роботу один раз. Майстри самі запропонують ціну, а ви оберете найкращу умову.</T></View>
            <Feature icon="send" title="Пропозиції від майстрів" body="Ціна й коментар від кожного виконавця в одному списку." />
            <Feature icon="message-circle" title="Чат і фото" body="Уточнюйте деталі та надсилайте фото прямо в застосунку." />
            <Feature icon="check-circle" title="Статус замовлення" body="Прийнято, у роботі, завершено — завжди видно, де ви зараз." />
            <Button title="Створити заявку" icon="plus" onPress={register} style={{ alignSelf: 'flex-start', paddingHorizontal: 24, marginTop: 6 }} />
          </View>
        </View>
      </Section>

      {/* 3. Переваги платформи: 3 блурби + 3 стат-блоки */}
      <Section id="benefits" onLayout={onLayout}>
        <View style={[inner, { paddingVertical: wide ? 96 : 64, gap: 36 }]}>
          <View style={{ maxWidth: 680 }}><Eyebrow>ПЕРЕВАГИ</Eyebrow><T weight="display" style={h2}>Усе для ремонту — в одному місці.</T></View>
          <View style={cols}>
            {([['search', 'Точний пошук', 'Послуги, майстри й бригади за видом робіт, містом, ціною та рейтингом.'], ['shield', 'Безпечніше разом', 'Модерація, скарги й блокування захищають від спаму.'], ['user-check', 'Профілі майстрів', 'Фах, досвід, фото робіт і відгуки замовників ще до першого повідомлення.']] as const).map(([icon, title, body]) =>
              <View key={title} style={[colItem(3), { backgroundColor: C.card, borderRadius: 24, padding: 24, gap: 12, borderWidth: 1, borderColor: C.line, boxShadow: shadow.soft }]}><View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={22} color={C.dark} /></View><T weight="bold" style={{ fontSize: 18 }}>{title}</T><T style={{ color: C.muted, lineHeight: 23 }}>{body}</T></View>)}
          </View>
          <View style={cols}>
            {([[String(categories.length), 'напрямів робіт'], [`${totalWorks}+`, 'видів робіт у пошуку'], ['0 ₴', 'за розміщення оголошень']] as const).map(([n, label]) =>
              <View key={label} style={[colItem(3), { borderRadius: 24, padding: 24, backgroundColor: C.text, gap: 6 }]}><T weight="display" style={{ fontSize: 46, lineHeight: 52, color: C.lime, letterSpacing: -1.5 }}>{n}</T><T style={{ color: '#C9CEC3', fontSize: 15 }}>{label}</T></View>)}
          </View>
        </View>
      </Section>

      {/* 4. Мобільна версія: телефон + інструкція (магазинів застосунків поки немає) */}
      <Section id="mobile" onLayout={onLayout} tint>
        <View style={[inner, { flexDirection: wide ? 'row-reverse' : 'column', gap: 48, paddingVertical: wide ? 96 : 64, alignItems: 'center' }]}>
          <View style={{ flex: wide ? 1 : undefined, position: 'relative', alignItems: 'center', width: '100%' }}><Glow size={480} top={-20} left={wide ? 40 : -60} /><PhoneMockup /></View>
          <View style={{ flex: wide ? 1 : undefined, gap: 18, width: '100%' }}>
            <Eyebrow>НА ТЕЛЕФОНІ</Eyebrow>
            <T weight="display" style={[h2, { marginTop: -12 }]}>Kladka.UA завжди під рукою.</T>
            <T style={{ color: C.muted, fontSize: 16, lineHeight: 26 }}>Відкрийте сайт у браузері телефона — інтерфейс створено насамперед для смартфонів. Додайте його на головний екран, щоб запускати як застосунок.</T>
            {[['1', 'Відкрийте сайт у Safari або Chrome на телефоні'], ['2', 'Натисніть «Поділитися» → «На початковий екран»'], ['3', 'Увійдіть тим самим акаунтом — дані синхронізуються']].map(([n, text]) => <Row key={n} style={{ gap: 14 }}><View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' }}><T weight="bold" style={{ color: C.accent }}>{n}</T></View><T style={{ flex: 1 }}>{text}</T></Row>)}
            <T style={{ color: C.muted, fontSize: 12 }}>Застосунків в App Store і Google Play поки немає.</T>
          </View>
        </View>
      </Section>

      {/* 5. Швидка заявка (аналог Lite-режиму) */}
      <View style={[inner, { paddingVertical: 48 }]}>
        <View style={{ backgroundColor: C.lime, borderRadius: 32, padding: wide ? 48 : 28, flexDirection: mid ? 'row' : 'column', gap: 24, alignItems: mid ? 'center' : 'flex-start', overflow: 'hidden', position: 'relative', boxShadow: shadow.glow }}>
          <View style={{ flex: mid ? 1 : undefined, gap: 10 }}><T weight="display" style={{ fontSize: wide ? 36 : 28, lineHeight: wide ? 42 : 34, color: C.dark, letterSpacing: -1 }}>Швидка заявка за 2 хвилини.</T><T style={{ color: C.dark, fontSize: 16, lineHeight: 24, opacity: 0.8 }}>Назва, опис, місто й бюджет — решту майстри уточнять самі.</T></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Почати заявку" onPress={register} style={({ pressed }) => ({ backgroundColor: C.dark, borderRadius: 18, paddingHorizontal: 26, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, opacity: pressed ? 0.85 : 1 })}><T weight="bold" style={{ color: C.white }}>Почати заявку</T><Icon name="arrow-right" size={18} color={C.lime} /></Pressable>
        </View>
      </View>

      {/* 6. FAQ: акордеон + кнопка зв'язку з підтримкою */}
      <Section id="faq" onLayout={onLayout}>
        <View style={[inner, { paddingVertical: wide ? 80 : 56, flexDirection: wide ? 'row' : 'column', gap: 40 }]}>
          <View style={{ width: wide ? 340 : '100%', gap: 16 }}>
            <Eyebrow>ПИТАННЯ Й ВІДПОВІДІ</Eyebrow>
            <T weight="display" style={[h2, { marginTop: -12 }]}>Часті питання.</T>
            <T style={{ color: C.muted, lineHeight: 24 }}>Не знайшли відповідь? Напишіть нам — допоможемо розібратися.</T>
            {support ? <Button title="Написати в підтримку" icon="mail" variant="secondary" onPress={() => { void Linking.openURL('mailto:' + support); }} style={{ alignSelf: 'flex-start', paddingHorizontal: 20 }} /> : null}
          </View>
          <View style={{ flex: 1, gap: 10 }}>
            {faq.map(([q, a], i) => {
              const expanded = open === i;
              return <View key={q} style={{ backgroundColor: C.card, borderRadius: 20, borderWidth: 1, borderColor: expanded ? C.accentLine : C.line, overflow: 'hidden' }}>
                <Pressable accessibilityRole="button" accessibilityState={{ expanded }} aria-expanded={expanded} onPress={() => setOpen(expanded ? null : i)} style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => ({ flexDirection: 'row', alignItems: 'center', gap: 16, padding: 20, backgroundColor: hovered || pressed ? C.raised : 'transparent' })}>
                  <T weight="bold" style={{ flex: 1, fontSize: 16 }}>{q}</T>
                  <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: expanded ? C.lime : C.raised, alignItems: 'center', justifyContent: 'center' }}><Icon name={expanded ? 'minus' : 'plus'} size={16} color={expanded ? C.dark : C.text} /></View>
                </Pressable>
                {expanded ? <T style={{ color: C.muted, lineHeight: 24, paddingHorizontal: 20, paddingBottom: 20, marginTop: -4 }}>{a}</T> : null}
              </View>;
            })}
          </View>
        </View>
      </Section>

      {/* 7. Чому ми: Простота, Надійність, Розвиток */}
      <View style={{ backgroundColor: C.card }}>
        <View style={[inner, { paddingVertical: wide ? 96 : 64, gap: 32 }]}>
          <View style={{ maxWidth: 640 }}><Eyebrow>ЧОМУ KLADKA.UA</Eyebrow><T weight="display" style={h2}>Будуємо зв’язки, а не бар’єри.</T></View>
          <View style={cols}>
            {([['feather', 'Простота', 'Зрозумілі кроки від першої заявки до завершеного замовлення — без зайвих форм.'], ['lock', 'Надійність', 'Модерація, скарги, блокування й захищений вхід за кодом із пошти.'], ['trending-up', 'Розвиток', 'Kladka.UA росте разом зі спільнотою: пишіть, чого вам бракує, — це впливає на наступні оновлення.']] as const).map(([icon, title, body], i) =>
              <View key={title} style={[colItem(3), { borderRadius: 26, padding: 28, gap: 14, backgroundColor: i === 1 ? C.accentSoft : C.bg, borderWidth: 1, borderColor: i === 1 ? C.accentLine : C.line }]}><Icon name={icon} size={26} color={C.accent} /><T weight="display" style={{ fontSize: 24 }}>{title}</T><T style={{ color: C.muted, lineHeight: 24 }}>{body}</T></View>)}
          </View>
        </View>
      </View>

      {/* 8. Фінальний CTA */}
      <View style={{ position: 'relative', overflow: 'hidden' }}>
        <Dots />
        <Glow size={620} top={-140} left={wide ? width / 2 - 310 : -120} opacity={0.9} />
        <View style={[inner, { paddingVertical: wide ? 120 : 80, alignItems: 'center', gap: 22 }]}>
          <T weight="display" style={{ fontSize: wide ? 56 : 36, lineHeight: wide ? 62 : 42, letterSpacing: -1.6, textAlign: 'center', maxWidth: 760 }}>Зробіть перший крок до свого простору.</T>
          <T style={{ color: C.muted, fontSize: 16, textAlign: 'center', maxWidth: 520 }}>Реєстрація займає хвилину — і можна публікувати першу заявку чи послугу.</T>
          <Button title="Реєстрація" icon="arrow-right" onPress={register} style={{ paddingHorizontal: 34 }} />
        </View>
      </View>

      {/* 9. Футер */}
      <View style={{ backgroundColor: C.text }}>
        <View style={[inner, { paddingVertical: 48, gap: 32 }]}>
          <View style={{ flexDirection: mid ? 'row' : 'column', justifyContent: 'space-between', gap: 28 }}>
            <View style={{ gap: 12, maxWidth: 320 }}>
              <Row style={{ gap: 10 }}><View style={{ backgroundColor: C.lime, borderRadius: 10, padding: 7 }}><Icon name="layers" size={16} color={C.dark} /></View><T weight="display" style={{ fontSize: 18, color: C.white }}>Kladka.UA</T></Row>
              <T style={{ color: '#AEB4A8', lineHeight: 22, fontSize: 13 }}>Майданчик, що поєднує людей, які створюють простір, із тими, кому потрібна їхня майстерність.</T>
            </View>
            <View style={{ gap: 10 }}>
              <T weight="bold" style={{ color: C.white }}>Навігація</T>
              {nav.map(([id, title]) => <Pressable key={id} accessibilityRole="link" onPress={() => go(id)}><T style={{ color: '#AEB4A8', fontSize: 13 }}>{title}</T></Pressable>)}
            </View>
            <View style={{ gap: 10 }}>
              <T weight="bold" style={{ color: C.white }}>Документи й контакти</T>
              {([['Умови використання', terms], ['Політика приватності', privacy], [support || '', support ? 'mailto:' + support : undefined]] as const).filter(([, url]) => url).map(([title, url]) => <Pressable key={title} accessibilityRole="link" onPress={() => { void Linking.openURL(url!); }}><T style={{ color: '#AEB4A8', fontSize: 13 }}>{title}</T></Pressable>)}
            </View>
          </View>
          <View style={{ height: 1, backgroundColor: '#2A3026' }} />
          <T style={{ color: '#7F8779', fontSize: 12 }}>© {new Date().getFullYear()} Kladka.UA · Разом будуємо більше</T>
        </View>
      </View>
    </ScrollView>

    {/* Повідомлення про локальне сховище (cookies не використовуються) */}
    {!notice.seen ? <View style={{ position: 'absolute', left: 16, right: 16, bottom: 16, alignItems: 'center' }}>
      <View style={{ maxWidth: 720, width: '100%', backgroundColor: C.card, borderRadius: 20, padding: 16, flexDirection: mid ? 'row' : 'column', gap: 12, alignItems: mid ? 'center' : 'stretch', boxShadow: shadow.lift, borderWidth: 1, borderColor: C.line }}>
        <Row style={{ gap: 12, flex: mid ? 1 : undefined, alignItems: 'flex-start' }}><Icon name="info" size={18} color={C.accent} /><T style={{ flex: 1, fontSize: 13, lineHeight: 20, color: C.muted }}>Ми не використовуємо рекламні cookies. Браузер зберігає лише дані входу й налаштування, щоб ви залишалися в акаунті.</T></Row>
        <Button title="Зрозуміло" onPress={notice.accept} style={{ minHeight: 44, paddingHorizontal: 20 }} />
      </View>
    </View> : null}
  </View>;
}
