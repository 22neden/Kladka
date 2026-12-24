import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { C, categoryIcon } from '../theme';
import { Button, CardButton, Chip, Empty, Grid, Header, Icon, Notice, Page, panel, PillTabs, Place, Row, Status, T, Thumb, type IconName, type Tone } from '../components/UI';
import { OrderActions } from '../components/Orders';
import { customerProjects, groupOf, providerProjects, STAGES, stageOf, type Group, type OfferState, type Project, type RequestState } from '../domain/projects';
import { neededByLabel } from '../domain/dates';
import { money, plural } from '../domain/logic';
import type { Order, Route } from '../domain/types';
import { useStore } from '../state/AppStore';
import { usePerson } from '../state/search';

type Side = 'customer' | 'provider';
const day = (value: string) => new Date(value).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' });
const offersLabel = (n: number) => `${n} ${plural(n, 'пропозиція', 'пропозиції', 'пропозицій')} від майстрів`;
const urgencyLabel = { urgent: 'Терміново', week: 'Потрібно до тижня', month: 'Потрібно до місяця' };
const looks: Record<RequestState | OfferState, [title: string, tone: Tone, icon: IconName]> = {
  moderation: ['На модерації', 'amber', 'clock'], rejected: ['Відхилено', 'red', 'alert-circle'], hidden: ['Приховано', 'plain', 'eye-off'],
  search: ['Чекаємо на пропозиції', 'green', 'search'], waiting: ['Очікує рішення замовника', 'amber', 'clock'], withdrawn: ['Відкликано', 'plain', 'x'],
  chosen: ['Майстра обрано', 'blue', 'user-check'], work: ['В роботі', 'blue', 'tool'], done: ['Завершено', 'green', 'check-circle'], closed: ['Закрито', 'plain', 'check'], cancelled: ['Скасовано', 'plain', 'slash'],
};
const stageTexts = ['', 'Домовилися, роботи ще не почалися', 'Роботи тривають', 'Роботи завершено'];

/** The server knows the stage of an order, not a percentage, so the bar has one part per stage. */
function Stages({ order }: { order: Order }) {
  const stage = stageOf(order);
  if (!stage) return null;
  return <View accessible accessibilityLabel={`Етап ${stage} з ${STAGES}. ${stageTexts[stage]}`} style={{ gap: 7 }}>
    <Row style={{ justifyContent: 'space-between', gap: 10 }}><T weight="medium" style={{ flexShrink: 1, fontSize: 12, lineHeight: 17 }}>{stageTexts[stage]}</T><T style={{ fontSize: 12, lineHeight: 17, color: C.muted }}>Етап {stage} з {STAGES}</T></Row>
    <Row style={{ gap: 4 }}>{Array.from({ length: STAGES }, (_, i) => <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i < stage ? C.accent : C.line }} />)}</Row>
  </View>;
}

