import { router, type Href } from 'expo-router';

export function navigateBackOrReplace(fallback: Href) {
  if (router.canGoBack()) {
    router.back();
    return;
  }

  router.replace(fallback);
}

function decodeRoute(path: string): string | undefined {
  try {
    return decodeURIComponent(path);
  } catch {
    return undefined;
  }
}

export function normalizeBackTarget(path?: string | null): Href | undefined {
  if (!path) {
    return undefined;
  }

  const decodedPath = decodeRoute(path.trim());

  if (!decodedPath || !decodedPath.startsWith('/') || decodedPath.startsWith('//')) {
    return undefined;
  }

  return (decodedPath.startsWith('/(tabs)/') ? decodedPath.replace(/^\/\(tabs\)/, '') : decodedPath) as Href;
}

export function withBackTarget(path: Href, from?: string | null): Href {
  const normalizedFrom = normalizeBackTarget(from);

  if (!normalizedFrom) {
    return path;
  }

  const separator = String(path).includes('?') ? '&' : '?';
  return `${path}${separator}from=${encodeURIComponent(normalizedFrom)}` as Href;
}
