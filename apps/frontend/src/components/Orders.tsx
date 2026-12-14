import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { C } from '../theme';
import { isPublished } from '../domain/search';
import type { Listing, OfferStatus, Order, OrderStatus, Profile, Route } from '../domain/types';
import { useStore } from '../state/AppStore';
import { Button, ChoiceModal, Empty, Field, Icon, Notice, Row, T } from './UI';

const errorText = (e: unknown) => e instanceof Error ? e.message : String(e);
export const orderStatusLabel: Record<OrderStatus, string> = { accepted: 'прийнято', in_progress: 'у роботі', completed: 'завершено', cancelled: 'скасовано' };
export const offerStatusLabel: Record<OfferStatus, string> = { pending: 'очікує рішення', accepted: 'прийнято', rejected: 'відхилено', withdrawn: 'відкликано' };
const ratingWords = ['', 'Погано', 'Нижче очікувань', 'Нормально', 'Добре', 'Чудово'];

function Stars({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return <View accessibilityRole="radiogroup" accessibilityLabel="Оцінка" style={{ flexDirection: 'row', gap: 6 }}>
    {[1, 2, 3, 4, 5].map(n => <Pressable key={n} accessibilityRole="radio" accessibilityLabel={`${n} з 5, ${ratingWords[n]}`} accessibilityState={{ checked: value === n }} aria-checked={value === n} onPress={() => onChange(n)} style={({ pressed }) => ({ width: 50, height: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: n <= value ? C.accentSoft : C.raised, opacity: pressed ? 0.7 : 1 })}>
      <T style={{ fontSize: 27, lineHeight: 33, color: n <= value ? C.accent : C.placeholder }}>{n <= value ? '★' : '☆'}</T>
    </Pressable>)}
  </View>;
}

/** The customer rates the finished work; a published review can be changed or removed. */
function ReviewModal({ order, open, onClose }: { order: Order; open: boolean; onClose: () => void }) {
  const store = useStore();
  const saved = store.reviews.find(r => r.order_id === order.id);
  const master = store.profiles.find(p => p.id === order.provider_id);
  const [wasOpen, setWasOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (open !== wasOpen) { setWasOpen(open); if (open) { setRating(saved?.rating ?? 0); setText(saved?.text ?? ''); setError(''); } }
  async function act(action: () => Promise<void>) {
    setBusy(true); setError('');
    try { await action(); onClose(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }
  return <ChoiceModal title={saved ? 'Ваш відгук' : 'Як усе пройшло?'} open={open} onClose={onClose}>
    <T style={{ color: C.muted, marginBottom: 16 }}>Оцініть роботу{master ? `: ${master.name}` : ''}. Це допоможе іншим замовникам обрати майстра.</T>
    <Stars value={rating} onChange={setRating} />
    <T weight="medium" style={{ fontSize: 13, color: C.accent, minHeight: 21, marginTop: 8, marginBottom: 14 }}>{ratingWords[rating]}</T>
    <Field label="Відгук (необов’язково)" accessibilityLabel="Текст відгуку" value={text} onChangeText={setText} multiline maxLength={1000} placeholder="Що сподобалося, а що ні? Чи вклалися в терміни та кошторис?" />
    <Notice>Оцінку, текст і ваше ім’я побачать усі, хто відкриє профіль виконавця.</Notice>
    {error ? <T accessibilityRole="alert" style={{ color: C.danger, marginBottom: 12 }}>{error}</T> : null}
    <Button title={saved ? 'Зберегти зміни' : 'Опублікувати відгук'} icon="check" busy={busy} disabled={!rating} onPress={() => { void act(() => store.saveReview(order.id, { rating, text })); }} />
    {saved ? <Button title="Видалити відгук" variant="danger" disabled={busy} style={{ marginTop: 10 }} onPress={() => { void act(() => store.deleteReview(order.id)); }} /> : null}
  </ChoiceModal>;
}

/** Everything both sides can do with an order: move it on, write to each other, rate the result. */
export function OrderActions({ order, listing, navigate }: { order: Order; listing?: Listing; navigate: (route: Route) => void }) {
  const store = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const customer = order.customer_id === store.profile.id;
  const peer = customer ? order.provider_id : order.customer_id;
  const review = store.reviews.find(r => r.order_id === order.id);
  async function act(action: () => Promise<void>) {
    setBusy(true); setError('');
    try { await action(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }
  const move = (status: OrderStatus) => act(() => store.updateOrderStatus(order.id, status));
  return <View style={{ gap: 8 }}>
    {!customer && order.status === 'accepted' ? <Button title="Почати роботу" icon="play" busy={busy} onPress={() => { void move('in_progress'); }} /> : null}
    {order.status === 'in_progress' ? <Button title={customer ? 'Підтвердити завершення' : 'Завершити роботу'} icon="check" busy={busy} onPress={() => { void act(async () => { await store.updateOrderStatus(order.id, 'completed'); if (customer) setReviewing(true); }); }} /> : null}
    {customer && order.status === 'completed' ? <Button title={review ? `Ваша оцінка: ${review.rating} з 5` : 'Залишити відгук'} icon="star" variant={review ? 'secondary' : 'primary'} disabled={busy} onPress={() => setReviewing(true)} /> : null}
    {listing && !store.blocked.includes(peer) ? <Button title={customer ? 'Чат з виконавцем' : 'Чат із замовником'} icon="message-circle" variant="secondary" disabled={busy} onPress={() => { void act(async () => navigate({ name: 'chat', id: await store.openConversation(listing, customer ? order.provider_id : undefined) })); }} /> : null}
    {order.status === 'accepted' || order.status === 'in_progress' ? <Button title="Скасувати замовлення" variant="secondary" disabled={busy} onPress={() => { void move('cancelled'); }} /> : null}
    {error ? <T accessibilityRole="alert" style={{ color: C.danger }}>{error}</T> : null}
    {customer ? <ReviewModal order={order} open={reviewing} onClose={() => setReviewing(false)} /> : null}
  </View>;
}

/** The customer chooses one of the published requests and writes the first message to a master. */
export function InviteModal({ master, requestId, open, onClose, navigate }: { master: Profile; requestId?: string; open: boolean; onClose: () => void; navigate: (route: Route) => void }) {
  const store = useStore();
  const requests = store.listings.filter(l => l.owner_id === store.profile.id && l.kind === 'request' && isPublished(l));
  const waiting = store.listings.some(l => l.owner_id === store.profile.id && l.kind === 'request' && l.status === 'active' && l.moderation_status === 'pending');
  const [chosen, setChosen] = useState(requestId);
  const [edited, setEdited] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const request = requests.find(l => l.id === chosen) ?? requests[0];
  const text = edited ?? (request ? `Вітаю! Подивіться, будь ласка, мою заявку «${request.title}». Чи зможете взятися?` : '');
  async function send() {
    if (!request || !text.trim()) return;
    setBusy(true); setError('');
    try {
      const id = await store.openConversation(request, master.id);
      await store.sendMessage(id, text);
      setEdited(null); onClose(); navigate({ name: 'chat', id });
    } catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  }
  return <ChoiceModal title="Запросити до заявки" open={open} onClose={onClose}>
    {request ? <>
      <T style={{ color: C.muted, marginBottom: 14 }}>{master.name} отримає повідомлення в чаті й зможе надіслати свою ціну.</T>
      {requests.length > 1 ? <T weight="bold" style={{ fontSize: 13, marginBottom: 6 }}>Заявка</T> : null}
      <View accessibilityRole="radiogroup" style={{ marginBottom: 16, gap: 8 }}>
        {requests.map(l => {
          const on = l.id === request.id;
          return <Pressable key={l.id} accessibilityRole="radio" accessibilityLabel={l.title} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { setChosen(l.id); setEdited(null); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: on ? C.accentLine : C.line, backgroundColor: on ? C.accentSoft : pressed ? C.raised : C.card })}>
            <Icon name={on ? 'check-circle' : 'circle'} size={18} color={on ? C.accent : C.placeholder} />
            <View style={{ flex: 1 }}><T weight="medium" numberOfLines={2} style={{ fontSize: 14, lineHeight: 20 }}>{l.title}</T><T style={{ fontSize: 12, lineHeight: 17, color: C.muted }}>{l.city}</T></View>
          </Pressable>;
        })}
      </View>
      <Field label="Повідомлення" accessibilityLabel="Повідомлення майстру" value={text} onChangeText={setEdited} multiline maxLength={1000} />
      {error ? <T accessibilityRole="alert" style={{ color: C.danger, marginBottom: 12 }}>{error}</T> : null}
      <Button title="Надіслати запрошення" icon="send" busy={busy} disabled={!text.trim()} onPress={() => { void send(); }} />
    </> : <Empty icon="layers" title={waiting ? 'Заявка ще на перевірці' : 'Спершу потрібна заявка'} body={waiting ? 'Запросити майстра можна буде, щойно заявку схвалять.' : 'Опишіть роботи один раз. Після перевірки зможете запрошувати майстрів і порівнювати їхні ціни.'}
      action={waiting ? undefined : <Row><Button title="Створити заявку" icon="plus" onPress={() => { onClose(); navigate({ name: 'edit', kind: 'request' }); }} /></Row>} />}
  </ChoiceModal>;
}
