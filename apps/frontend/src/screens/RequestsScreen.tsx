import React, { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { C } from '../theme';
import { Button, Chip, Empty, Header, ListingCard, Notice, Page, Row, T } from '../components/UI';
import { OrderActions, offerStatusLabel, orderStatusLabel } from '../components/Orders';
import { useStore } from '../state/AppStore';
import { money } from '../domain/logic';
import type { Route } from '../domain/types';

type Section = 'requests' | 'offers' | 'orders';
const card = { backgroundColor: C.card, borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: 16, marginBottom: 12, gap: 10 };

export function RequestsScreen({ navigate }: { navigate: (route: Route) => void }) {
  const store = useStore();
  const uid = store.profile.id;
  const [section, setSection] = useState<Section>('requests');
  const [busy, setBusy] = useState('');
  const [actionError, setActionError] = useState('');
  const ownRequests = useMemo(() => store.listings.filter(listing => listing.owner_id === uid && listing.kind === 'request'), [store.listings, uid]);
  const myOffers = useMemo(() => store.offers.filter(offer => offer.provider_id === uid), [store.offers, uid]);
  const visibleListings = useMemo(() => new Map(store.listings.map(listing => [listing.id, listing])), [store.listings]);
  const person = (id: string) => store.profiles.find(p => p.id === id)?.name;
  async function withdraw(id: string) {
    setBusy(id); setActionError('');
    try { await store.updateOfferStatus(id, 'withdrawn'); } catch (e) { setActionError(e instanceof Error ? e.message : String(e)); } finally { setBusy(''); }
  }

  return <Page bottom>
    <Header title="Заявки" right={<T style={{ color: C.accent, fontSize: 12 }}>{ownRequests.length + myOffers.length + store.orders.length}</T>} />
    <ScrollView refreshControl={<RefreshControl refreshing={store.syncing} onRefresh={() => { void store.refresh(); }} tintColor={C.accent} />} contentContainerStyle={{ padding: 22, paddingBottom: 35 }}>
      <T weight="display" style={{ fontSize: 29, lineHeight: 36, marginBottom: 10 }}>Керуйте{'\n'}своїми проєктами.</T>
      <T style={{ color: C.muted, marginBottom: 22 }}>Заявки, пропозиції та домовленості — в одному місці.</T>
      {actionError ? <T accessibilityRole="alert" style={{ color: C.danger, marginBottom: 14 }}>{actionError}</T> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 22 }}>
        <Chip title={'Мої заявки · ' + ownRequests.length} active={section === 'requests'} onPress={() => setSection('requests')} />
        <Chip title={'Пропозиції · ' + myOffers.length} active={section === 'offers'} onPress={() => setSection('offers')} />
        <Chip title={'Замовлення · ' + store.orders.length} active={section === 'orders'} onPress={() => setSection('orders')} />
      </ScrollView>

      {section === 'requests' ? ownRequests.length ? ownRequests.map(listing => {
        const waiting = store.offers.filter(offer => offer.request_id === listing.id && offer.status === 'pending').length;
        return <ListingCard key={listing.id} listing={listing} reasons={waiting ? [`Пропозицій чекають на рішення: ${waiting}`] : undefined} onPress={() => navigate({ name: 'listing', id: listing.id })} />;
      }) : <Empty title="Створіть першу заявку" body="Опишіть будівельну задачу — майстри побачать її та надішлють свої пропозиції." icon="layers" action={<Button title="Створити заявку" icon="plus" onPress={() => navigate({ name: 'edit', kind: 'request' })} />} /> : null}

      {section === 'offers' ? myOffers.length ? myOffers.map(offer => {
        const listing = visibleListings.get(offer.request_id);
        return <View key={offer.id} style={card}>
          <Row style={{ gap: 12, alignItems: 'flex-start' }}><T weight="bold" style={{ flex: 1 }}>{listing?.title || 'Заявка недоступна'}</T><T weight="bold" style={{ color: C.accent }}>{money(offer.price, offer.unit)}</T></Row>
          {offer.message ? <T style={{ color: C.muted, lineHeight: 20 }}>{offer.message}</T> : null}
          <T style={{ color: C.muted, fontSize: 12 }}>{offer.status === 'pending' ? 'Очікує рішення замовника' : `Пропозицію ${offerStatusLabel[offer.status]}`}</T>
          {listing ? <Button title="Відкрити заявку" variant="secondary" onPress={() => navigate({ name: 'listing', id: listing.id })} /> : null}
          {offer.status === 'pending' ? <Button title="Відкликати пропозицію" variant="secondary" busy={busy === offer.id} onPress={() => { void withdraw(offer.id); }} /> : null}
        </View>;
      }) : <Empty title="Пропозицій ще немає" body="Відкрийте заявку в пошуку та запропонуйте свої будівельні послуги." icon="send" action={<Button title="Знайти заявки" icon="search" onPress={() => navigate({ name: 'search', kind: 'request' })} />} /> : null}

      {section === 'orders' ? store.orders.length ? store.orders.map(order => {
        const listing = visibleListings.get(order.request_id);
        const customer = order.customer_id === uid;
        const peer = person(customer ? order.provider_id : order.customer_id);
        return <View key={order.id} style={card}>
          <Row style={{ gap: 12, alignItems: 'flex-start' }}><T weight="bold" style={{ flex: 1 }}>{listing?.title || 'Будівельний проєкт'}</T><T weight="bold" style={{ color: C.accent }}>{money(order.agreed_price, order.unit)}</T></Row>
          <T style={{ color: C.muted, fontSize: 12 }}>{peer ? `${customer ? 'Виконавець' : 'Замовник'}: ${peer} · ` : ''}{orderStatusLabel[order.status]}</T>
          <OrderActions order={order} listing={listing} navigate={navigate} />
          {listing ? <Button title="Відкрити проєкт" variant="secondary" onPress={() => navigate({ name: 'listing', id: listing.id })} /> : null}
        </View>;
      }) : <Empty title="Замовлень ще немає" body="Прийміть пропозицію майстра або дочекайтеся рішення замовника." icon="check-circle" /> : null}

      {!store.remote ? <Notice>Локальний режим: заявки та пропозиції зберігаються лише на цьому пристрої.</Notice> : null}
    </ScrollView>
  </Page>;
}
