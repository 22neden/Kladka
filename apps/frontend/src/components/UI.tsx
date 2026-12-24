import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C, fonts, categoryTitle, shadow } from '../theme';
import type { Listing, Profile } from '../domain/types';
import { imageSource } from '../lib/media';
import { initials, priceLabel, ratingLabel, reviewsLabel, shortDate, trustLabel } from '../domain/logic';
import { neededByLabel } from '../domain/dates';
import { COLUMN, FULL, useColumns, useWide } from '../lib/layout';
import type { IconName } from '../icons';
import { useStore } from '../state/AppStore';
import { Icon } from './Icon';

export { Icon };
export type { IconName };
export function T({ weight = 'regular', style, ...props }: TextProps & { weight?: keyof typeof fonts }) { return <Text {...props} style={[{ color: C.text, fontFamily: fonts[weight], fontSize: 14, lineHeight: 21 }, style]} />; }
export function Button({ title, onPress, icon, variant = 'primary', busy = false, disabled = false, style, testID }: {
  title: string; onPress: () => void; icon?: IconName; variant?: 'primary' | 'secondary' | 'danger'; busy?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const primary = variant === 'primary';
  const color = primary ? C.dark : variant === 'danger' ? C.danger : C.text;
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={title} disabled={busy || disabled} onPress={onPress} style={({ pressed }) => [s.button, { backgroundColor: primary ? C.lime : variant === 'danger' ? C.dangerSoft : C.raised, opacity: busy || disabled ? 0.45 : pressed ? 0.8 : 1 }, primary && !(busy || disabled) && { boxShadow: shadow.glow }, style]}>
    {busy ? <ActivityIndicator color={color} /> : icon ? <Icon name={icon} color={color} size={18} /> : null}
    <T weight="bold" style={{ color, fontSize: 14 }}>{title}</T>
  </Pressable>;
}
export function RoundButton({ icon, onPress, label, active = false }: { icon: IconName; onPress: () => void; label: string; active?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={({ pressed }) => [s.round, { backgroundColor: active ? C.lime : C.raised, opacity: pressed ? 0.7 : 1 }]}><Icon name={icon} color={active ? C.dark : C.text} size={19} /></Pressable>;
}
export function Field({ label, style, ...props }: TextInputProps & { label?: string }) {
  return <View style={{ gap: 8, marginBottom: 18 }}>{label ? <T weight="bold" style={{ color: C.muted, fontSize: 12 }}>{label}</T> : null}<TextInput accessibilityLabel={label} placeholderTextColor={C.placeholder} selectionColor={C.accent} {...props} style={[s.input, props.multiline && { height: 140, paddingTop: 15, textAlignVertical: 'top' }, style]} /></View>;
}
/** `removable` marks a chosen filter that a press takes away; `soft` is the pale choice used beside green buttons. */
export function Chip({ title, active, onPress, icon, removable = false, soft = false }: { title: string; active?: boolean; onPress?: () => void; icon?: IconName; removable?: boolean; soft?: boolean }) {
  return <Pressable accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={removable ? `Прибрати фільтр: ${title}` : title} accessibilityState={{ selected: Boolean(active) }} onPress={onPress} style={[s.chip, active && (soft ? { backgroundColor: C.accentSoft, borderColor: C.accent } : { backgroundColor: C.lime, borderColor: C.lime })]}>
    {icon ? <Icon name={icon} size={14} color={active ? C.dark : C.muted} /> : null}
    <T weight="medium" numberOfLines={1} style={{ flexShrink: 1, fontSize: soft ? 13 : 12, color: active ? soft ? C.accent : C.dark : soft ? C.body : C.muted }}>{title}</T>
    {removable ? <Icon name="x" size={13} color={active ? C.dark : C.muted} /> : null}
  </Pressable>;
}
/** One of several options with an explanation; the chosen one is ticked. */
export function OptionRow({ title, hint, active, onPress }: { title: string; hint?: string; active: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="radio" accessibilityLabel={hint ? `${title}, ${hint}` : title} accessibilityState={{ checked: active }} aria-checked={active} onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingVertical: 9, paddingHorizontal: 14, borderRadius: 14, backgroundColor: active ? C.accentSoft : pressed ? C.raised : 'transparent' })}>
    <View style={{ flex: 1 }}><T weight={active ? 'bold' : 'medium'} style={{ color: active ? C.accent : C.text }}>{title}</T>{hint ? <T style={{ fontSize: 12, lineHeight: 17, color: C.muted }}>{hint}</T> : null}</View>
    {active ? <Icon name="check" size={18} color={C.accent} /> : null}
  </Pressable>;
}
/** A few equal choices, one of which is always on. */
export function Segments<V extends string>({ value, options, onChange }: { value: V; options: readonly (readonly [V, string])[]; onChange: (value: V) => void }) {
  return <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: C.raised, borderRadius: 16, padding: 4 }}>
    {options.map(([id, title]) => {
      const on = value === id;
      return <Pressable key={id} accessibilityRole="tab" accessibilityLabel={title} accessibilityState={{ selected: on }} aria-selected={on} onPress={() => onChange(id)} style={[{ flexGrow: 1, flexShrink: 1, minHeight: 42, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 12 }, on && { backgroundColor: C.card, boxShadow: '0 1px 4px rgba(13, 18, 11, 0.12)' }]}>
        <T weight={on ? 'bold' : 'medium'} numberOfLines={1} style={{ fontSize: 12.5, color: on ? C.text : C.muted }}>{title}</T>
      </Pressable>;
    })}
  </View>;
}
/** A bordered capsule with two or three views of one screen. */
export function PillTabs<V extends string>({ value, options, onChange }: { value: V; options: readonly (readonly [V, string])[]; onChange: (value: V) => void }) {
  return <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: C.card, borderRadius: 24, borderWidth: 1, borderColor: C.line }}>
    {options.map(([id, title]) => {
      const on = value === id;
      return <Pressable key={id} accessibilityRole="tab" accessibilityLabel={title} accessibilityState={{ selected: on }} aria-selected={on} onPress={() => onChange(id)} style={{ flex: 1, minHeight: 44, margin: -1, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', borderRadius: 24, borderWidth: 1, borderColor: on ? C.accent : 'transparent', backgroundColor: on ? C.accentSoft : 'transparent' }}>
        <T weight={on ? 'bold' : 'medium'} numberOfLines={1} style={{ fontSize: 13, color: on ? C.accent : C.body }}>{title}</T>
      </Pressable>;
    })}
  </View>;
}
const tones = { green: [C.accentSoft, C.accent], blue: [C.infoSoft, C.info], amber: [C.warnSoft, C.warn], red: [C.dangerSoft, C.danger], plain: [C.raised, C.body] } as const;
export type Tone = keyof typeof tones;
/** What is going on with the item, in a few words. */
export function Status({ title, tone, icon }: { title: string; tone: Tone; icon?: IconName }) {
  const [background, color] = tones[tone];
  return <View style={{ alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 9, backgroundColor: background }}>
    {icon ? <Icon name={icon} size={14} color={color} /> : null}<T weight="medium" numberOfLines={1} style={{ flexShrink: 1, fontSize: 12, lineHeight: 17, color }}>{title}</T>
  </View>;
}
/** Shown only when an administrator has checked the person. */
export function Trusted({ person }: { person?: Pick<Profile, 'provider_type' | 'trusted'> }) { return person?.trusted ? <Status title={trustLabel(person)} tone="green" icon="check-circle" /> : null; }
/** A quiet bordered button inside a card. */
export function CardButton({ title, onPress, icon, disabled = false, expanded }: { title: string; onPress: () => void; icon?: IconName; disabled?: boolean; expanded?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled, expanded }} aria-expanded={expanded} disabled={disabled} onPress={onPress} style={({ pressed }) => ({ minHeight: 44, borderRadius: 13, borderWidth: 1, borderColor: C.accentLine, backgroundColor: pressed ? C.accentSoft : C.card, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 12, opacity: disabled ? 0.5 : 1 })}>
    {icon ? <Icon name={icon} size={17} color={C.accent} /> : null}<T weight="bold" numberOfLines={1} style={{ flexShrink: 1, fontSize: 13, color: C.accent }}>{title}</T>{expanded === undefined ? null : <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={C.accent} />}
  </Pressable>;
}
/** The first photo or, without one, a quiet icon. */
export function Thumb({ uri, icon, size, height = size, radius = 14 }: { uri?: string; icon: IconName; size: number; height?: number; radius?: number }) {
  const shape = { width: size, height, borderRadius: radius, backgroundColor: C.accentSoft };
  return uri ? <Image source={imageSource(uri)} resizeMode="cover" style={shape} accessibilityIgnoresInvertColors /> : <View style={[shape, { alignItems: 'center', justifyContent: 'center' }]}><Icon name={icon} size={Math.round(size * 0.36)} color={C.accent} /></View>;
}
export function Place({ city }: { city: string }) {
  return city ? <Row style={{ gap: 4 }}><Icon name="map-pin" size={14} color={C.muted} /><T numberOfLines={1} style={{ flexShrink: 1, fontSize: 12.5, lineHeight: 18, color: C.muted }}>{city}</T></Row> : null;
}
export const panel = { backgroundColor: C.card, borderRadius: 20, borderWidth: 1, borderColor: C.line, boxShadow: shadow.soft } as const;
export function Avatar({ name, uri, size = 52 }: { name: string; uri?: string; size?: number }) {
  const shape = { width: size, height: size, borderRadius: size * 0.34 };
  return uri ? <Image source={{ uri }} style={[shape, { backgroundColor: C.raised }]} accessibilityIgnoresInvertColors /> :
    <View style={[shape, { backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' }]}><T weight="bold" style={{ color: C.accent, fontSize: size * 0.34, lineHeight: size * 0.46 }}>{initials(name) || '?'}</T></View>;
}
/** Nothing is shown without reviews: a newcomer has no rating, not a zero one. */
export function Rating({ person, size = 12, full = false }: { person?: Pick<Profile, 'rating' | 'reviews'>; size?: number; full?: boolean }) {
  if (!person?.rating || !person.reviews) return null;
  return <View accessible accessibilityLabel={`Рейтинг ${ratingLabel(person.rating)} з 5, ${reviewsLabel(person.reviews)}`} style={s.row}>
    <View style={{ marginRight: 4 }}><Icon name="star" size={size + 2} solid color={C.star} /></View>
    <T weight="bold" style={{ fontSize: size, lineHeight: size * 1.5 }}>{ratingLabel(person.rating)}</T>
    <T style={{ fontSize: size, lineHeight: size * 1.5, color: C.muted }}>{full ? ` · ${reviewsLabel(person.reviews)}` : ` (${person.reviews})`}</T>
  </View>;
}
/** Why the item is recommended. */
export function Reasons({ list }: { list?: string[] }) {
  return list?.length ? <Row style={{ gap: 6 }}><Icon name="check-circle" size={13} color={C.accent} /><T weight="medium" style={{ flex: 1, fontSize: 12, lineHeight: 17, color: C.accent }}>{list.join(' · ')}</T></Row> : null;
}
export function Pill({ children, lime = false }: { children: ReactNode; lime?: boolean }) { return <View style={[s.pill, lime && { backgroundColor: C.lime }]}><T weight="bold" style={{ fontSize: 10, lineHeight: 16, color: lime ? C.dark : C.text }}>{children}</T></View>; }
export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) { return <View style={[s.row, style]}>{children}</View>; }
export function Header({ title, onBack, right, center = false }: { title: string; onBack?: () => void; right?: ReactNode; center?: boolean }) {
  return <Row style={{ paddingHorizontal: 22, minHeight: 68, gap: 14 }}>
    {onBack ? <RoundButton icon="arrow-left" label="Назад" onPress={onBack} /> : null}
    <T accessibilityRole="header" weight="display" style={[{ fontSize: 22, letterSpacing: -0.4, flex: 1 }, center && { fontSize: 19, textAlign: 'center' }]}>{title}</T>{right}
  </Row>;
}
/** `full` — a screen with a grid of cards; the others stay a readable column on a computer. */
export function Page({ children, bottom = false, full = false }: { children: ReactNode; bottom?: boolean; full?: boolean }) {
  const wide = useWide();
  const outer = useRef<React.ComponentRef<typeof View>>(null);
  // Коліщатко миші над порожнім полем збоку має прокручувати сторінку, як на будь-якому сайті.
  useEffect(() => {
    if (!wide) return;
    const node = outer.current as unknown as HTMLElement;
    const onWheel = (e: WheelEvent) => {
      if (e.target !== node) return;
      [...node.querySelectorAll('div')].find(el => el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY))?.scrollBy({ top: e.deltaY });
    };
    node.addEventListener('wheel', onWheel, { passive: true });
    return () => node.removeEventListener('wheel', onWheel);
  }, [wide]);
  return <View ref={outer} style={{ flex: 1, backgroundColor: C.bg }}><SafeAreaView edges={bottom ? ['top', 'bottom'] : ['top']} style={[{ flex: 1, width: '100%' }, wide && { maxWidth: full ? FULL : COLUMN, alignSelf: 'center', paddingTop: 14 }]}>{children}</SafeAreaView></View>;
}
/** Width of a cell so that an incomplete last row keeps the same card size. */
export const cellStyle = (columns: number, gap: number) => columns < 2 ? { width: '100%' as const } : { width: `calc((100% - ${gap * (columns - 1)}px) / ${columns})` } as unknown as ViewStyle;
/** Cards one under another on a phone and in columns on a computer. */
export function Grid({ children, max = 3 }: { children: ReactNode; max?: number }) {
  const columns = Math.min(useColumns(), max);
  return columns < 2 ? <>{children}</> : <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', columnGap: 16 }}>{React.Children.map(children, child => child ? <View style={cellStyle(columns, 16)}>{child}</View> : null)}</View>;
}
export function Empty({ title, body, icon = 'search', action }: { title: string; body: string; icon?: IconName; action?: ReactNode }) {
  return <View style={s.empty}><View style={s.emptyIcon}><Icon name={icon} color={C.accent} size={27} /></View><T weight="bold" style={{ fontSize: 20, textAlign: 'center' }}>{title}</T><T style={{ textAlign: 'center', color: C.muted, maxWidth: 310 }}>{body}</T>{action}</View>;
}
export function Notice({ children, lime = false }: { children: ReactNode; lime?: boolean }) { return <View style={[s.notice, lime && { borderColor: C.accentLine, backgroundColor: C.accentSoft }]}><Icon name="info" color={lime ? C.accent : C.muted} size={16} /><T style={{ flex: 1, color: lime ? C.accent : C.muted, fontSize: 12, lineHeight: 18 }}>{children}</T></View>; }
export function Divider() { return <View style={{ height: 1, backgroundColor: C.line, marginVertical: 18 }} />; }
export function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) { return <View style={{ gap: 5, marginBottom: 18 }}><T weight="display" style={{ fontSize: 24, lineHeight: 32 }}>{title}</T>{subtitle ? <T style={{ color: C.muted }}>{subtitle}</T> : null}</View>; }

