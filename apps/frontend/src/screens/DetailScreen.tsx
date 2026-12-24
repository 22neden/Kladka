import React, { useRef, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';
import { C, categoryTitle } from '../theme';
import { Avatar, Button, Divider, Empty, Field, Header, Icon, Notice, Page, Pill, Rating, RoundButton, Row, T, Trusted } from '../components/UI';
import { SuitableMasters } from '../components/MasterCard';
import { Moderation } from '../components/Moderation';
import { OrderActions, offerStatusLabel, orderStatusLabel } from '../components/Orders';
import { useStore } from '../state/AppStore';
import { useListing, usePerson } from '../state/search';
import { imageSource } from '../lib/media';
import { money, priceLabel, providerLabel, shortDate } from '../domain/logic';
import { neededByLabel } from '../domain/dates';
import { isPublished } from '../domain/search';
import type { Listing, Offer, Route } from '../domain/types';

const SIDE = 22;
const errorText = (e: unknown) => e instanceof Error ? e.message : String(e);

function Gallery({ images, category }: { images: string[]; category: string }) {
  const [width, setWidth] = useState(0);
  const height = width > 560 ? 420 : 300;
  const scroll = useRef<ScrollViewInstance>(null);
  const [index, setIndex] = useState(0);
  const go = (to: number) => scroll.current?.scrollTo({ x: to * width, animated: true });
  return <View onLayout={e => setWidth(e.nativeEvent.layout.width)} style={{ borderRadius: 22, overflow: 'hidden', height, marginBottom: 24 }}>
    <ScrollView ref={scroll} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={100} onScroll={e => setIndex(Math.round(e.nativeEvent.contentOffset.x / (width || 1)))}>
      {images.map((uri, i) => <Image key={uri + i} source={imageSource(uri)} accessibilityLabel={`Фото ${i + 1} з ${images.length}`} resizeMode="cover" style={{ width, height, backgroundColor: C.raised }} />)}
    </ScrollView>
    <View style={{ position: 'absolute', left: 14, top: 14 }}><Pill lime>{category}</Pill></View>
    {images.length > 1 ? <View style={{ position: 'absolute', right: 14, bottom: 14 }}><Pill>{index + 1} / {images.length}</Pill></View> : null}
    {/* Мишею гортати незручно, тому у вебі є стрілки. */}
    {Platform.OS === 'web' && index > 0 ? <View style={{ position: 'absolute', left: 12, top: height / 2 - 20 }}><RoundButton icon="chevron-left" label="Попереднє фото" onPress={() => go(index - 1)} /></View> : null}
    {Platform.OS === 'web' && index < images.length - 1 ? <View style={{ position: 'absolute', right: 12, top: height / 2 - 20 }}><RoundButton icon="chevron-right" label="Наступне фото" onPress={() => go(index + 1)} /></View> : null}
  </View>;
}

function OfferCard({ offer, busy, act, onChat, navigate }: { offer: Offer; busy: boolean; act: (action: () => Promise<unknown>) => void; onChat: () => void; navigate: (route: Route) => void }) {
  const store = useStore();
  const provider = usePerson(offer.provider_id);
  return <View style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 16, marginBottom: 12, gap: 10 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Профіль: ${provider?.name || 'Майстер'}`} onPress={() => navigate({ name: 'publicProfile', id: offer.provider_id })} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.7 : 1 })}>
      <Avatar name={provider?.name || 'Майстер'} uri={provider?.avatar_url} size={44} />
      <View style={{ flex: 1 }}><T weight="bold">{provider?.name || 'Майстер'}</T>{provider ? <T style={{ fontSize: 12, lineHeight: 18, color: C.muted }}>{providerLabel(provider)} · {provider.city}</T> : null}<Rating person={provider} full /><Trusted person={provider} /></View>
      <Icon name="chevron-right" size={18} color={C.muted} />
    </Pressable>
    <T weight="bold" style={{ fontSize: 18, lineHeight: 25, color: C.accent }}>{money(offer.price, offer.unit)}</T>
    {offer.message ? <T style={{ color: C.body, lineHeight: 21 }}>{offer.message}</T> : null}
    {offer.status !== 'pending' ? <T style={{ color: C.muted, fontSize: 12 }}>Пропозицію {offerStatusLabel[offer.status]}</T> : <Row style={{ gap: 8 }}>
      <Button style={{ flex: 1 }} title="Прийняти" icon="check" disabled={busy} onPress={() => act(() => store.acceptOffer(offer.id))} />
      <Button style={{ flex: 1 }} title="Відхилити" variant="secondary" disabled={busy} onPress={() => act(() => store.updateOfferStatus(offer.id, 'rejected'))} />
    </Row>}
    {!store.blocked.includes(offer.provider_id) ? <Button title="Написати майстру" icon="message-circle" variant="secondary" disabled={busy} onPress={onChat} /> : null}
  </View>;
}

export function DetailScreen({ id, onBack, navigate }: { id: string; onBack: () => void; navigate: (route: Route) => void }) {
  const { listing, status, error, retry } = useListing(id);
  if (listing) return <Detail listing={listing} onBack={onBack} navigate={navigate} />;
  return <Page><Header title="Оголошення" onBack={onBack} />{status === 'loading' ? <View style={{ paddingVertical: 80 }}><ActivityIndicator color={C.accent} /></View>
    : status === 'error' ? <Empty icon="wifi-off" title="Не вдалося завантажити" body={error} action={<Button title="Спробувати ще раз" icon="refresh-cw" onPress={retry} />} />
    : <Empty title="Оголошення недоступне" body="Його могли видалити, приховати або змінити доступ." action={<Button title="До пошуку" icon="search" onPress={() => navigate({ name: 'search', kind: 'service', browse: true })} />} />}</Page>;
}

function Detail({ listing, onBack, navigate }: { listing: Listing; onBack: () => void; navigate: (route: Route) => void }) {
  const store = useStore();
  const { id } = listing;
  const profile = usePerson(listing.owner_id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [moderation, setModeration] = useState(false);
  const request = listing.kind === 'request';
  const pendingFirst = (a: Offer, b: Offer) => Number(b.status === 'pending') - Number(a.status === 'pending') || b.created_at.localeCompare(a.created_at);
  const requestOffers = request ? store.offers.filter(offer => offer.request_id === id).sort(pendingFirst) : [];
  const ownOffer = requestOffers.find(offer => offer.provider_id === store.profile.id);
  const requestOrders = request ? store.orders.filter(order => order.request_id === id) : [];
  const requestOrder = requestOrders.find(order => order.status !== 'cancelled') ?? requestOrders[0];
  const [offerMessage, setOfferMessage] = useState('');
  const [offerPrice, setOfferPrice] = useState('');
  // Prefill the form once per own offer (adjusting state during render instead of in an effect).
  const [prefilledOffer, setPrefilledOffer] = useState<string>();
  if (ownOffer && ownOffer.id !== prefilledOffer) { setPrefilledOffer(ownOffer.id); setOfferMessage(ownOffer.message); setOfferPrice(String(ownOffer.price)); }
  const owner = listing.owner_id === store.profile.id;
  const favorite = store.favorites.includes(id);
  const blocked = store.blocked.includes(listing.owner_id);
  const sample = id.startsWith('10000000-');
  // The master holding the order keeps chat access after the request is closed.
  const orderProvider = requestOrder?.provider_id === store.profile.id;
  const canContact = !blocked && (listing.status === 'active' || orderProvider);
  const name = listing.team_name || profile?.name || 'Учасник';

  async function act(action: () => Promise<unknown>) {
    setBusy(true); setError('');
    try { await action(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }
  const run = (action: () => Promise<unknown>) => { void act(action); };
  const contact = (peerId?: string) => run(async () => navigate({ name: 'chat', id: await store.openConversation(listing, peerId) }));
  function submitOffer() {
    const price = Number(offerPrice.trim().replace(/\s/g, '').replace(',', '.'));
    if (!offerPrice.trim() || !Number.isFinite(price) || price < 0) { setError('Вкажіть коректну ціну пропозиції.'); return; }
    run(() => store.submitOffer(id, { message: offerMessage.trim(), price, unit: listing.unit }));
  }

  return <Page bottom>
    <Header title={request ? 'Заявка на роботи' : 'Послуга'} onBack={onBack} right={!owner ? <RoundButton icon="more-horizontal" label="Поскаржитися або заблокувати" onPress={() => setModeration(true)} /> : undefined} />
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: SIDE, paddingTop: 12, paddingBottom: 20 }}>
      {listing.images.length ? <Gallery images={listing.images} category={categoryTitle(listing.category)} /> : <View style={{ marginBottom: 14 }}><Pill lime>{categoryTitle(listing.category)}</Pill></View>}
      {sample ? <Notice>Приклад оголошення. Профіль, вартість та роботи не є реальною пропозицією послуг.</Notice> : null}
      {listing.moderation_status === 'pending' ? <Notice lime>Оголошення на перевірці. Воно з’явиться в каталозі після схвалення адміністратором.</Notice> : listing.moderation_status === 'rejected' ? <Notice>{`Оголошення відхилено.${listing.moderation_note ? ` Причина: ${listing.moderation_note}` : ''} Виправте опис або фото та збережіть його для повторної перевірки.`}</Notice> : null}
      <Row style={{ gap: 6, marginBottom: 12 }}><Icon name="map-pin" size={14} color={C.muted} /><T style={{ color: C.muted, fontSize: 12 }}>{listing.city} · {shortDate(listing.created_at)}</T></Row>
      <T accessibilityRole="header" weight="display" style={{ fontSize: 30, lineHeight: 38, letterSpacing: -0.8, marginBottom: 18 }}>{listing.title}</T>
      <T weight="bold" style={{ fontSize: 23, lineHeight: 32, color: C.accent }}>{priceLabel(listing)}</T>
      <T style={{ color: C.muted, fontSize: 11, marginTop: 6 }}>Остаточну вартість і терміни погоджуйте в чаті.</T>
      <Divider />
      <T weight="bold" style={{ fontSize: 18, marginBottom: 12 }}>Про {request ? 'завдання' : 'послугу'}</T>
      <T selectable style={{ color: C.body, lineHeight: 25 }}>{listing.description}</T>
      {listing.work_items?.length ? <View style={{ marginTop: 18, gap: 8 }}><T weight="bold" style={{ fontSize: 15 }}>Перелік робіт</T>{listing.work_items.map(item => <Row key={item} style={{ gap: 10, alignItems: 'flex-start' }}><View style={{ marginTop: 2 }}><Icon name="check" size={16} color={C.accent} /></View><T style={{ flex: 1, color: C.body }}>{item}</T></Row>)}</View> : null}
      {listing.needed_by || listing.urgency ? <View style={{ marginTop: 18, marginBottom: -16 }}><Notice lime>{listing.needed_by ? `Має бути готово: ${neededByLabel(listing).toLowerCase()}` : listing.urgency === 'urgent' ? 'Терміново' : listing.urgency === 'week' ? 'Потрібно до тижня' : 'Потрібно до місяця'}</Notice></View> : null}
      <Divider />
      <Pressable accessibilityRole="button" accessibilityLabel={`Профіль: ${name}`} onPress={() => navigate({ name: 'publicProfile', id: listing.owner_id })} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 13, padding: 14, borderRadius: 20, borderWidth: 1, borderColor: C.line, backgroundColor: pressed ? C.raised : C.card })}>
        <Avatar name={name} uri={profile?.avatar_url} />
        <View style={{ flex: 1, gap: 2 }}>
          <T weight="bold" style={{ fontSize: 16, lineHeight: 22 }}>{name}</T>
          <T style={{ color: C.muted, fontSize: 12, lineHeight: 18 }}>{request ? 'Замовник' : profile ? providerLabel(profile) : 'Майстер'}{profile?.city ? ` · ${profile.city}` : ''}</T>
          {request ? null : <><Rating person={profile} size={13} full /><Trusted person={profile} /></>}
        </View>
        <Icon name="chevron-right" size={20} color={C.muted} />
      </Pressable>
      {profile?.bio ? <T numberOfLines={4} style={{ color: C.muted, fontSize: 13, lineHeight: 22, marginTop: 14 }}>{profile.bio}</T> : null}

      {request && !owner && !blocked && listing.status === 'active' && ownOffer?.status !== 'accepted' ? <View style={{ marginTop: 10 }}>
        <Divider />
        <T weight="bold" style={{ fontSize: 18, marginBottom: 12 }}>{ownOffer ? 'Ваша пропозиція' : 'Запропонувати виконання'}</T>
        {ownOffer && ownOffer.status !== 'pending' ? <Notice>{`Попередню пропозицію ${offerStatusLabel[ownOffer.status]}. Можна надіслати нову.`}</Notice> : null}
        <Field label={`Ваша ціна, ₴${listing.unit ? ` / ${listing.unit}` : ''}`} accessibilityLabel="Ваша ціна" value={offerPrice} onChangeText={setOfferPrice} keyboardType="decimal-pad" maxLength={12} placeholder="Наприклад, 1500" />
        <Field label="Повідомлення замовнику" accessibilityLabel="Повідомлення замовнику" value={offerMessage} onChangeText={setOfferMessage} multiline maxLength={2000} placeholder="Коротко опишіть досвід і терміни." />
        <Button title={ownOffer?.status === 'pending' ? 'Оновити пропозицію' : 'Надіслати пропозицію'} icon="send" busy={busy} onPress={submitOffer} />
      </View> : null}

      {requestOrder ? <View style={{ marginTop: 10 }}>
        <Divider />
        <T weight="bold" style={{ fontSize: 18, marginBottom: 8 }}>Замовлення</T>
        <T style={{ color: C.muted, marginBottom: 14 }}>{money(requestOrder.agreed_price, requestOrder.unit)} · {orderStatusLabel[requestOrder.status]}</T>
        {owner && requestOrder.status === 'cancelled' && listing.status === 'closed' ? <Notice>Щоб обрати іншого майстра, поверніть заявку в публікацію.</Notice> : null}
        <OrderActions order={requestOrder} listing={listing} navigate={navigate} />
      </View> : null}

      {owner && requestOffers.length ? <View style={{ marginTop: 10 }}>
        <Divider />
        <T weight="bold" style={{ fontSize: 18, marginBottom: 12 }}>Пропозиції майстрів · {requestOffers.length}</T>
        {requestOffers.map(offer => <OfferCard key={offer.id} offer={offer} busy={busy} act={run} onChat={() => contact(offer.provider_id)} navigate={navigate} />)}
      </View> : null}

      {owner && request && isPublished(listing) && store.remote ? <View style={{ marginHorizontal: -SIDE, marginTop: 28 }}><SuitableMasters request={listing} side={SIDE} navigate={navigate} /></View> : null}

      {owner ? <View style={{ gap: 10, marginTop: 22 }}>
        <Button title={listing.status === 'active' ? 'Позначити як завершене' : 'Повернути в публікацію'} icon="check-circle" variant="secondary" disabled={busy} onPress={() => run(() => store.changeStatus(id, listing.status === 'active' ? 'closed' : 'active'))} />
        <Button title={listing.status === 'hidden' ? 'Показати оголошення' : 'Приховати оголошення'} icon={listing.status === 'hidden' ? 'eye' : 'eye-off'} variant="secondary" disabled={busy} onPress={() => run(() => store.changeStatus(id, listing.status === 'hidden' ? 'active' : 'hidden'))} />
      </View> : null}
      {error ? <T accessibilityRole="alert" style={{ color: C.danger, marginTop: 16 }}>{error}</T> : null}
    </ScrollView>
    <Row style={{ paddingHorizontal: SIDE, paddingVertical: 14, gap: 12, borderTopWidth: 1, borderTopColor: C.line }}>
      {!owner ? <RoundButton icon="heart" label={favorite ? 'Прибрати з обраного' : 'Додати в обране'} active={favorite} onPress={() => run(() => store.toggleFavorite(id))} /> : null}
      <Button style={{ flex: 1 }} title={owner ? 'Редагувати' : blocked ? 'Користувача заблоковано' : !canContact ? 'Оголошення неактивне' : orderProvider ? 'Написати замовнику' : request ? 'Поставити питання замовнику' : 'Написати майстру'} icon={owner ? 'edit' : 'message-circle'} disabled={busy || (!owner && !canContact)} onPress={() => owner ? navigate({ name: 'edit', id }) : contact()} />
    </Row>
    <Moderation open={moderation} onClose={() => setModeration(false)} userId={listing.owner_id} listingId={id} onBlocked={onBack} />
  </Page>;
}
