import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { C } from '../theme';
import { dayText, isoDay, monthWeeks } from '../domain/dates';
import { ChoiceModal, Icon, RoundButton, Row, T } from './UI';

const names = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];
const YEARS_AHEAD = 2;

/** An optional day in the future, chosen in a calendar. */
export function DateField({ label, value, onChange }: { label: string; value: string | null; onChange: (day: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const now = new Date(), today = isoDay(now);
  const [month, setMonth] = useState(now.getFullYear() * 12 + now.getMonth());
  const first = now.getFullYear() * 12 + now.getMonth();
  const year = Math.floor(month / 12);
  function show() { setMonth(value && value >= today ? Number(value.slice(0, 4)) * 12 + Number(value.slice(5, 7)) - 1 : first); setOpen(true); }
  return <View>
    <Row style={{ minHeight: 54, borderRadius: 14, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, paddingLeft: 16, paddingRight: 8 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value ? dayText(value) : 'не вказано'}`} onPress={show} style={{ flex: 1, minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 11 }}>
        <Icon name="calendar" size={18} color={C.accent} /><T style={{ color: value ? C.text : C.placeholder }}>{value ? dayText(value) : 'Оберіть дату'}</T>
      </Pressable>
      {value ? <Pressable accessibilityRole="button" accessibilityLabel="Прибрати дату" hitSlop={8} onPress={() => onChange(null)} style={{ padding: 10 }}><Icon name="x" size={17} color={C.muted} /></Pressable> : null}
    </Row>
    <ChoiceModal title={label} open={open} onClose={() => setOpen(false)}>
      <Row style={{ justifyContent: 'space-between', marginBottom: 14 }}>
        <View style={{ opacity: month > first ? 1 : 0.35 }}><RoundButton icon="chevron-left" label="Попередній місяць" onPress={() => setMonth(m => Math.max(first, m - 1))} /></View>
        <T accessibilityLiveRegion="polite" weight="bold" style={{ fontSize: 16 }}>{names[month % 12]} {year}</T>
        <RoundButton icon="chevron-right" label="Наступний місяць" onPress={() => setMonth(m => Math.min(first + YEARS_AHEAD * 12, m + 1))} />
      </Row>
      <Row>{['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'].map(d => <T key={d} style={{ flex: 1, textAlign: 'center', fontSize: 12, color: C.muted, marginBottom: 6 }}>{d}</T>)}</Row>
      {monthWeeks(year, month % 12).map((week, i) => <Row key={i}>{week.map((day, j) => {
        if (!day) return <View key={j} style={{ flex: 1 }} />;
        const past = day < today, on = day === value;
        return <Pressable key={j} accessibilityRole="button" accessibilityLabel={dayText(day)} accessibilityState={{ selected: on, disabled: past }} disabled={past} onPress={() => { onChange(day); setOpen(false); }} style={({ pressed }) => ({ flex: 1, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: on ? C.lime : pressed ? C.raised : 'transparent', borderWidth: day === today ? 1 : 0, borderColor: C.accentLine })}>
          <T weight={on ? 'bold' : 'medium'} style={{ color: on ? C.dark : past ? C.placeholder : C.text, opacity: past ? 0.55 : 1 }}>{Number(day.slice(8))}</T>
        </Pressable>;
      })}</Row>)}
    </ChoiceModal>
  </View>;
}