export function ListingCard({ listing, onPress, compact = false, author, reasons }: { listing: Listing; onPress: () => void; compact?: boolean; author?: Profile; reasons?: string[] }) {
  const store = useStore();
  const person = listing.kind === 'service' ? author ?? store.profiles.find(p => p.id === listing.owner_id) : undefined;
  const favorite = store.favorites.includes(listing.id);
  // Заявку закриває вже прийнята пропозиція, тож «завершено» пишемо лише після виконаного замовлення.
  const order = listing.kind === 'request' ? store.orders.find(o => o.request_id === listing.id && o.status !== 'cancelled')?.status : undefined;
  const state = listing.status === 'hidden' ? 'ПРИХОВАНО' : listing.status !== 'closed' ? '' : order === 'accepted' ? 'МАЙСТРА ОБРАНО' : order === 'in_progress' ? 'У РОБОТІ' : 'ЗАВЕРШЕНО';
  const [busy, setBusy] = useState(false);
  const [favoriteError, setFavoriteError] = useState('');
  const sample = listing.id.startsWith('10000000-');
  return <View style={[s.listing, compact && { marginBottom: 12 }]}>
    <Pressable accessibilityRole="button" accessibilityLabel={listing.title} onPress={onPress}>
      <View style={{ height: compact ? 150 : 218, backgroundColor: C.raised }}>
        {listing.images[0] ? <Image source={imageSource(listing.images[0])} style={{ width: '100%', height: '100%' }} resizeMode="cover" /> : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 }}><Icon name="tool" size={36} color={C.accent} /><T style={{ color: C.muted }}>Простір для нових ідей</T></View>}
        <View style={{ position: 'absolute', left: 14, top: 14, flexDirection: 'row', gap: 6 }}><Pill>{categoryTitle(listing.category)}</Pill>{sample ? <Pill lime>ПРИКЛАД</Pill> : null}</View>
        <View style={{ position: 'absolute', left: 14, bottom: 14, flexDirection: 'row', gap: 6 }}>
          {state ? <Pill>{state}</Pill> : null}
          {listing.moderation_status && listing.moderation_status !== 'approved' ? <Pill lime>{listing.moderation_status === 'pending' ? 'НА ПЕРЕВІРЦІ' : 'ВІДХИЛЕНО'}</Pill> : null}
        </View>
      </View>
      <View style={{ padding: 18, gap: 10 }}>
        <Row style={{ justifyContent: 'space-between', gap: 8 }}><Row style={{ flex: 1, gap: 8 }}><T style={{ fontSize: 12, color: C.muted, flexShrink: 1 }} numberOfLines={1}>{listing.team_name || (listing.kind === 'service' ? person?.name || 'Майстер' : 'Заявка на роботи')}</T><Rating person={person} /></Row><Row style={{ gap: 4, flexShrink: 0, maxWidth: '50%' }}><Icon name="map-pin" color={C.muted} size={12} /><T numberOfLines={1} style={{ color: C.muted, fontSize: 12, flexShrink: 1 }}>{listing.city}</T></Row></Row>
        <T weight="bold" style={{ fontSize: 19, lineHeight: 27 }} numberOfLines={2}>{listing.title}</T>
        <Row style={{ justifyContent: 'space-between', paddingTop: 4 }}><T weight="bold" style={{ color: C.accent, fontSize: 16 }}>{priceLabel(listing)}</T><Icon name="arrow-up-right" color={C.accent} size={21} /></Row>
        {listing.kind === 'request' ? <T style={{ color: C.muted, fontSize: 11 }}>{[listing.urgency === 'urgent' ? 'Терміново' : '', neededByLabel(listing), shortDate(listing.created_at)].filter(Boolean).join(' · ')}</T> : null}
        <Reasons list={reasons} />
      </View>
    </Pressable>
    <Pressable disabled={busy} accessibilityRole="button" accessibilityLabel={favorite ? 'Прибрати з обраного' : 'Додати в обране'} onPress={async () => { setBusy(true); setFavoriteError(''); try { await store.toggleFavorite(listing.id); } catch { setFavoriteError('Не вдалося зберегти. Спробуй ще раз.'); } finally { setBusy(false); } }} style={{ position: 'absolute', right: 14, top: 14, width: 36, height: 36, borderRadius: 18, backgroundColor: '#FFFFFFE6', alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="heart" solid={favorite} color={favorite ? C.heart : C.text} size={19} />
    </Pressable>
    {favoriteError ? <T style={{ padding: 12, color: C.danger, fontSize: 12 }}>{favoriteError}</T> : null}
  </View>;
}
// Системна смуга прокрутки на Windows займає пів відступу аркуша, тому у вебі робимо її тонкою.
export const thinScrollbar = Platform.OS === 'web' ? { scrollbarWidth: 'thin', scrollbarColor: `${C.line} transparent` } as ViewStyle : undefined;
/** Bottom sheet frame. `fill` keeps it at full height, so it does not jump when its content changes (search, tabs). */
export function Sheet({ title, open, onClose, onBack, fill = false, children }: { title: string; open: boolean; onClose: () => void; onBack?: () => void; fill?: boolean; children: ReactNode }) {
  const wide = useWide();
  return <Modal visible={open} animationType={wide ? 'fade' : 'slide'} transparent onRequestClose={onBack ?? onClose}>
    <View style={{ flex: 1, justifyContent: wide ? 'center' : 'flex-end', backgroundColor: C.backdrop }}>
      <View style={{ backgroundColor: C.card, boxShadow: shadow.lift, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderBottomLeftRadius: wide ? 28 : 0, borderBottomRightRadius: wide ? 28 : 0, maxHeight: '90%', height: fill ? '90%' : undefined, overflow: 'hidden', width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        {wide ? null : <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: C.line, alignSelf: 'center', marginTop: 12 }} />}
        <Header title={title} onBack={onBack} right={<RoundButton icon="x" label="Закрити" onPress={onClose} />} />
        {children}
      </View>
    </View>
  </Modal>;
}
export function ChoiceModal({ children, ...sheet }: { title: string; open: boolean; onClose: () => void; fill?: boolean; children: ReactNode }) {
  return <Sheet {...sheet}><ScrollView keyboardShouldPersistTaps="handled" style={thinScrollbar} contentContainerStyle={{ padding: 22, paddingTop: 8, paddingBottom: 44 }}>{children}</ScrollView></Sheet>;
}
export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  button: { minHeight: 54, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 18 },
  round: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  // Менший за 16 текст змушує Safari на iPhone наближати сторінку, коли торкаються поля.
  input: { minHeight: 54, backgroundColor: C.card, borderRadius: 14, paddingHorizontal: 16, color: C.text, fontFamily: fonts.regular, fontSize: 16, borderWidth: 1, borderColor: C.line },
  chip: { maxWidth: 320, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 30, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, flexDirection: 'row', alignItems: 'center', gap: 6 },
  pill: { alignSelf: 'flex-start', backgroundColor: '#FFFFFFEB', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, maxWidth: 220 },
  empty: { padding: 30, paddingVertical: 50, alignItems: 'center', gap: 16 },
  emptyIcon: { width: 68, height: 68, borderRadius: 24, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' },
  notice: { padding: 14, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, gap: 10, flexDirection: 'row', alignItems: 'flex-start', marginBottom: 16 },
  listing: { backgroundColor: C.card, borderRadius: 24, overflow: 'hidden', marginBottom: 22, borderColor: C.line, borderWidth: 1, boxShadow: shadow.soft },
});
