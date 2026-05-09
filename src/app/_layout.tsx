import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AuthProvider } from '@/features/auth/providers/auth-provider';
import { theme } from '@/shared/config/theme';

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          headerStyle: {
            backgroundColor: theme.colors.background,
          },
          headerTintColor: theme.colors.text,
          contentStyle: {
            backgroundColor: theme.colors.background,
          },
          headerShadowVisible: false,
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="home" />
        <Stack.Screen name="explore" />
        <Stack.Screen name="calendar" />
        <Stack.Screen name="more" />
        <Stack.Screen name="auth/login" />
        <Stack.Screen name="auth/register" />
        <Stack.Screen name="account-settings" />
        <Stack.Screen name="concert-events/[id]" />
        <Stack.Screen name="chat-rooms/index" />
        <Stack.Screen name="chat-rooms/[id]" />
        <Stack.Screen name="exchange-requests/new" />
        <Stack.Screen name="exchange-requests/[id]" />
        <Stack.Screen name="exchange-wishlist" />
        <Stack.Screen name="my-exchanges" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="operations-policy" />
        <Stack.Screen name="privacy" />
        <Stack.Screen name="support" />
        <Stack.Screen name="terms" />
        <Stack.Screen name="admin" />
      </Stack>
    </AuthProvider>
  );
}
