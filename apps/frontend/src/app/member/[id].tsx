import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { back, navigate } from '../../lib/navigation';
import { useStore } from '../../state/AppStore';
import { useMember } from '../../state/search';
import { C, categoryTitle } from '../../theme';
import { InviteModal } from '../../components/Orders';
import { Moderation } from '../../components/Moderation';
import { ReviewList } from '../../components/Reviews';
import { Avatar, Button, Empty, Header, ListingCard, Notice, Page, Pill, Rating, RoundButton, Row, T, Trusted } from '../../components/UI';
import { plural, providerLabel, yearsLabel } from '../../domain/logic';

const SectionTitle = ({ children }: { children: string }) => <T accessibilityRole="header" weight="bold" style={{ fontSize: 20, lineHeight: 27, marginTop: 8 }}>{children}</T>;

export default function MemberProfile() {
  const { id, request } = useLocalSearchParams<{ id: string; request?: string }>();
  const store = useStore();
  const { member, person, status, error, complete, isMaster, retry } = useMember(id);
  const [inviting, setInviting] = useState(false);
  const [moderation, setModeration] = useState(false);
  const self = id === store.profile.id;
  if (store.blocked.includes(id)) return <Page><Header title="Профіль" onBack={back} /><Empty icon="slash" title="Користувача заблоковано" body="Ви не бачите оголошень одне одного й не можете листуватися. Розблокувати можна в меню профілю." /></Page>;
  if (!person) return <Page><Header title="Профіль" onBack={back} />{status === 'loading' ? <View style={{ paddingVertical: 80 }}><ActivityIndicator color={C.accent} /></View>
    : status === 'error' ? <Empty icon="wifi-off" title="Не вдалося завантажити" body={error} action={<Button title="Спробувати ще раз" icon="refresh-cw" onPress={retry} />} />
    : <Empty title="Профіль недоступний" body="Користувача видалено, заблоковано або він ще не має публічних оголошень." />}</Page>;

  const professional = person.role === 'professional' || isMaster;
  const listings = member?.listings ?? [];
  const reviews = complete ? member?.reviews ?? [] : [];
  const facts = [person.experience_years ? `Досвід ${yearsLabel(person.experience_years)}, зі слів користувача` : '', person.jobs ? `${person.jobs} ${plural(person.jobs, 'замовлення', 'замовлення', 'замовлень')} виконано через Kladka.UA` : ''].filter(Boolean);
  return <Page><Header title={self ? 'Ваш публічний профіль' : 'Профіль користувача'} onBack={back} right={self ? undefined : <RoundButton icon="more-horizontal" label="Поскаржитися або заблокувати" onPress={() => setModeration(true)} />} />
    <ScrollView contentContainerStyle={{ padding: 22, paddingTop: 8, paddingBottom: 40, gap: 18 }}>
      <View style={{ backgroundColor: C.card, padding: 22, borderRadius: 24, borderWidth: 1, borderColor: C.line, gap: 14 }}>
        <Row style={{ gap: 16 }}>
          <Avatar name={person.name} uri={person.avatar_url} size={80} />
          <View style={{ flex: 1, gap: 4 }}>
            <T accessibilityRole="header" weight="display" style={{ fontSize: 22, lineHeight: 29 }}>{person.name}</T>
            <T style={{ color: C.muted, fontSize: 13 }}>{professional ? providerLabel(person) : 'Замовник'} · {person.city || 'місто не вказане'}</T>
            <Rating person={person} size={14} full />
            <Trusted person={person} />
          </View>
        </Row>
        {professional ? <Pill lime={person.availability !== 'busy'}>{person.availability === 'busy' ? 'Зараз зайнятий' : 'Відкритий до замовлень'}</Pill> : null}
        {person.trusted ? <T style={{ fontSize: 12, lineHeight: 18, color: C.muted }}>Адміністратор Kladka.UA поспілкувався з виконавцем і переглянув приклади його робіт. Це не гарантія якості: погоджуйте ціну й терміни до початку.</T> : null}
        {facts.map(fact => <T key={fact} style={{ fontSize: 13, lineHeight: 19, color: C.body }}>{fact}</T>)}
        {professional && person.specialties?.length ? <Row style={{ flexWrap: 'wrap', gap: 7 }}>{person.specialties.map(s => <View key={s} style={{ backgroundColor: C.raised, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 6 }}><T weight="medium" style={{ fontSize: 12, lineHeight: 17 }}>{categoryTitle(s)}</T></View>)}</Row> : null}
        <T selectable style={{ color: C.muted, lineHeight: 22 }}>{person.bio || 'Користувач ще не додав опис.'}</T>
        {!self && isMaster && store.remote ? <Button title="Запросити до заявки" icon="send" onPress={() => setInviting(true)} /> : null}
      </View>
      {self && person.role === 'professional' && complete && !isMaster ? <View><Notice lime>Вас ще немає в розділі «Майстри та бригади». Опублікуйте послугу або вкажіть у профілі фах і місто.</Notice><Button title="Доповнити профіль" variant="secondary" icon="edit" onPress={() => navigate({ name: 'editProfile' })} /></View> : null}
      {!store.remote ? <Notice>Локальний перегляд. Дані прикладів не є перевіреними профілями реальних майстрів.</Notice> : null}
      {status === 'error' && !complete ? <View style={{ gap: 10 }}><T accessibilityRole="alert" style={{ color: C.danger }}>{error}</T><Button title="Спробувати ще раз" variant="secondary" icon="refresh-cw" onPress={retry} /></View> : null}
      {reviews.length ? <><SectionTitle>{`Відгуки · ${person.reviews ?? reviews.length}`}</SectionTitle><ReviewList reviews={reviews} /></> : null}
      {!member ? status === 'loading' ? <View style={{ paddingVertical: 30 }}><ActivityIndicator color={C.accent} /></View> : null
        : <><SectionTitle>{`Активні оголошення · ${listings.length}`}</SectionTitle>
          {listings.length ? <View>{listings.map(l => <ListingCard key={l.id} listing={l} author={person} onPress={() => navigate({ name: 'listing', id: l.id })} />)}</View> : <Empty title="Оголошень ще немає" body="Тут з’являться опубліковані послуги та заявки." />}</>}
    </ScrollView>
    <InviteModal master={person} requestId={request} open={inviting} onClose={() => setInviting(false)} navigate={navigate} />
    <Moderation open={moderation} onClose={() => setModeration(false)} userId={id} listingId={null} onBlocked={back} />
  </Page>;
}
