import { Redirect } from 'expo-router';

import { useAuth } from '@/features/auth/providers/auth-provider';
import { appRoutes } from '@/shared/config/routes';

export default function IndexScreen() {
  const { isHydrated } = useAuth();

  if (!isHydrated) {
    return null;
  }

  return <Redirect href={appRoutes.home} />;
}
