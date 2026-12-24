import { router, type Href } from 'expo-router';
import { useSyncExternalStore } from 'react';
import type { Route } from '../domain/types';

/** A search opened from another screen. `n` tells apart two equal requests made one after another. */
export type WantedSearch = Omit<Extract<Route, { name: 'search' }>, 'name'> & { n: number };
let wanted: WantedSearch | null = null;
const watchers = new Set<() => void>();
const watch = (notify: () => void) => { watchers.add(notify); return () => { watchers.delete(notify); }; };
const wantedNow = () => wanted;
export const useWantedSearch = () => useSyncExternalStore(watch, wantedNow, wantedNow);

export type Tab = 'index' | 'search' | 'requests' | 'favorites' | 'chats' | 'profile';
/** Спершу закриваємо відкриті поверх вкладок сторінки: інакше під вкладкою лишилася б друга копія вкладок. */
export function openTab(tab: Tab) {
  if (router.canDismiss()) router.dismissTo('/(tabs)');
  router.navigate((tab === 'index' ? '/(tabs)' : `/(tabs)/${tab}`) as Href);
}
export function navigate(route: Route) {
  switch (route.name) {
    case 'listing': router.push({ pathname: '/listing/[id]', params: { id: route.id } }); break;
    case 'chat': router.push({ pathname: '/chat/[id]', params: { id: route.id } }); break;
    case 'edit': router.push({ pathname: '/edit', params: { ...(route.id ? { id: route.id } : {}), ...(route.kind ? { kind: route.kind } : {}) } }); break;
    case 'mine': router.push({ pathname: '/saved', params: { kind: 'mine' } }); break;
    case 'favorites': router.push('/(tabs)/favorites'); break;
    case 'editProfile': router.push('/profile-edit'); break;
    case 'settings': router.push('/settings'); break;
    case 'publicProfile': router.push({ pathname: '/member/[id]', params: { id: route.id, ...(route.request ? { request: route.request } : {}) } }); break;
    case 'about': router.push('/about'); break;
    case 'requests': router.push('/(tabs)/requests'); break;
    case 'search':
      wanted = { kind: route.kind, category: route.category, city: route.city, query: route.query, provider: route.provider, browse: route.browse, n: (wanted?.n ?? 0) + 1 };
      watchers.forEach(notify => notify());
      openTab('search');
      break;
    default: router.replace('/(tabs)');
  }
}
export function back() { if (router.canGoBack()) router.back(); else router.replace('/(tabs)'); }
