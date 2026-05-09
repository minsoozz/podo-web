import type {
  AuthSession,
  AuthUser,
  ChangePasswordRequest,
  DeleteAccountRequest,
  LoginRequest,
  RegisterRequest,
  UpdateProfileRequest,
} from '@/entities/auth/model/auth';
import { apiRequest, UnauthorizedApiError } from '@/shared/api/client';

interface RefreshTokenRequest {
  refreshToken: string;
}

export function loginApi(request: LoginRequest): Promise<AuthSession> {
  return apiRequest<AuthSession>('/auth/login', {
    body: JSON.stringify(request),
    method: 'POST',
  });
}

export function registerApi(request: RegisterRequest): Promise<AuthSession> {
  return apiRequest<AuthSession>('/auth/register', {
    body: JSON.stringify(request),
    method: 'POST',
  });
}

export function refreshApi(refreshToken: string): Promise<AuthSession> {
  return apiRequest<AuthSession>('/auth/refresh', {
    body: JSON.stringify({ refreshToken } satisfies RefreshTokenRequest),
    method: 'POST',
  });
}

export function logoutApi(accessToken: string, refreshToken: string): Promise<void> {
  return apiRequest<void>('/auth/logout', {
    accessToken,
    body: JSON.stringify({ refreshToken } satisfies RefreshTokenRequest),
    method: 'POST',
  });
}

export function updateProfileApi(accessToken: string, request: UpdateProfileRequest): Promise<AuthUser> {
  return apiRequest<AuthUser>('/auth/me', {
    accessToken,
    body: JSON.stringify(request),
    method: 'PATCH',
  });
}

export function changePasswordApi(accessToken: string, request: ChangePasswordRequest): Promise<void> {
  return apiRequest<void>('/auth/me/password', {
    accessToken,
    body: JSON.stringify(request),
    method: 'PATCH',
  });
}

export function deleteAccountApi(accessToken: string, request: DeleteAccountRequest): Promise<void> {
  return apiRequest<void>('/auth/me', {
    accessToken,
    body: JSON.stringify(request),
    method: 'DELETE',
  });
}

const refreshRequests = new Map<string, Promise<AuthSession>>();

function refreshSessionOnce(refreshToken: string) {
  const existingRequest = refreshRequests.get(refreshToken);

  if (existingRequest) {
    return existingRequest;
  }

  const refreshRequest = refreshApi(refreshToken).finally(() => {
    refreshRequests.delete(refreshToken);
  });
  refreshRequests.set(refreshToken, refreshRequest);
  return refreshRequest;
}

export async function authenticatedRequestWithRefresh<T>(
  session: AuthSession,
  setSession: (nextSession: AuthSession) => Promise<void>,
  request: (accessToken: string) => Promise<T>,
  onRefreshFailed?: () => Promise<void>,
): Promise<T> {
  try {
    return await request(session.accessToken);
  } catch (error) {
    if (!(error instanceof UnauthorizedApiError)) {
      throw error;
    }

    let refreshedSession: AuthSession;
    try {
      refreshedSession = await refreshSessionOnce(session.refreshToken);
    } catch (refreshError) {
      await onRefreshFailed?.();
      throw refreshError;
    }
    await setSession(refreshedSession);
    return request(refreshedSession.accessToken);
  }
}
