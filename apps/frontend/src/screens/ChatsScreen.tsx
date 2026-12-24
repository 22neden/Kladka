import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Image, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent, type TextInputKeyPressEvent } from 'react-native';
import { C } from '../theme';
import { Button, Chip, Empty, Field, Header, Icon, Notice, Page, RoundButton, Row, T } from '../components/UI';
import { useStore } from '../state/AppStore';
import { initials, otherParticipant } from '../domain/logic';
import { pickPhoto } from '../lib/photos';
import { chatImageUrl } from '../lib/backend';
import { Moderation } from '../components/Moderation';
import type { Route } from '../domain/types';

const MAX_LENGTH = 4000;
const quickReplies = ['Доброго дня! Це ще актуально?', 'Яка орієнтовна вартість?', 'Коли можна почати?'];

// На комп’ютері Enter надсилає, а Shift+Enter починає новий рядок. На телефоні Enter завжди новий рядок.
const enterSends = () => Platform.OS === 'web' && typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;
// Поле росте разом із текстом. У браузері для цього потрібна властивість, якої немає у стилях React Native.
const growing = Platform.OS === 'web' ? { rows: 1, style: { fieldSizing: 'content' } as object } : { style: null };

// Чернетки на час сесії, окремо для кожного користувача та чату.
const drafts = new Map<string, string>();

function plural(n: number, one: string, few: string, many: string) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

const timeLabel = (value: string) => new Date(value).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });

function dayLabel(value: string) {
  const date = new Date(value);
  const now = new Date();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (date.toDateString() === now.toDateString()) return 'Сьогодні';
  if (date.toDateString() === yesterday.toDateString()) return 'Вчора';
  return date.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}

const shortStamp = (value: string) => dayLabel(value) === 'Сьогодні' ? timeLabel(value)
  : dayLabel(value) === 'Вчора' ? 'Вчора'
  : new Date(value).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' });

