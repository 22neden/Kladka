import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C, shadow } from '../theme';
import { T, Button, Icon, Row, Field } from '../components/UI';
import { loginProviders, signIn, type LoginProvider } from '../lib/backend';
import { authError, resendConfirmation, confirmEmail, emailLogin, emailSignup, requireTerms, termsUrl } from '../lib/emailAuth';
import { passwordRules, validEmail } from '../lib/authValidation';
import { RecoveryModal } from '../components/RecoveryModal';
import { privacyUrl } from '../lib/links';
import { useStore } from '../state/AppStore';

type Mode = 'login' | 'register' | 'confirm';

// Часті помилки в домені пошти.
const domainTypos: Record<string, string> = {
  'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gmail.con': 'gmail.com', 'gmail.co': 'gmail.com',
  'urk.net': 'ukr.net', 'ukr.ne': 'ukr.net', 'ukr.nte': 'ukr.net',
  'icloud.con': 'icloud.com', 'iclod.com': 'icloud.com', 'outlok.com': 'outlook.com', 'hotmial.com': 'hotmail.com',
};

function suggestEmail(address: string) {
  const [user, domain, extra] = address.split('@');
  const fixed = domain ? domainTypos[domain.toLowerCase()] : undefined;
  return user && fixed && extra === undefined ? `${user}@${fixed}` : '';
}

// Відлік за часом завершення: не збивається, коли застосунок був у фоні.
function useCooldown() {
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const left = Math.max(0, Math.ceil((until - now) / 1000));
  useEffect(() => {
    if (!left) return;
    const timer = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(timer);
  }, [left, now]);
  const start = (seconds: number) => { const time = Date.now(); setNow(time); setUntil(time + seconds * 1000); };
  return [left, start] as const;
}

function Hint({ children, color = C.muted }: { children: React.ReactNode; color?: string }) {
  return <T accessibilityLiveRegion="polite" style={{ color, fontSize: 12, marginTop: -8, marginBottom: 16 }}>{children}</T>;
}

const legalLink = { color: C.accent, fontSize: 12, lineHeight: 19, textDecorationLine: 'underline' } as const;
function TextLink({ title, onPress, disabled, testID }: { title: string; onPress: () => void; disabled?: boolean; testID?: string }) {
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={title} disabled={disabled} onPress={onPress} style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', opacity: disabled ? 0.5 : pressed ? 0.6 : 1 })}><T weight="bold" style={{ color: C.accent }}>{title}</T></Pressable>;
}

