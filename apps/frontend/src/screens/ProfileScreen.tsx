import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { C, categories } from '../theme';
import { Avatar, Button, Chip, Divider, Empty, Field, Header, Icon, ListingCard, Notice, Page, Row, T } from '../components/UI';
import { ProfileMenu } from '../components/ProfileMenu';
import { CityField } from '../components/LocationPicker';
import { useStore } from '../state/AppStore';
import { supportEmail } from '../lib/links';
import { pickPhoto } from '../lib/photos';
import { APP_VERSION } from '../lib/version';
import type { Profile, Route } from '../domain/types';
/** Full-page fallback for the /profile URL; the Profile tab opens the same menu as a side drawer. */
export function ProfileScreen({ navigate }: { navigate: (route: Route) => void }) {
  return <Page bottom><ProfileMenu navigate={navigate} /></Page>;
}
export function EditProfileScreen({ onBack }: { onBack: () => void }) {
  const store = useStore();
  const [draft, setDraft] = useState<Profile>(store.profile);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function photo() { setBusy(true); setError(''); try { const uri = await pickPhoto(); if (uri) setDraft(p => ({ ...p, avatar_url: uri })); } catch { setError('Не вдалося відкрити фотографію.'); } finally { setBusy(false); } }
  async function save() { setBusy(true); setError(''); try { await store.saveProfile(draft); onBack(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); } }
  const patch = (changes: Partial<Profile>) => setDraft(p => ({ ...p, ...changes }));
  const whole = (text: string) => { const digits = text.replace(/[^0-9]/g, '').slice(0, 3); return digits ? Number(digits) : undefined; };
  const professional = draft.role === 'professional';
  const label = { color: C.muted, fontSize: 12, marginBottom: 10 };
  return <Page bottom><Header title="Редагування профілю" onBack={onBack} /><KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 22 }}>
    <Row style={{ gap: 16, marginBottom: 24 }}><Avatar name={draft.name} uri={draft.avatar_url} size={72} /><Button title="Змінити фото" variant="secondary" busy={busy} onPress={() => { void photo(); }} />{draft.avatar_url ? <Pressable accessibilityRole="button" accessibilityLabel="Прибрати фото" disabled={busy} onPress={() => setDraft(p => ({ ...p, avatar_url: '' }))}><Icon name="x" color={C.muted} /></Pressable> : null}</Row>
    <Field label="ІМ’Я АБО НАЗВА КОМАНДИ" accessibilityLabel="Ім’я профілю" value={draft.name} maxLength={80} onChangeText={name => setDraft(p => ({ ...p, name }))} />
    <CityField label="МІСТО / НАСЕЛЕНИЙ ПУНКТ" accessibilityLabel="Місто профілю" value={draft.city} onChange={city => setDraft(p => ({ ...p, city }))} />
    <T weight="bold" style={label}>Я ПЕРЕВАЖНО</T>
    <Row style={{ gap: 8, marginBottom: 24, flexWrap: 'wrap' }}><Chip title="Замовляю роботи" active={!professional} onPress={() => patch({ role: 'customer' })} /><Chip title="Надаю послуги" active={professional} onPress={() => patch({ role: 'professional' })} /></Row>
    {professional ? <View style={{ marginBottom: 6 }}>
      <Notice lime>Вкажіть місто й фах, і вас знаходитимуть у розділі «Майстри та бригади», навіть коли немає опублікованих послуг.</Notice>
      <T weight="bold" style={label}>ЯК ВИ ПРАЦЮЄТЕ</T>
      <Row style={{ gap: 8, marginBottom: 24, flexWrap: 'wrap' }}><Chip title="Самостійно" icon="user" active={draft.provider_type !== 'team'} onPress={() => patch({ provider_type: 'master' })} /><Chip title="Бригадою" icon="users" active={draft.provider_type === 'team'} onPress={() => patch({ provider_type: 'team' })} /></Row>
      {draft.provider_type === 'team' ? <Field label="СКІЛЬКИ ЛЮДЕЙ У БРИГАДІ" accessibilityLabel="Скільки людей у бригаді" keyboardType="number-pad" placeholder="Наприклад, 4" value={draft.team_size?.toString() ?? ''} onChangeText={text => patch({ team_size: whole(text) })} /> : null}
      <T weight="bold" style={label}>СПЕЦІАЛІЗАЦІЇ</T>
      <Row style={{ gap: 8, flexWrap: 'wrap', marginBottom: 24 }}>{categories.map(c => <Chip key={c.id} title={c.short} icon={c.icon} active={draft.specialties?.includes(c.id)} onPress={() => patch({ specialties: draft.specialties?.includes(c.id) ? draft.specialties.filter(id => id !== c.id) : [...(draft.specialties || []), c.id] })} />)}</Row>
      <Field label="ДОСВІД РОБОТИ, РОКІВ" accessibilityLabel="Досвід роботи" keyboardType="number-pad" placeholder="0" value={draft.experience_years ? String(draft.experience_years) : ''} onChangeText={text => patch({ experience_years: whole(text) ?? 0 })} />
      <T weight="bold" style={label}>ДОСТУПНІСТЬ</T>
      <Row style={{ gap: 8, marginBottom: 24, flexWrap: 'wrap' }}><Chip title="Відкритий до замовлень" active={draft.availability !== 'busy'} onPress={() => patch({ availability: 'available' })} /><Chip title="Зараз зайнятий" active={draft.availability === 'busy'} onPress={() => patch({ availability: 'busy' })} /></Row>
    </View> : null}
    <Field label="ПРО СЕБЕ" accessibilityLabel="Про себе" value={draft.bio} onChangeText={bio => setDraft(p => ({ ...p, bio }))} multiline maxLength={1500} placeholder="Досвід, підхід до роботи або кілька слів про вас." />
    <Notice>Фото, ім’я, місто, опис і професійні відомості будуть видимі іншим користувачам у підключеному сервісі.</Notice>
    {error ? <T style={{ color: C.danger, marginBottom: 16 }}>{error}</T> : null}
    <Button title="Зберегти профіль" icon="check" busy={busy} onPress={() => { void save(); }} />
  </ScrollView></KeyboardAvoidingView></Page>;
}
export function SavedListingsScreen({ kind, onBack, navigate }: { kind: 'mine' | 'favorites'; onBack: () => void; navigate: (route: Route) => void }) {
  const store = useStore();
  const mine = kind === 'mine';
  const [status, setStatus] = useState<'all' | 'active' | 'hidden' | 'closed'>('all');
  const listings = store.listings.filter(l => !store.blocked.includes(l.owner_id) && (mine ? l.owner_id === store.profile.id && (status === 'all' || l.status === status) : store.favorites.includes(l.id)));
  return <Page><Header title={mine ? 'Мої оголошення' : 'Обране'} onBack={onBack} /><ScrollView contentContainerStyle={{ padding: 22, paddingBottom: 35 }}>
    <T style={{ color: C.muted, marginBottom: 22 }}>{mine ? 'Усі ваші послуги та заявки. Відкрийте оголошення, щоб змінити його або завершити.' : 'Повертайтеся до майстрів і проєктів, які вас зацікавили.'}</T>
    {mine ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 18 }} contentContainerStyle={{ gap: 8 }}>{([{ id: 'all', text: 'Усі' }, { id: 'active', text: 'Активні' }, { id: 'hidden', text: 'Приховані' }, { id: 'closed', text: 'Завершені' }] as const).map(s => <Chip key={s.id} title={s.text} active={status === s.id} onPress={() => setStatus(s.id)} />)}</ScrollView> : null}
    {listings.length ? listings.map(l => <ListingCard key={l.id} listing={l} onPress={() => navigate({ name: 'listing', id: l.id })} />) : <Empty title={mine ? (status === 'all' ? 'Почнімо з першого оголошення' : 'У цій категорії поки порожньо') : 'Збережіть щось особливе'} body={mine ? 'Розкажіть про свої послуги або опублікуйте завдання для майстра.' : 'Натисніть сердечко на картці послуги або заявки.'} icon={mine ? 'layers' : 'heart'} action={mine ? <Button title="Створити оголошення" icon="plus" onPress={() => navigate({ name: 'edit' })} /> : undefined} />}
  </ScrollView></Page>;
}
export function AboutScreen({ onBack }: { onBack: () => void }) {
  const store = useStore();
  return <Page bottom><Header title="Про застосунок і дані" onBack={onBack} /><ScrollView contentContainerStyle={{ padding: 22, paddingBottom: 40 }}>
    <T weight="display" style={{ fontSize: 30, lineHeight: 38, marginBottom: 16 }}>Kladka.UA</T>
    <T style={{ color: C.muted, lineHeight: 24 }}>Майданчик, що поєднує людей, які створюють простір, із тими, кому потрібна їхня майстерність.</T><Divider />
    <T weight="bold" style={{ marginBottom: 12 }}>Режим роботи</T>
    <Notice lime>{store.remote ? 'Підключений сервіс: дані зберігаються в MongoDB через сервер Kladka.UA та синхронізуються. Власник сервісу обробляє скарги й підтримку.' : 'Локальна версія: дані зберігаються на пристрої. Приклади бригад та заявки вигадані. Повідомлення й скарги нікуди не надсилаються.'}</Notice>
    <T weight="bold" style={{ marginBottom: 12 }}>Ваші дані</T><T style={{ color: C.muted, lineHeight: 24 }}>Публічний профіль містить фото, ім’я, місто, опис, професійні відомості та відгуки замовників. Телефон і налаштування новин доступні лише власнику акаунта. Оголошення й фотографії портфоліо доступні користувачам сервісу. Особисті повідомлення доступні учасникам відповідного чату. Власник сервісу технічно адмініструє базу: наскрізного шифрування в цій версії немає.</T>
    <Divider /><T weight="bold" style={{ marginBottom: 12 }}>Відгуки та рейтинг</T><T style={{ color: C.muted, lineHeight: 24 }}>Відгук може залишити лише замовник і лише після завершеного замовлення, один на кожне. Його видно всім разом з іменем автора; автор може змінити або видалити свій відгук. Адміністратор може приховати відгук, який порушує правила.</T>
    <Divider /><T weight="bold" style={{ marginBottom: 12 }}>Як працюють рекомендації</T><T style={{ color: C.muted, lineHeight: 24 }}>Порядок «Рекомендовані» залежить від міста й фаху у вашому профілі, активних оголошень, збереженого, а також від новизни, повноти оголошення, досвіду й відгуків. Перегляди та листування не аналізуємо, платного просування немає. Порядок можна змінити сортуванням.</T>
    <Divider /><T weight="bold" style={{ marginBottom: 12 }}>Видалення та блокування</T><T style={{ color: C.muted, lineHeight: 24 }}>У профілі можна видалити обліковий запис та пов’язані дані. У картці оголошення та чаті доступні скарга й блокування. Блокування забороняє нові повідомлення, але не видаляє попередню переписку.</T>
    <Divider /><T weight="bold" style={{ marginBottom: 12 }}>Правила спільноти</T><T style={{ color: C.muted, lineHeight: 24 }}>Розміщуйте правдиві описи та власні фотографії. Спам, шахрайство, погрози, дискримінація й незаконний контент заборонені. Погоджуйте обсяг робіт, кошторис і терміни до початку співпраці.</T>
    <Divider /><T weight="bold" style={{ marginBottom: 12 }}>Підтримка</T><T selectable style={{ color: C.muted, lineHeight: 24 }}>{supportEmail || 'Контакт підтримки ще не налаштований. Перед публічним запуском власник має додати email підтримки та повну політику приватності.'}</T>
    <Divider /><T style={{ color: C.muted, fontSize: 11 }}>Версія {APP_VERSION} · Авторські фотографії інтер’єрів: Unsplash, лише для ілюстрації локальних прикладів.</T>
  </ScrollView></Page>;
}
