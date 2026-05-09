import { Stack, router, usePathname } from 'expo-router';
import { useEffect } from 'react';

import { useAuth } from '@/features/auth/providers/auth-provider';
import { appRoutes } from '@/shared/config/routes';
import { theme } from '@/shared/config/theme';

export default function AdminLayout() {
  const { isHydrated, isLoggedIn, session } = useAuth();
  const pathname = usePathname();

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    if (!isLoggedIn) {
      router.replace(`${appRoutes.authLogin}?returnTo=${encodeURIComponent(pathname || appRoutes.adminConcertEvents)}`);
      return;
    }

    if (session?.user.role !== 'ADMIN') {
      router.replace(appRoutes.more);
    }
  }, [isHydrated, isLoggedIn, pathname, session?.user.role]);

  if (!isHydrated || !isLoggedIn || session?.user.role !== 'ADMIN') {
    return null;
  }

  return (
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
      <Stack.Screen name="concert-events/index" />
      <Stack.Screen name="concert-events/new" />
      <Stack.Screen name="concert-events/[id]" />
      <Stack.Screen name="support-tickets" />
    </Stack>
  );
}
