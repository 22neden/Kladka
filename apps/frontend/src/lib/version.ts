import Constants from 'expo-constants';
/** The only place with the version number is app.json. */
export const APP_VERSION = Constants.expoConfig?.version ?? '';
