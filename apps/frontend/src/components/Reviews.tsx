import React from 'react';
import { View } from 'react-native';
import { C, categoryTitle } from '../theme';
import type { MemberReview } from '../state/search';
import { Row, T } from './UI';

const day = (value: string) => new Date(value).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });

export function ReviewList({ reviews }: { reviews: MemberReview[] }) {
  return <View style={{ gap: 12 }}>{reviews.map(r => <View key={r.id} style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 16, gap: 8 }}>
    <Row style={{ justifyContent: 'space-between', gap: 10 }}>
      <T accessible accessibilityLabel={`Оцінка ${r.rating} з 5`} style={{ fontSize: 17, lineHeight: 24, color: C.accent, letterSpacing: 1 }}>{'★'.repeat(r.rating)}<T style={{ fontSize: 17, lineHeight: 24, color: C.placeholder, letterSpacing: 1 }}>{'☆'.repeat(5 - r.rating)}</T></T>
      <T style={{ fontSize: 12, color: C.muted }}>{day(r.created_at)}</T>
    </Row>
    {r.text ? <T selectable style={{ color: C.body, lineHeight: 22 }}>{r.text}</T> : null}
    <T style={{ fontSize: 12, lineHeight: 18, color: C.muted }}>{[r.author + (r.author_city ? `, ${r.author_city}` : ''), r.category ? categoryTitle(r.category) : ''].filter(Boolean).join(' · ')}</T>
  </View>)}</View>;
}
