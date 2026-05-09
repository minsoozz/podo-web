import Constants from 'expo-constants';
import { Platform } from 'react-native';

import type { AuthSession } from '@/entities/auth/model/auth';

interface RequestOptions extends RequestInit {
  accessToken?: AuthSession['accessToken'];
}

interface ExpoExtra {
  apiBaseUrl?: string;
  apiBaseUrlAndroid?: string;
  apiBaseUrlIos?: string;
  apiBaseUrlWeb?: string;
}

const extra = (Constants.expoConfig?.extra as ExpoExtra | undefined) ?? {};

function resolveApiBaseUrl() {
  if (Platform.OS === 'android') {
    return extra.apiBaseUrlAndroid ?? extra.apiBaseUrl ?? 'http://10.0.2.2:8080/api';
  }
  if (Platform.OS === 'ios') {
    return extra.apiBaseUrlIos ?? extra.apiBaseUrl ?? 'http://localhost:8080/api';
  }
  return extra.apiBaseUrlWeb ?? extra.apiBaseUrl ?? 'http://localhost:8080/api';
}

export const apiBaseUrl = resolveApiBaseUrl();

function resolveWebSocketBaseUrl() {
  const url = new URL(apiBaseUrl);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.pathname = '/ws';
  url.search = '';
  return url.toString();
}

export const webSocketBaseUrl = resolveWebSocketBaseUrl();

export class UnauthorizedApiError extends Error {
  constructor() {
    super('API request failed: 401');
  }
}

export class ApiRequestError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

interface ErrorMessageOptions {
  badRequest?: string;
  forbidden?: string;
  notFound?: string;
  unauthorized?: string;
}

export function getDisplayErrorMessage(
  error: unknown,
  fallback: string,
  options: ErrorMessageOptions = {},
) {
  if (error instanceof UnauthorizedApiError) {
    return options.unauthorized ?? '로그인이 만료되었습니다. 다시 로그인해 주세요.';
  }

  if (error instanceof ApiRequestError) {
    if (error.status === 400) {
      return options.badRequest ?? fallback;
    }

    if (error.status === 403) {
      return options.forbidden ?? '이 작업을 진행할 권한이 없습니다.';
    }

    if (error.status === 404) {
      return options.notFound ?? '요청한 정보를 찾을 수 없습니다.';
    }

    if (error.status >= 500) {
      return '서버와 통신 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.';
    }
  }

  return fallback;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers(options.headers);

  headers.set('Accept', 'application/json');

  if (options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  if (options.accessToken) {
    headers.set('Authorization', `Bearer ${options.accessToken}`);
  }

  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('Content-Type') ?? '';
  const isJson = contentType.includes('application/json');
  const responseBody = isJson ? await response.json().catch(() => null) : null;

  if (response.status === 401) {
    throw new UnauthorizedApiError();
  }

  if (!response.ok) {
    const message = (responseBody as { message?: string } | null)?.message
      ?? `API request failed: ${response.status}`;
    throw new ApiRequestError(response.status, message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (responseBody ?? (await response.json())) as T;
}