export function ChatsScreen({ navigate }: { navigate: (route: Route) => void }) {
  const store = useStore();
  const [query, setQuery] = useState('');
  const [onlyUnread, setOnlyUnread] = useState(false);

  const { conversations, messages: allMessages, profiles, listings, blocked, readAt } = store;
  const myId = store.profile.id;
  const items = useMemo(() => {
    // Один прохід по повідомленнях замість окремого пошуку для кожного чату.
    const byChat = new Map<string, typeof allMessages>();
    for (const m of allMessages) {
      const list = byChat.get(m.conversation_id);
      if (list) list.push(m); else byChat.set(m.conversation_id, [m]);
    }
    return conversations
      .filter(c => !blocked.includes(otherParticipant(c, myId)))
      .map(c => {
        const messages = byChat.get(c.id) ?? [];
        return {
          id: c.id,
          name: profiles.find(p => p.id === otherParticipant(c, myId))?.name || 'Учасник',
          title: listings.find(l => l.id === c.listing_id)?.title || 'Оголошення видалено',
          last: messages[messages.length - 1],
          updated: c.updated_at,
          unread: messages.filter(m => m.sender_id !== myId && m.created_at > (readAt[c.id] || '')).length,
        };
      })
      .sort((a, b) => b.updated.localeCompare(a.updated));
  }, [conversations, allMessages, profiles, listings, blocked, readAt, myId]);

  const unreadChats = items.filter(i => i.unread).length;
  const needle = query.trim().toLowerCase();
  const visible = items.filter(i => (!onlyUnread || i.unread) && (!needle || `${i.name} ${i.title}`.toLowerCase().includes(needle)));
  const searching = Boolean(needle) || onlyUnread;

  const header = <View>
    <T weight="display" style={{ fontSize: 29, lineHeight: 36, marginBottom: 10 }}>Домовляйтеся{'\n'}про важливе.</T>
    <T style={{ color: C.muted, marginBottom: 24 }}>Усі розмови про ваші майбутні проєкти.</T>
    {!store.remote ? <Notice>Локальні повідомлення зберігаються на цьому пристрої. Вони не надсилаються іншим людям.</Notice> : null}
    {items.length ? <>
      <Field accessibilityLabel="Пошук чатів" placeholder="Ім’я або назва оголошення" value={query} onChangeText={setQuery} />
      <Row style={{ gap: 8 }}>
        <Chip title="Усі" active={!onlyUnread} onPress={() => setOnlyUnread(false)} />
        <Chip title={unreadChats ? `Непрочитані · ${unreadChats}` : 'Непрочитані'} active={onlyUnread} onPress={() => setOnlyUnread(true)} />
      </Row>
    </> : null}
  </View>;

  return <Page><Header title="Повідомлення" right={<T style={{ color: C.accent, fontSize: 12 }}>{items.length} {plural(items.length, 'чат', 'чати', 'чатів')}</T>} />
    <FlatList
      data={visible}
      keyExtractor={item => String(item.id)}
      ListHeaderComponent={header}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      refreshControl={<RefreshControl refreshing={store.syncing} onRefresh={() => { void store.refresh(); }} tintColor={C.accent} />}
      contentContainerStyle={{ padding: 22, paddingBottom: 35 }}
      ListEmptyComponent={<Empty title={searching ? 'Нічого не знайдено' : 'Поки тихо'} body={searching ? 'Змініть запит або покажіть усі чати.' : 'Знайдіть майстра або цікаву заявку й почніть розмову з оголошення.'} icon="message-circle" />}
      renderItem={({ item }) => <Pressable accessibilityRole="button" accessibilityLabel={`Чат: ${item.name}${item.unread ? `, непрочитаних: ${item.unread}` : ''}`} onPress={() => navigate({ name: 'chat', id: item.id })} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 20, borderBottomWidth: 1, borderBottomColor: C.line, opacity: pressed ? 0.7 : 1 })}>
        <View style={{ height: 50, width: 50, borderRadius: 18, backgroundColor: C.raised, justifyContent: 'center', alignItems: 'center' }}><T weight="bold" style={{ color: C.accent, fontSize: 17 }}>{initials(item.name)}</T></View>
        <View style={{ flex: 1, gap: 5 }}>
          <Row style={{ justifyContent: 'space-between', gap: 8 }}>
            <T weight="bold" style={{ fontSize: 14, flex: 1 }} numberOfLines={1}>{item.name}</T>
            {item.last ? <T style={{ color: item.unread ? C.accent : C.muted, fontSize: 10 }}>{shortStamp(item.last.created_at)}</T> : null}
          </Row>
          <T style={{ color: C.muted, fontSize: 10 }} numberOfLines={1}>{item.title}</T>
          <T weight={item.unread ? 'bold' : undefined} style={{ color: item.last ? C.text : C.muted, fontSize: 12 }} numberOfLines={1}>{item.last ? (item.last.sender_id === store.profile.id ? 'Ви: ' : '') + (item.last.body || 'Фотографія') : 'Почніть розмову'}</T>
        </View>
        {item.unread ? <View style={{ borderRadius: 14, minWidth: 24, padding: 4, backgroundColor: C.lime }}><T weight="bold" style={{ color: C.dark, fontSize: 10, textAlign: 'center' }}>{item.unread > 99 ? '99+' : item.unread}</T></View> : <Icon name="chevron-right" color={C.muted} size={16} />}
      </Pressable>}
    />
  </Page>;
}

function PrivateImage({ path, onOpen }: { path: string; onOpen: (uri: string) => void }) {
  const [uri, setUri] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = () => { chatImageUrl(path).then(value => { if (alive) { setUri(value); setFailed(false); } }).catch(() => { if (alive) setFailed(true); }); };
    load();
    const interval = setInterval(load, 240000);
    return () => { alive = false; clearInterval(interval); };
  }, [path, attempt]);
  if (uri) return <Pressable accessibilityRole="imagebutton" accessibilityLabel="Відкрити фото" onPress={() => onOpen(uri)}><Image source={{ uri }} onError={() => { setUri(null); setFailed(true); }} style={{ width: 215, height: 180, borderRadius: 12 }} resizeMode="cover" /></Pressable>;
  if (failed) return <Pressable accessibilityRole="button" onPress={() => { setFailed(false); setAttempt(a => a + 1); }}><T style={{ color: C.danger, fontSize: 11 }}>Фото недоступне. Натисніть, щоб повторити.</T></Pressable>;
  return <ActivityIndicator color={C.accent} />;
}

type ChatProps = { id: string; navigate: (route: Route) => void; onBack: () => void };

// key={id}: при переході в інший чат текст і фото не переносяться.
export function ChatScreen(props: ChatProps) {
  return <ChatView key={props.id} {...props} />;
}

