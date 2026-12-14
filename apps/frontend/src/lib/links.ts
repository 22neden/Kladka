import { Platform } from 'react-native';
import { API_URL } from './api';

/*
 * Умови й політику приватності віддає сам сервер (/terms і /privacy), тому окремі адреси в збірці
 * потрібні лише тоді, коли документи опубліковано деінде.
 */
const server = API_URL || (Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : '');
const fromServer = (path: string) => server && server + path;
export const termsUrl = process.env.EXPO_PUBLIC_TERMS_URL || fromServer('/terms');
export const privacyUrl = process.env.EXPO_PUBLIC_PRIVACY_URL || fromServer('/privacy');
export const supportEmail = process.env.EXPO_PUBLIC_SUPPORT_EMAIL || '';
/** The same server that keeps the account shows its terms; in production it opens registration only with published ones. */
export const termsOnServer = Boolean(server) && termsUrl === fromServer('/terms');