function ProjectCard({ project, side, navigate }: { project: Project; side: Side; navigate: (route: Route) => void }) {
  const store = useStore();
  const { listing, order, offer, state, waiting } = project;
  const customer = side === 'customer';
  const peer = usePerson(order ? customer ? order.provider_id : order.customer_id : listing && !customer ? listing.owner_id : '');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const go = listing ? () => navigate({ name: 'listing', id: listing.id }) : undefined;
  const [label, tone, icon] = looks[state];
  const title = listing?.title || (order ? 'Будівельний проєкт' : 'Заявка недоступна');
  // Виконавець бачить «Вас обрано», а не «Майстра обрано».
  const status = waiting && state === 'search' ? offersLabel(waiting) : state === 'chosen' && !customer ? 'Вас обрано' : customer && peer?.name && (state === 'chosen' || state === 'work') ? `${label} — ${peer.name}` : label;
  const price = order ? ['Погоджена ціна', money(order.agreed_price, order.unit)] : offer ? ['Ваша ціна', money(offer.price, offer.unit)] : ['Бюджет', listing?.price == null ? 'договірний' : money(listing.price, listing.unit)];
  async function withdraw() {
    setBusy(true); setError('');
    try { await store.updateOfferStatus(offer!.id, 'withdrawn'); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  return <View style={[panel, { padding: 15, gap: 12, marginBottom: 14 }]}>
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${status}`} disabled={!go} onPress={go} style={({ pressed }) => ({ gap: 11, opacity: pressed ? 0.75 : 1 })}>
      <Row style={{ alignItems: 'flex-start', gap: 12 }}>
        <View style={{ flex: 1, gap: 6 }}>
          <T weight="bold" numberOfLines={3} style={{ fontSize: 16, lineHeight: 22 }}>{title}</T>
          {listing ? <Place city={listing.city} /> : null}
          <T style={{ fontSize: 13.5, lineHeight: 20 }}>{price[0]}: <T weight="bold" style={{ fontSize: 13.5, lineHeight: 20 }}>{price[1]}</T></T>
          {!customer && peer?.name ? <T style={{ fontSize: 12.5, lineHeight: 18, color: C.muted }}>Замовник: {peer.name}</T> : null}
        </View>
        {listing ? <Thumb uri={listing.images[0]} icon={categoryIcon(listing.category)} size={76} /> : null}
      </Row>
      <Row style={{ justifyContent: 'space-between', gap: 10 }}><View style={{ flexShrink: 1 }}><Status title={status} tone={tone} icon={waiting && state === 'search' ? 'users' : icon} /></View><T style={{ fontSize: 12, lineHeight: 17, color: C.muted }}>{day(project.date)}</T></Row>
      {listing?.needed_by ? <Row style={{ gap: 5 }}><Icon name="calendar" size={14} color={C.muted} /><T style={{ fontSize: 12, lineHeight: 17, color: C.muted }}>{neededByLabel(listing)}</T></Row> : listing?.urgency && state === 'search' ? <T style={{ fontSize: 12, lineHeight: 17, color: C.muted }}>{urgencyLabel[listing.urgency]}</T> : null}
      {state === 'rejected' && customer && listing?.moderation_note ? <T style={{ fontSize: 12.5, lineHeight: 18, color: C.danger }}>Причина: {listing.moderation_note}</T> : null}
      {offer?.message ? <T numberOfLines={3} style={{ fontSize: 13, lineHeight: 19, color: C.muted }}>{offer.message}</T> : null}
      {order ? <Stages order={order} /> : null}
    </Pressable>
    {state === 'search' && go ? <CardButton title={waiting ? `Переглянути пропозиції (${waiting})` : 'Відкрити заявку'} onPress={go} /> : null}
    {state === 'rejected' && customer && listing ? <CardButton title="Виправити заявку" icon="edit" onPress={() => navigate({ name: 'edit', id: listing.id })} /> : null}
    {state === 'waiting' ? <Row style={{ gap: 9 }}>{go ? <View style={{ flex: 1 }}><CardButton title="Відкрити заявку" onPress={go} /></View> : null}<View style={{ flex: 1 }}><CardButton title="Відкликати" disabled={busy} onPress={() => { void withdraw(); }} /></View></Row> : null}
    {order && state !== 'cancelled' ? <><CardButton title={state !== 'done' ? 'Керувати замовленням' : customer ? 'Відгук і чат' : 'Чат із замовником'} expanded={open} onPress={() => setOpen(on => !on)} />{open ? <OrderActions order={order} listing={listing} navigate={navigate} /> : null}</> : null}
    {error ? <T accessibilityRole="alert" style={{ color: C.danger, fontSize: 13 }}>{error}</T> : null}
  </View>;
}

export function RequestsScreen({ navigate }: { navigate: (route: Route) => void }) {
  const store = useStore();
  const uid = store.profile.id;
  const [side, setSide] = useState<Side>(store.profile.role === 'professional' ? 'provider' : 'customer');
  const [group, setGroup] = useState<Group | 'all'>('all');
  const { listings, offers, orders } = store;
  const customer = side === 'customer';
  const projects = useMemo<Project[]>(() => (customer ? customerProjects : providerProjects)({ uid, listings, offers, orders }), [customer, uid, listings, offers, orders]);
  const count = (id: Group) => projects.filter(p => groupOf(p) === id).length;
  const shown = group === 'all' ? projects : projects.filter(p => groupOf(p) === group);
  const chips: [Group | 'all', string][] = [['all', 'Всі'], ['search', `${customer ? 'У пошуку' : 'На розгляді'} (${count('search')})`], ['work', `В роботі (${count('work')})`], ['done', 'Завершені']];
  return <Page full>
    <Header title="Мої заявки та проєкти" center />
    <ScrollView refreshControl={<RefreshControl refreshing={store.syncing} onRefresh={() => { void store.refresh(); }} tintColor={C.accent} />} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 30 }}>
      <PillTabs value={side} options={[['customer', 'Я замовник'], ['provider', 'Я виконавець']]} onChange={next => { setSide(next); setGroup('all'); }} />
      <T accessibilityRole="header" weight="display" style={{ fontSize: 20, lineHeight: 27, marginTop: 20 }}>{customer ? 'Я замовник' : 'Я виконавець'}</T>
      <T style={{ fontSize: 14, color: C.muted, marginBottom: 12 }}>{customer ? 'Мої заявки' : 'Мої пропозиції та замовлення'}</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, marginBottom: 16, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
        {chips.map(([id, title]) => <Chip key={id} title={title} soft active={group === id} onPress={() => setGroup(id)} />)}
      </ScrollView>
      {shown.length ? <Grid max={2}>{shown.map(p => <ProjectCard key={p.id} project={p} side={side} navigate={navigate} />)}</Grid>
        : projects.length ? <Empty icon="clipboard" title="Тут поки порожньо" body="У цьому розділі немає жодного запису." action={<Button title="Показати всі" variant="secondary" onPress={() => setGroup('all')} />} />
        : customer ? <Empty title="Створіть першу заявку" body="Опишіть будівельну задачу — майстри побачать її та надішлють свої пропозиції." icon="clipboard" action={<Button title="Створити заявку" icon="plus" onPress={() => navigate({ name: 'edit', kind: 'request' })} />} />
        : <Empty title="Пропозицій ще немає" body="Відкрийте заявку в пошуку та запропонуйте свої будівельні послуги." icon="send" action={<Button title="Знайти роботу" icon="briefcase" onPress={() => navigate({ name: 'search', kind: 'request', browse: true })} />} />}
      {!store.remote ? <Notice>Локальний режим: заявки та пропозиції зберігаються лише на цьому пристрої.</Notice> : null}
    </ScrollView>
  </Page>;
}