export function AuthScreen() {
  const { width, height } = useWindowDimensions();
  const roomy = width >= 600;
  const store = useStore();
  const [recovery, setRecovery] = useState(false);
  const [cooldown, startCooldown] = useCooldown();
  const [info, setInfo] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [mode, setMode] = useState<Mode>('login');
  const [busy, setBusy] = useState<string | null>(null);
  const pending = useRef(false);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [visible, setVisible] = useState(false);
  const [providers, setProviders] = useState<LoginProvider[]>([]);
  useEffect(() => { let alive = true; void loginProviders().then(list => { if (alive) setProviders(list); }); return () => { alive = false; }; }, []);
  const [news, setNews] = useState(false);
  const [code, setCode] = useState('');
  const register = mode === 'register';
  const rules = passwordRules(password);
  const address = email.trim();
  const emailOk = validEmail(address);
  const suggestion = suggestEmail(address);
  const strong = rules.every(r => r.valid);
  const valid = emailOk && Boolean(password) && (!register || (strong && repeat === password));
  const codeOk = /^\d{6,10}$/.test(code);
  const canSubmit = !busy && (mode === 'confirm' ? codeOk : valid);
  function switchMode(next: Mode) { setMode(next); setError(''); setInfo(''); setPassword(''); setRepeat(''); setVisible(false); setCode(''); setEmailTouched(false); }
  // Будь-яке редагування прибирає старе повідомлення про помилку.
  const edit = (set: (value: string) => void) => (value: string) => { set(value); setError(''); setInfo(''); };
  const send = () => { if (canSubmit) void run('email', submit); };
  async function run(key: string, action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true; setBusy(key); setError(''); setInfo('');
    try { await action(); } catch (e) { setError(authError(e)); if ((e as { code?: string } | null)?.code === 'email_not_confirmed') { setMode('confirm'); } }
    finally { pending.current = false; setBusy(null); }
  }
  async function submit() {
    if (mode === 'confirm') { await confirmEmail(address, code, password); return; }
    if (!valid) throw new Error('Перевірте email та пароль.');
    if (register) {
      const active = await emailSignup(address, password, name.trim(), news);
      setRepeat('');
      if (!active) { setMode('confirm'); startCooldown(60); }
    } else await emailLogin(address, password);
  }
  async function openTerms() {
    try { requireTerms(); await Linking.openURL(termsUrl); }
    catch (e) { setError(authError(e)); }
  }
  const locked = Boolean(busy);
  const title = mode === 'confirm' ? 'Перевірте пошту' : register ? 'Реєстрація' : 'Вхід';
  const form = <View>
    <T accessibilityRole="header" weight="display" style={{ fontSize: 28, lineHeight: 36, letterSpacing: -0.6, marginBottom: mode === 'confirm' ? 8 : 22 }}>{title}</T>
    {mode === 'confirm' ? <>
      <T style={{ color: C.muted, marginBottom: 20 }}>Якщо ця адреса доступна для реєстрації, ми надіслали код на <T weight="bold">{address}</T>.</T>
      <Field label="Код із листа" accessibilityLabel="Код із листа" value={code} onChangeText={edit(value => setCode(value.replace(/\D/g, '').slice(0, 10)))} onSubmitEditing={send} returnKeyType="done" keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code" editable={!busy} />
      <Hint>Не бачите листа? Перевірте теку «Спам».</Hint>
    </> : <>
      {register ? <Field label="Ім’я (необов’язково)" accessibilityLabel="Ім’я" value={name} onChangeText={edit(setName)} autoComplete="name" maxLength={80} editable={!busy} /> : null}
      <Field testID="auth-email" label="Email" accessibilityLabel="Email" value={email} onChangeText={edit(setEmail)} onBlur={() => setEmailTouched(true)} onSubmitEditing={register ? undefined : send} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" editable={!busy} />
      {suggestion ? <Pressable accessibilityRole="button" onPress={() => setEmail(suggestion)}><Hint color={C.accent}>Можливо, ви мали на увазі {suggestion}? Натисніть, щоб виправити.</Hint></Pressable>
        : emailTouched && address && !emailOk ? <Hint color={C.danger}>Схоже, в адресі є помилка.</Hint> : null}
      <View><Field testID="auth-password" label="Пароль" accessibilityLabel="Пароль" value={password} onChangeText={edit(setPassword)} onSubmitEditing={register ? undefined : send} returnKeyType={register ? 'next' : 'go'} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} textContentType={register ? 'newPassword' : 'password'} autoComplete={register ? 'new-password' : 'current-password'} editable={!busy} style={{ paddingRight: 56 }} /><Pressable accessibilityRole="button" accessibilityLabel={visible ? 'Приховати пароль' : 'Показати пароль'} onPress={() => setVisible(!visible)} style={{ position: 'absolute', right: 4, top: 29, width: 50, height: 54, alignItems: 'center', justifyContent: 'center' }}><Icon name={visible ? 'eye-off' : 'eye'} color={C.muted} /></Pressable></View>
      {register ? <>
        {/* Вимоги видно, лише доки пароль їм не відповідає. */}
        {strong ? null : <View style={{ marginTop: -6, marginBottom: 18, gap: 5 }}><T style={{ fontSize: 13, lineHeight: 19, color: C.muted }}>Пароль має містити:</T>{rules.map(rule => <Row key={rule.label} style={{ gap: 8 }}><Icon name={rule.valid ? 'check-circle' : 'circle'} size={15} color={rule.valid ? C.accent : C.muted} /><T style={{ flex: 1, fontSize: 13, lineHeight: 19, color: rule.valid ? C.accent : C.muted }}>{rule.label}</T></Row>)}</View>}
        <Field label="Повторіть пароль" accessibilityLabel="Повторіть пароль" value={repeat} onChangeText={edit(setRepeat)} onSubmitEditing={send} returnKeyType="go" secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} textContentType="newPassword" autoComplete="new-password" editable={!busy} />
        {repeat && repeat !== password ? <Hint color={C.danger}>Паролі не збігаються.</Hint> : null}
        <Pressable testID="newsletter-checkbox" accessibilityRole="checkbox" aria-checked={news} accessibilityState={{ checked: news }} disabled={locked} onPress={() => setNews(!news)} style={{ flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 44, marginTop: -6, marginBottom: 12 }}><Icon name={news ? 'check-square' : 'square'} color={news ? C.accent : C.muted} /><T style={{ flex: 1, fontSize: 13, lineHeight: 19, color: C.muted }}>Хочу отримувати новини Kladka.UA</T></Pressable>
      </> : <View style={{ alignItems: 'flex-end', marginTop: -10, marginBottom: 10 }}><TextLink title="Забули пароль?" disabled={locked} onPress={() => setRecovery(true)} /></View>}
    </>}
    {error ? <T accessibilityRole="alert" style={{ color: C.danger, marginBottom: 14 }}>{error}</T> : null}
    {info ? <T accessibilityLiveRegion="polite" style={{ color: C.accent, marginBottom: 14 }}>{info}</T> : null}
    <Button testID="auth-submit" title={mode === 'confirm' ? 'Підтвердити' : register ? 'Зареєструватися' : 'Увійти'} busy={busy === 'email'} disabled={!canSubmit} onPress={send} style={{ boxShadow: 'none' }} />
    {mode === 'confirm' ? <View style={{ alignItems: 'center', marginTop: 12 }}>
      <TextLink title={cooldown ? `Повторний код через ${cooldown} с` : 'Надіслати код повторно'} disabled={locked || cooldown > 0} onPress={() => { void run('resend', async () => { await resendConfirmation(address); startCooldown(60); setInfo('Запит на повторний код надіслано. Перевірте пошту.'); }); }} />
      <TextLink title="Змінити email" disabled={locked} onPress={() => switchMode('register')} />
      <TextLink title="Повернутися до входу" disabled={locked} onPress={() => switchMode('login')} />
    </View> : <>
      {!register && providers.length ? <View style={{ gap: 10, marginTop: 18 }}>
        <Row style={{ gap: 12, marginBottom: 8 }}><View style={{ flex: 1, height: 1, backgroundColor: C.line }} /><T style={{ color: C.muted, fontSize: 13 }}>або</T><View style={{ flex: 1, height: 1, backgroundColor: C.line }} /></Row>
        {providers.map(provider => <Button key={provider} title={provider === 'google' ? 'Увійти через Google' : 'Увійти через Facebook'} icon={provider === 'google' ? 'log-in' : 'facebook'} variant="secondary" busy={busy === provider} disabled={locked} onPress={() => { void run(provider, async () => { requireTerms(); await signIn(provider); }); }} />)}
      </View> : null}
      <Row style={{ justifyContent: 'center', flexWrap: 'wrap', columnGap: 6, marginTop: 14 }}>
        <T style={{ color: C.muted }}>{register ? 'Вже маєте акаунт?' : 'Немає акаунта?'}</T>
        <TextLink testID={register ? 'auth-login' : 'auth-register'} title={register ? 'Увійти' : 'Зареєструватися'} disabled={locked} onPress={() => switchMode(register ? 'login' : 'register')} />
      </Row>
    </>}
    {!store.remote ? <View style={{ marginTop: 14 }}><Button testID="enter-local" title="Відкрити локальну версію" variant="secondary" disabled={locked} onPress={store.enterLocal} /></View> : null}
  </View>;
  const legal = <T style={{ fontSize: 12, lineHeight: 19, color: C.muted, textAlign: 'center', paddingHorizontal: 12 }}>Продовжуючи, ви погоджуєтеся з <T accessibilityRole="link" onPress={() => { void openTerms(); }} style={legalLink}>Умовами</T> та <T accessibilityRole="link" onPress={() => { if (privacyUrl) void Linking.openURL(privacyUrl); }} style={legalLink}>Політикою приватності</T>.</T>;
  return <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* На телефоні форма займає всю ширину й починається згори, щоб клавіатура її не закривала. На більшому екрані — картка посередині. */}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: roomy ? 'center' : 'flex-start', paddingHorizontal: roomy ? 24 : 20, paddingTop: roomy ? 32 : Math.max(20, Math.min(64, height * 0.06)), paddingBottom: 28 }}>
        <View style={{ width: '100%', maxWidth: 420, gap: roomy ? 24 : 28 }}>
          <T weight="display" style={{ fontSize: 26, lineHeight: 34, letterSpacing: 0.4, color: C.accent, textAlign: 'center' }}>KLADKA</T>
          {roomy ? <View style={{ backgroundColor: C.card, borderRadius: 24, borderWidth: 1, borderColor: C.line, padding: 32, boxShadow: shadow.soft }}>{form}</View> : form}
          {mode === 'confirm' ? null : legal}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
    {recovery ? <RecoveryModal open initialEmail={emailOk ? address : ''} onClose={() => setRecovery(false)} /> : null}
  </SafeAreaView>;
}
