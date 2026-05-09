const defaultApiBaseUrl = 'http://localhost:8080/api';

const apiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL ?? defaultApiBaseUrl;

module.exports = {
  expo: {
    name: 'PODO',
    slug: 'podo-app',
    version: '0.1.0',
    orientation: 'portrait',
    scheme: 'seatexchange',
    userInterfaceStyle: 'light',
    plugins: [
      'expo-router',
      'expo-secure-store',
    ],
    experiments: {
      typedRoutes: true,
    },
    web: {
      output: 'single',
      bundler: 'metro',
    },
    extra: {
      apiBaseUrl,
      apiBaseUrlAndroid: process.env.EXPO_PUBLIC_API_BASE_URL_ANDROID ?? process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://10.0.2.2:8080/api',
      apiBaseUrlIos: process.env.EXPO_PUBLIC_API_BASE_URL_IOS ?? process.env.EXPO_PUBLIC_API_BASE_URL ?? defaultApiBaseUrl,
      apiBaseUrlWeb: process.env.EXPO_PUBLIC_API_BASE_URL_WEB ?? process.env.EXPO_PUBLIC_API_BASE_URL ?? defaultApiBaseUrl,
    },
  },
};
