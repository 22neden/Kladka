import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C } from '../theme';
import { T, Button, Icon, Row, Notice, Field } from '../components/UI';
import { loginProviders, signIn, type LoginProvider } from '../lib/backend';
import { authError, resendConfirmation, confirmEmail, emailLogin, emailSignup, requireTerms, termsUrl } from '../lib/emailAuth';
import { passwordRules, validEmail } from '../lib/authValidation';
import { RecoveryModal } from '../components/RecoveryModal';
import { Landing, hasLanding } from '../components/Landing';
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

export function AuthScreen() {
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
  const passed = rules.filter(r => r.valid).length;
  const strong = passed === rules.length;
  const valid = emailOk && Boolean(password) && (!register || (strong && repeat === password));
  const codeOk = /^\d{6,10}$/.test(code);
  const canSubmit = !busy && (mode === 'confirm' ? codeOk : valid);
  // Пояснює, чому кнопка ще неактивна.
  const missing = mode === 'confirm' || valid || (!email && !password) ? ''
    : !emailOk ? 'Вкажіть коректний email.'
    : !password ? 'Введіть пароль.'
    : !strong ? 'Виконайте всі вимоги до пароля.'
    : 'Повторіть пароль без помилок.';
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
  const title = mode === 'confirm' ? 'Перевірте пошту' : register ? 'Почнімо будувати.' : 'З поверненням.';
  const subtitle = mode === 'confirm' ? 'Якщо реєстрація доступна для цієї адреси, ви отримаєте лист із кодом підтвердження.' : register ? 'Створіть профіль, щоб знаходити майстрів і нові замовлення.' : 'Увійдіть, щоб продовжити свої проєкти.';
  // Форма спільна для мобільного екрана входу та для hero-картки веблендингу.
  const form = <View style={{ gap: 22 }}>
        {mode !== 'confirm' ? <Row style={{ backgroundColor: C.raised, padding: 5, borderRadius: 16 }}>
          {(['login', 'register'] as const).map(value => <Pressable key={value} testID={'auth-' + value} accessibilityRole="tab" accessibilityState={{ selected: mode === value }} disabled={Boolean(busy)} onPress={() => switchMode(value)} style={{ flex: 1, paddingVertical: 13, borderRadius: 12, backgroundColor: mode === value ? C.lime : 'transparent' }}><T weight="bold" style={{ textAlign: 'center', color: mode === value ? C.dark : C.muted }}>{value === 'login' ? 'Увійти' : 'Зареєструватися'}</T></Pressable>)}
        </Row> : null}
        <View>
          {mode === 'confirm' ? <>
            <T style={{ color: C.accent, marginBottom: 16 }}>{address}</T>
            <Field label="Код із листа" accessibilityLabel="Код із листа" value={code} onChangeText={edit(value => setCode(value.replace(/\D/g, '').slice(0, 10)))} onSubmitEditing={send} returnKeyType="done" keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code" editable={!busy} />
            <Hint>Не бачите листа? Перевірте теку «Спам».</Hint>
          </> : <>
            {register ? <Field label="Ім’я (необов’язково)" accessibilityLabel="Ім’я" placeholder="Як до вас звертатися?" value={name} onChangeText={edit(setName)} autoComplete="name" maxLength={80} editable={!busy} /> : null}
            <Field testID="auth-email" label="Email" accessibilityLabel="Email" placeholder="you@example.com" value={email} onChangeText={edit(setEmail)} onBlur={() => setEmailTouched(true)} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" editable={!busy} />
            {suggestion ? <Pressable accessibilityRole="button" onPress={() => setEmail(suggestion)}><Hint color={C.accent}>Можливо, ви мали на увазі {suggestion}? Натисніть, щоб виправити.</Hint></Pressable>
              : emailTouched && address && !emailOk ? <Hint color={C.danger}>Схоже, в адресі є помилка.</Hint> : null}
            <View><Field testID="auth-password" label="Пароль" accessibilityLabel="Пароль" placeholder="Введіть пароль" value={password} onChangeText={edit(setPassword)} onSubmitEditing={register ? undefined : send} returnKeyType={register ? 'next' : 'go'} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} textContentType={register ? 'newPassword' : 'password'} autoComplete={register ? 'new-password' : 'current-password'} editable={!busy} style={{ paddingRight: 60 }} /><Pressable accessibilityRole="button" accessibilityLabel={visible ? 'Приховати пароль' : 'Показати пароль'} onPress={() => setVisible(!visible)} style={{ position: 'absolute', right: 6, top: 27, padding: 14 }}><Icon name={visible ? 'eye-off' : 'eye'} color={C.muted} /></Pressable></View>
            {register ? <>
              <View style={{ padding: 16, backgroundColor: C.raised, borderRadius: 16, gap: 7, marginBottom: 20 }}>
                <T weight="bold" style={{ marginBottom: 3, fontSize: 12 }}>Ваш пароль має містити:</T>
                <Row style={{ gap: 4, marginBottom: 5 }}>{rules.map((rule, i) => <View key={rule.label} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < passed ? C.lime : C.line }} />)}</Row>
                {rules.map(rule => <Row key={rule.label} style={{ gap: 8 }}><Icon name={rule.valid ? 'check-circle' : 'circle'} size={15} color={rule.valid ? C.accent : C.muted} /><T style={{ fontSize: 12, color: rule.valid ? C.accent : C.muted }}>{rule.label}</T></Row>)}
              </View>
              <Field label="Повторіть пароль" accessibilityLabel="Повторіть пароль" value={repeat} onChangeText={edit(setRepeat)} onSubmitEditing={send} returnKeyType="go" secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} textContentType="newPassword" editable={!busy} />
              {repeat ? <Hint color={repeat === password ? C.accent : C.danger}>{repeat === password ? 'Паролі збігаються.' : 'Паролі не збігаються.'}</Hint> : null}
              <Pressable testID="newsletter-checkbox" accessibilityRole="checkbox" aria-checked={news} accessibilityState={{ checked: news }} disabled={Boolean(busy)} onPress={() => setNews(!news)} style={{ flexDirection: 'row', gap: 12, paddingVertical: 12, marginBottom: 14 }}><Icon name={news ? 'check-square' : 'square'} color={news ? C.accent : C.muted} /><T style={{ flex: 1, fontSize: 12, color: C.muted }}>Так, я хочу отримувати інформацію про новини Kladka.UA.</T></Pressable>
            </> : null}
          </>}
          {error ? <T accessibilityRole="alert" style={{ color: C.danger, marginBottom: 16 }}>{error}</T> : null}
          {info ? <T accessibilityLiveRegion="polite" style={{ color: C.accent, marginBottom: 16 }}>{info}</T> : null}
          <Button testID="auth-submit" title={mode === 'confirm' ? 'Підтвердити email' : register ? 'Створити профіль' : 'Увійти'} icon="arrow-right" busy={busy === 'email'} disabled={!canSubmit} onPress={send} />
          {missing ? <T style={{ color: C.muted, fontSize: 12, textAlign: 'center', marginTop: 8 }}>{missing}</T> : null}
          {mode === 'login' ? <Button title="Забули пароль?" variant="secondary" style={{ marginTop: 12 }} disabled={Boolean(busy)} onPress={() => setRecovery(true)} /> : null}
          {mode === 'confirm' ? <Button title={cooldown ? `Повторний код через ${cooldown} с` : 'Надіслати код повторно'} variant="secondary" style={{ marginTop: 12 }} disabled={Boolean(busy) || cooldown > 0} onPress={() => { void run('resend', async () => { await resendConfirmation(address); startCooldown(60); setInfo('Запит на повторний код надіслано. Перевірте пошту.'); }); }} /> : null}
          {mode === 'confirm' ? <Button title="Змінити email" variant="secondary" disabled={Boolean(busy)} style={{ marginTop: 12 }} onPress={() => switchMode('register')} /> : null}
          {mode === 'confirm' ? <Button title="Повернутися до входу" variant="secondary" disabled={Boolean(busy)} style={{ marginTop: 12 }} onPress={() => switchMode('login')} /> : null}
        </View>
        {mode !== 'confirm' ? <>
          {!register && providers.length ? <><Row style={{ gap: 12 }}><View style={{ flex: 1, height: 1, backgroundColor: C.line }} /><T style={{ color: C.muted, fontSize: 12 }}>або продовжити через</T><View style={{ flex: 1, height: 1, backgroundColor: C.line }} /></Row>
          <View style={{ gap: 10 }}>{providers.map(provider => <Button key={provider} title={provider === 'google' ? 'Google' : 'Facebook'} icon={provider === 'google' ? 'log-in' : 'facebook'} variant="secondary" busy={busy === provider} disabled={Boolean(busy)} onPress={() => { void run(provider, async () => { requireTerms(); await signIn(provider); }); }} />)}</View></> : null}
          <T style={{ fontSize: 12, lineHeight: 19, color: C.muted, textAlign: 'center' }}>Створюючи профіль на Kladka.UA, ви погоджуєтеся з{' '}<T accessibilityRole="link" onPress={() => { void openTerms(); }} style={{ color: C.accent, fontSize: 12, textDecorationLine: 'underline' }}>Умовами використання</T>.</T>
        </> : null}
        {!store.remote ? <><Button testID="enter-local" title="Відкрити локальну версію" variant="secondary" disabled={Boolean(busy)} onPress={store.enterLocal} /><Notice>Локальний перегляд доступний без акаунта. Реєстрація та вхід запрацюють після підключення сервісу.</Notice></> : null}
  </View>;
  const recoveryModal = recovery ? <RecoveryModal open onClose={() => setRecovery(false)} /> : null;
  if (hasLanding) return <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
    <Landing form={form} formTitle={title} formSubtitle={subtitle} onRegister={() => switchMode('register')} onLogin={() => switchMode('login')} />
    {recoveryModal}
  </SafeAreaView>;
  return <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 24, paddingBottom: 40, gap: 22 }}>
        <Row style={{ justifyContent: 'space-between', paddingTop: 12 }}>
          <Row style={{ gap: 10 }}><View style={{ backgroundColor: C.lime, borderRadius: 13, padding: 11 }}><Icon name="layers" color={C.dark} /></View><T weight="display" style={{ fontSize: 24, lineHeight: 32 }}>Kladka<T weight="display" style={{ fontSize: 24, color: C.accent }}>.UA</T></T></Row>
          <T style={{ color: C.muted, fontSize: 10 }}>БУДУЄМО ЗВ’ЯЗКИ</T>
        </Row>
        <View style={{ gap: 8, paddingTop: 16 }}>
          <T style={{ color: C.accent, fontSize: 11, letterSpacing: 2 }}>ВАШ ПРОСТІР МОЖЛИВОСТЕЙ</T>
          <T weight="display" style={{ fontSize: 34, lineHeight: 42 }}>{title}</T>
          <T style={{ color: C.muted }}>{subtitle}</T>
        </View>
        {form}
        <T style={{ color: C.muted, fontSize: 10, textAlign: 'center', letterSpacing: 2 }}>KLADKA.UA · РАЗОМ БУДУЄМО БІЛЬШЕ</T>
      </ScrollView>
    </KeyboardAvoidingView>
    {recoveryModal}
  </SafeAreaView>;
}