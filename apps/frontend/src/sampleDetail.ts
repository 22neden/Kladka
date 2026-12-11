// Sample fixture for DetailScreen: covers offers, orders, work items, urgency and moderation states
// that the base samples in data.ts don't exercise. IDs keep the '10000000-' prefix so the screen
// shows the "sample listing" notice.
import type { Listing, LocalData, Offer, Order } from './domain/types';
import { LOCAL_ID, initialLocalData, sampleProfiles } from './data';

const day = (d: number) => new Date(Date.now() - d * 86400000).toISOString();
const [prostir, liniya] = sampleProfiles;

export const sampleDetailListings: Listing[] = [
  // Own request with two pending offers -> owner sees "Пропозиції майстрів" with accept/reject.
  { id: '10000000-0000-4000-8000-000000000101', owner_id: LOCAL_ID, kind: 'request', title: 'Замінити проводку в квартирі 48 м²', category: 'electric', city: 'Рівне', price: 25000, unit: 'об’єкт', description: 'Потрібно повністю замінити проводку, встановити новий щиток і 30 розеток.\n\nПриклад заявки, не справжнє замовлення.', team_name: '', images: ['sample:room'], status: 'active', moderation_status: 'approved', created_at: day(1), work_items: ['Демонтаж старої проводки', 'Новий щиток', 'Розетки та вимикачі'], urgency: 'week' },
  // Own request with an accepted offer and an order in progress -> "Замовлення" block.
  { id: '10000000-0000-4000-8000-000000000102', owner_id: LOCAL_ID, kind: 'request', title: 'Покласти ламінат у двох кімнатах', category: 'flooring', city: 'Рівне', price: 9000, unit: 'об’єкт', description: 'Близько 35 м². Ламінат і підкладка вже куплені.\n\nПриклад заявки, не справжнє замовлення.', team_name: '', images: [], status: 'active', moderation_status: 'approved', created_at: day(4), work_items: ['Вирівнювання основи', 'Укладання ламінату', 'Плінтуси'], urgency: 'urgent' },
  // Own service still waiting for moderation -> "Оголошення на перевірці" notice.
  { id: '10000000-0000-4000-8000-000000000103', owner_id: LOCAL_ID, kind: 'service', title: 'Шпаклювання та фарбування стін', category: 'painting', city: 'Рівне', price: 180, unit: 'м²', description: 'Підготовка стін, шпаклювання під фарбування, фарбування у два шари.\n\nПриклад оголошення. Ціни вигадані.', team_name: 'Мій профіль', images: ['sample:living'], status: 'active', moderation_status: 'pending', created_at: day(0) },
  // Someone else's request -> current user sees the "Запропонувати виконання" form.
  { id: '10000000-0000-4000-8000-000000000104', owner_id: sampleProfiles[2].id, kind: 'request', title: 'Встановити душову кабіну', category: 'plumbing', city: 'Рівне', price: null, unit: 'об’єкт', description: 'Кабіна вже є, потрібно підключити до водопроводу та каналізації.\n\nПриклад заявки, не справжнє замовлення.', team_name: '', images: ['sample:bath'], status: 'active', moderation_status: 'approved', created_at: day(2), urgency: 'month' },
];

export const sampleDetailOffers: Offer[] = [
  { id: '20000000-0000-4000-8000-000000000001', request_id: '10000000-0000-4000-8000-000000000101', provider_id: prostir.id, message: 'Маємо досвід у таких об’єктах, зробимо за 5 робочих днів.', price: 23000, unit: 'об’єкт', status: 'pending', created_at: day(1), updated_at: day(1) },
  { id: '20000000-0000-4000-8000-000000000002', request_id: '10000000-0000-4000-8000-000000000101', provider_id: liniya.id, message: 'Можемо почати з понеділка.', price: 26500, unit: 'об’єкт', status: 'pending', created_at: day(0), updated_at: day(0) },
  { id: '20000000-0000-4000-8000-000000000003', request_id: '10000000-0000-4000-8000-000000000102', provider_id: prostir.id, message: 'Укладемо за два дні разом із плінтусами.', price: 8500, unit: 'об’єкт', status: 'accepted', created_at: day(3), updated_at: day(2) },
];

export const sampleDetailOrders: Order[] = [
  { id: '30000000-0000-4000-8000-000000000001', request_id: '10000000-0000-4000-8000-000000000102', offer_id: '20000000-0000-4000-8000-000000000003', customer_id: LOCAL_ID, provider_id: prostir.id, agreed_price: 8500, unit: 'об’єкт', status: 'in_progress', created_at: day(2), updated_at: day(1) },
];

/** Local data with the base samples plus every DetailScreen state above. */
export function sampleDetailData(): LocalData {
  const base = initialLocalData();
  return {
    ...base,
    listings: [...sampleDetailListings, ...base.listings],
    offers: sampleDetailOffers,
    orders: sampleDetailOrders,
  };
}