function ChatView({ id, navigate, onBack }: ChatProps) {
  const store = useStore();
  const c = store.conversations.find(c => c.id === id);
  const draftKey = `${store.profile.id}:${id}`;
  const [text, setText] = useState(() => drafts.get(draftKey) ?? '');
  const [attachment, setAttachment] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [moderation, setModeration] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [away, setAway] = useState(false);
  const [readMark] = useState(() => store.readAt[id] || '');
  const sending = useRef(false);
  const nearBottom = useRef(true);
  const opened = useRef(false);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const messages = store.messages.filter(m => m.conversation_id === id);
  const lastMessageId = messages[messages.length - 1]?.id;
  const chatExists = Boolean(c);
  const markRead = store.markRead;
  useEffect(() => { if (chatExists) void markRead(id); }, [id, lastMessageId, chatExists, markRead]);
  if (!c) return <Page><Header title="Чат" onBack={onBack} /><Empty title="Чат недоступний" body="Оновіть дані або спробуйте повернутися до оголошення." icon="message-circle" /></Page>;
  const otherId = otherParticipant(c, store.profile.id);
  const other = store.profiles.find(p => p.id === otherId);
  const listing = store.listings.find(l => l.id === c.listing_id);
  const blocked = store.blocked.includes(otherId);
  const canSend = !busy && Boolean(text.trim() || attachment);
  const firstUnreadId = readMark ? messages.find(m => m.sender_id !== store.profile.id && m.created_at > readMark)?.id : undefined;

  function changeText(value: string) {
    setText(value);
    setError('');
    if (value) drafts.set(draftKey, value); else drafts.delete(draftKey);
  }

  function toBottom(animated = true) {
    scroll.current?.scrollToEnd({ animated });
  }

  function onScroll({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }: NativeSyntheticEvent<NativeScrollEvent>) {
    nearBottom.current = contentSize.height - contentOffset.y - layoutMeasurement.height < 120;
    setAway(!nearBottom.current);
  }

  async function send() {
    if (sending.current || (!text.trim() && !attachment)) return;
    sending.current = true;
    const sentText = text;
    const sentPhoto = attachment;
    setBusy(true); setError('');
    try {
      await store.sendMessage(id, sentText, sentPhoto || undefined);
      // Прибираємо лише надіслане: набране під час відправки залишається.
      if (drafts.get(draftKey) === sentText) drafts.delete(draftKey);
      setText(current => current === sentText ? '' : current);
      setAttachment(current => current === sentPhoto ? null : current);
      nearBottom.current = true;
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { sending.current = false; setBusy(false); }
  }

  function onKey(event: TextInputKeyPressEvent) {
    const { key, shiftKey, isComposing } = event.nativeEvent as TextInputKeyPressEvent['nativeEvent'] & { shiftKey?: boolean; isComposing?: boolean };
    if (key !== 'Enter' || shiftKey || isComposing || !enterSends()) return;
    event.preventDefault();
    void send();
  }

  async function attach() {
    setError('');
    try { const image = await pickPhoto(); if (image) setAttachment(image); } catch { setError('Не вдалося додати фотографію.'); }
  }

  return <Page bottom><Header title={other?.name || 'Учасник'} onBack={onBack} right={<RoundButton icon="more-horizontal" label="Дії з користувачем" onPress={() => setModeration(true)} />} />
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      {listing ? <Pressable accessibilityRole="button" accessibilityLabel="Відкрити оголошення" onPress={() => navigate({ name: 'listing', id: listing.id })} style={{ paddingHorizontal: 22, paddingVertical: 12, backgroundColor: C.card, borderBottomWidth: 1, borderBottomColor: C.line }}><Row style={{ gap: 10 }}><Icon name="clipboard" size={16} color={C.accent} /><T numberOfLines={1} style={{ fontSize: 12, flex: 1 }}>{listing.title}</T><Icon name="arrow-up-right" size={15} color={C.muted} /></Row></Pressable> : null}
      <View style={{ flex: 1 }}>
        <ScrollView
          ref={scroll}
          onScroll={onScroll}
          scrollEventThrottle={100}
          onLayout={() => { if (nearBottom.current) toBottom(false); }}
          onContentSizeChange={() => {
            if (!nearBottom.current) return;
            toBottom(opened.current);
            if (messages.length) opened.current = true;
          }}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 18, flexGrow: 1 }}
        >
          {!store.remote ? <Notice>Це локальний чат. Повідомлення не доставляються іншим людям, автоматичних відповідей немає.</Notice> : <T style={{ color: C.muted, textAlign: 'center', fontSize: 10, marginBottom: 8 }}>Останні 200 повідомлень · лише для учасників чату</T>}
          {!messages.length ? <Empty title="Знайомство починається тут" body="Представтеся, опишіть завдання й уточніть деталі робіт." icon="message-circle" /> : null}
          {messages.map((m, index) => {
            const mine = m.sender_id === store.profile.id;
            const previous = messages[index - 1];
            const newDay = !previous || new Date(previous.created_at).toDateString() !== new Date(m.created_at).toDateString();
            const grouped = !newDay && previous?.sender_id === m.sender_id && m.id !== firstUnreadId;
            return <React.Fragment key={m.id}>
              {newDay ? <T style={{ color: C.muted, fontSize: 11, textAlign: 'center', marginTop: 16, marginBottom: 4 }}>{dayLabel(m.created_at)}</T> : null}
              {m.id === firstUnreadId ? <T weight="bold" style={{ color: C.accent, fontSize: 11, textAlign: 'center', marginTop: 12 }}>Нові повідомлення</T> : null}
              <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '86%', marginTop: grouped ? 4 : 12, padding: 14, backgroundColor: mine ? C.accentSoft : C.card, borderRadius: 18, borderBottomRightRadius: mine ? 5 : 18, borderBottomLeftRadius: mine ? 18 : 5, gap: 8 }}>
                {m.image_path ? <PrivateImage path={m.image_path} onOpen={setPhoto} /> : null}
                {m.body ? <T selectable style={{ fontSize: 14, lineHeight: 23 }}>{m.body}</T> : null}
                <T style={{ color: C.muted, fontSize: 9, lineHeight: 13, textAlign: 'right' }}>{timeLabel(m.created_at)}</T>
              </View>
            </React.Fragment>;
          })}
        </ScrollView>
        {away ? <View style={{ position: 'absolute', right: 16, bottom: 12 }}><RoundButton icon="arrow-down" label="До останніх повідомлень" active={false} onPress={() => toBottom()} /></View> : null}
      </View>
      {error ? <T accessibilityRole="alert" style={{ color: C.danger, paddingHorizontal: 22, fontSize: 12, paddingVertical: 8 }}>{error}</T> : null}
      {!blocked && !messages.length && !text ? <View><ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingBottom: 10 }}>{quickReplies.map(reply => <Chip key={reply} title={reply} onPress={() => changeText(reply)} />)}</ScrollView></View> : null}
      {!blocked && attachment ? <Row style={{ paddingHorizontal: 22, paddingBottom: 10, gap: 12 }}><Pressable accessibilityRole="imagebutton" accessibilityLabel="Переглянути вибране фото" onPress={() => setPhoto(attachment)}><Image source={{ uri: attachment }} style={{ width: 60, height: 60, borderRadius: 12 }} /></Pressable><Button title="Прибрати фото" variant="secondary" icon="x" disabled={busy} onPress={() => setAttachment(null)} /></Row> : null}
      {text.length > MAX_LENGTH - 500 ? <T style={{ color: C.muted, fontSize: 10, textAlign: 'right', paddingHorizontal: 22 }}>{text.length} / {MAX_LENGTH}</T> : null}
      {blocked ? <View style={{ padding: 20 }}><Notice>Користувача заблоковано. Розблокувати його можна у вашому профілі.</Notice></View> :
        <Row style={{ gap: 10, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.line, alignItems: 'flex-end' }}>
          <RoundButton icon="paperclip" label="Прикріпити фотографію" onPress={() => { void attach(); }} />
          <View style={{ flex: 1 }}><Field accessibilityLabel="Повідомлення" placeholder="Ваше повідомлення…" value={text} onChangeText={changeText} onKeyPress={onKey} multiline maxLength={MAX_LENGTH} rows={growing.rows} style={[{ height: 'auto', minHeight: 48, maxHeight: 120, marginBottom: -18, paddingTop: 13 }, growing.style]} /></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Надіслати повідомлення" disabled={!canSend} onPress={() => { void send(); }} style={{ width: 46, height: 46, borderRadius: 16, backgroundColor: C.lime, justifyContent: 'center', alignItems: 'center', opacity: canSend ? 1 : 0.4 }}>{busy ? <ActivityIndicator color={C.dark} /> : <Icon name="arrow-up" color={C.dark} />}</Pressable>
        </Row>}
    </KeyboardAvoidingView>
    <Modal visible={Boolean(photo)} transparent animationType="fade" onRequestClose={() => setPhoto(null)}>
      <Pressable accessibilityRole="button" accessibilityLabel="Закрити фото" onPress={() => setPhoto(null)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.94)', justifyContent: 'center', padding: 12 }}>
        {photo ? <Image source={{ uri: photo }} style={{ width: '100%', height: '80%' }} resizeMode="contain" /> : null}
        <T style={{ color: '#fff', textAlign: 'center', marginTop: 12, fontSize: 12 }}>Натисніть, щоб закрити</T>
      </Pressable>
    </Modal>
    <Moderation open={moderation} onClose={() => setModeration(false)} userId={otherId} listingId={c.listing_id} />
  </Page>;
}