import type { Href } from 'expo-router';

export const appRoutes = {
  authLogin: '/auth/login',
  authRegister: '/auth/register',
  adminConcertEventDetail: '/admin/concert-events/[id]',
  adminConcertEventNew: '/admin/concert-events/new',
  adminConcertEvents: '/admin/concert-events',
  adminSupportTickets: '/admin/support-tickets',
  accountSettings: '/account-settings',
  calendar: '/calendar',
  chatRoomDetail: '/chat-rooms/[id]',
  chatRooms: '/chat-rooms',
  concertEventDetail: '/concert-events/[id]',
  exchangeDetail: '/exchange-requests/[id]',
  exchangeWishlist: '/exchange-wishlist',
  exchangeNew: '/exchange-requests/new',
  explore: '/explore',
  home: '/home',
  more: '/more',
  myExchanges: '/my-exchanges',
  notifications: '/notifications',
  operationsPolicy: '/operations-policy',
  privacy: '/privacy',
  support: '/support',
  terms: '/terms',
  root: '/',
} as const satisfies Record<string, Href>;

export type BottomNavKey = 'home' | 'explore' | 'register' | 'calendar' | 'more';

function decodeRoute(path: string): string | undefined {
  try {
    return decodeURIComponent(path);
  } catch {
    return undefined;
  }
}

export function withReturnTo(path: Href, returnTo?: string): Href {
  const normalizedReturnTo = normalizeAppRoute(returnTo);

  if (!normalizedReturnTo) {
    return path;
  }

  return `${path}?returnTo=${encodeURIComponent(normalizedReturnTo)}` as Href;
}

export function getAuthCancelRoute(returnTo?: string): Href {
  const normalizedReturnTo = normalizeAppRoute(returnTo);

  if (!normalizedReturnTo) {
    return appRoutes.home;
  }

  const pathname = normalizedReturnTo.split(/[?#]/, 1)[0];

  if (
    pathname === appRoutes.accountSettings ||
    pathname === appRoutes.chatRooms ||
    pathname === appRoutes.exchangeWishlist ||
    pathname === appRoutes.myExchanges ||
    pathname === appRoutes.notifications ||
    pathname.startsWith('/chat-rooms/')
  ) {
    return appRoutes.more;
  }

  if (pathname === appRoutes.exchangeNew) {
    return appRoutes.explore;
  }

  if (pathname.startsWith('/admin/')) {
    return appRoutes.home;
  }

  return normalizedReturnTo as Href;
}

export function normalizeAppRoute(path?: string | null): string | undefined {
  if (!path) {
    return undefined;
  }

  const decodedPath = decodeRoute(path.trim());

  if (!decodedPath || !decodedPath.startsWith('/') || decodedPath.startsWith('//')) {
    return undefined;
  }

  const normalizedPath = decodedPath.startsWith('/(tabs)/') ? decodedPath.replace(/^\/\(tabs\)/, '') : decodedPath;
  const pathname = normalizedPath.split(/[?#]/, 1)[0];

  if (pathname === appRoutes.authLogin || pathname === appRoutes.authRegister) {
    return undefined;
  }

  return normalizedPath;
}
