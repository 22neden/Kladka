import React, { useEffect, useRef, useState } from 'react';
import { Image, Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { C } from '../theme';
import { Button, ChoiceModal, Empty, Field, Icon, RoundButton, Row, T, type IconName } from './UI';
import { useStore } from '../state/AppStore';
import { maskEmail, profileCompletion, shortId } from '../domain/profile';
import type { Route } from '../domain/types';
import { API_URL } from '../lib/api';
import { APP_VERSION } from '../lib/version';

function MenuLink({ icon, title, badge, onPress }: { icon: IconName; title: string; badge?: number; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 8, opacity: pressed ? 0.6 : 1 })}>
    <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: C.raised, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={21} color={C.text} /></View>
    <T weight="medium" style={{ fontSize: 15, flexShrink: 1 }}>{title}</T>
    {badge ? <View style={{ minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' }}><T weight="bold" style={{ color: C.dark, fontSize: 11, lineHeight: 14 }}>{badge}</T></View> : null}
  </Pressable>;
}

/** Account menu: shown in the side drawer from the Profile tab and on the /profile page. */
export function ProfileMenu({ navigate, onClose }: { navigate: (route: Route) => void; onClose?: () => void }) {
  const store = useStore();
  const [confirm, setConfirm] = useState<'logout' | 'delete' | 'blocks' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(copiedTimer.current), []);
  const { profile } = store;
  const completion = profileCompletion(profile);
  const complete = completion.percent === 100;
  const pendingOffers = store.offers.filter(o => o.status === 'pending' && store.listings.some(l => l.id === o.request_id && l.owner_id === profile.id)).length;

  async function copyId() {
    try { await Clipboard.setStringAsync(profile.id); setCopied(true); clearTimeout(copiedTimer.current); copiedTimer.current = setTimeout(() => setCopied(false), 1600); }
    catch { setError('Не вдалося скопіювати ID.'); }
  }
  async function act() {
    setBusy(true); setError('');
    try { if (confirm === 'delete') await store.deleteAccount(); else await store.signOut(); setConfirm(null); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }
  async function unblock(id: string) {
    try { await store.unblock(id); } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }

  return <View style={{ flex: 1 }}>
    <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 18, paddingBottom: 24, flexGrow: 1 }}>
      <Row style={{ alignItems: 'flex-start', gap: 16 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Редагувати профіль" onPress={() => navigate({ name: 'editProfile' })} style={{ width: 56, height: 56, borderRadius: 16, backgroundColor: C.raised, alignItems: 'center', justifyContent: 'center' }}>
          {profile.avatar_url ? <Image source={{ uri: profile.avatar_url }} style={{ width: 56, height: 56, borderRadius: 16 }} /> : <Icon name="user" size={26} color={C.text} />}
          <View style={{ position: 'absolute', right: -4, bottom: -4, width: 22, height: 22, borderRadius: 11, backgroundColor: C.lime, borderWidth: 2, borderColor: C.bg, alignItems: 'center', justifyContent: 'center' }}><Icon name="edit" size={10} color={C.dark} /></View>
        </Pressable>
        <View style={{ flex: 1, gap: 4, paddingTop: 2 }}>
          <T weight="bold" style={{ fontSize: 17, lineHeight: 23 }} numberOfLines={1}>{profile.name || 'Мій профіль'}</T>
          <T style={{ color: C.muted, fontSize: 13 }} numberOfLines={1}>{store.email ? maskEmail(store.email) : 'Локальна версія · без email'}</T>
          <Pressable accessibilityRole="button" accessibilityLabel={copied ? 'ID скопійовано' : 'Скопіювати ID ' + shortId(profile.id)} onPress={() => { void copyId(); }} hitSlop={6} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' }}>
            <T style={{ color: C.muted, fontSize: 13 }}>ID {shortId(profile.id)}</T>
            <Icon name={copied ? 'check' : 'copy'} size={15} color={copied ? C.accent : C.muted} />
          </Pressable>
        </View>
        {onClose ? <RoundButton icon="x" label="Закрити меню" onPress={onClose} /> : null}
      </Row>
      <Pressable accessibilityRole="button" accessibilityLabel={complete ? 'Профіль заповнено' : `Заповнено ${completion.percent}% профілю`} onPress={() => navigate({ name: 'editProfile' })} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18, marginLeft: 72 }}>
        <Icon name={complete ? 'check-circle' : 'alert-circle'} size={19} color={complete ? C.accent : C.muted} />
        <T weight="medium" style={{ color: complete ? C.accent : C.muted, fontSize: 13, textDecorationLine: complete ? 'none' : 'underline' }}>{complete ? 'Профіль заповнено' : `Заповнено ${completion.percent}% профілю`}</T>
      </Pressable>

      <View style={{ marginTop: 32, gap: 2 }}>
        <MenuLink icon="settings" title="Налаштування акаунта" onPress={() => navigate({ name: 'settings' })} />
        <MenuLink icon="eye" title="Публічний профіль" onPress={() => navigate({ name: 'publicProfile', id: profile.id })} />
        <MenuLink icon="grid" title="Мої оголошення" onPress={() => navigate({ name: 'mine' })} />
        <MenuLink icon="clipboard" title="Мої заявки та проєкти" badge={pendingOffers} onPress={() => navigate({ name: 'requests' })} />
        <MenuLink icon="heart" title="Обране" badge={store.favorites.length || undefined} onPress={() => navigate({ name: 'favorites' })} />
        <MenuLink icon="slash" title="Заблоковані користувачі" onPress={() => { setError(''); setConfirm('blocks'); }} />
        <MenuLink icon="life-buoy" title="Підтримка та дані" onPress={() => navigate({ name: 'about' })} />
        {store.admin ? <MenuLink icon="shield" title="Адміністративна панель" onPress={() => { Linking.openURL(API_URL + '/admin').catch(() => setError('Не вдалося відкрити панель. Відкрийте адресу сервера з /admin у браузері.')); }} /> : null}
      </View>

      <View style={{ flex: 1, minHeight: 24 }} />
      <MenuLink icon="log-out" title="Вийти" onPress={() => { setError(''); setConfirm('logout'); }} />
      <Pressable accessibilityRole="button" accessibilityLabel="Видалити обліковий запис" onPress={() => { setError(''); setConfirmText(''); setConfirm('delete'); }} style={{ marginTop: 14, alignSelf: 'flex-start' }}>
        <T style={{ color: C.danger, fontSize: 12 }}>Видалити обліковий запис</T>
      </Pressable>
      <T style={{ color: C.muted, fontSize: 10, marginTop: 14 }}>KLADKA.UA · v{APP_VERSION}{Platform.OS === 'web' ? ' · web' : ''}{store.remote ? '' : ' · локально'}</T>
    </ScrollView>

    <ChoiceModal title={confirm === 'blocks' ? 'Заблоковані користувачі' : confirm === 'delete' ? 'Видалення облікового запису' : 'Вийти з застосунку?'} open={Boolean(confirm)} onClose={() => setConfirm(null)}>
      {confirm === 'blocks' ? store.blocked.length ? store.blocked.map(id => <View key={id} style={{ gap: 12, marginBottom: 20 }}><T weight="bold">{store.profiles.find(p => p.id === id)?.name || 'Користувач'}</T><Button title="Розблокувати" variant="secondary" onPress={() => { void unblock(id); }} /></View>) : <Empty title="Список порожній" body="Тут з’являтимуться заблоковані користувачі." icon="shield" /> :
        <View style={{ gap: 18 }}>
          <T style={{ color: C.muted }}>{confirm === 'delete' ? store.remote ? 'Профіль, ваші оголошення, фото та переписка будуть видалені. Скасувати цю дію неможливо.' : 'Ваші локальні оголошення, обране, фото та переписка будуть видалені. Приклади можна буде відкрити заново.' : 'Ваші збережені дані залишаться. Ви зможете повернутися пізніше.'}</T>
          {confirm === 'delete' ? <Field label="Для підтвердження введіть ВИДАЛИТИ" value={confirmText} onChangeText={setConfirmText} autoCapitalize="characters" placeholder="ВИДАЛИТИ" /> : null}
          <Button title={confirm === 'delete' ? 'Видалити назавжди' : 'Вийти'} variant={confirm === 'delete' ? 'danger' : 'primary'} busy={busy} disabled={confirm === 'delete' && confirmText !== 'ВИДАЛИТИ'} onPress={() => { void act(); }} />
        </View>}
      {error ? <T style={{ color: C.danger, marginTop: 16 }}>{error}</T> : null}
    </ChoiceModal>
    {error && !confirm ? <T style={{ color: C.danger, paddingHorizontal: 24, paddingBottom: 12 }}>{error}</T> : null}
  </View>;
}
