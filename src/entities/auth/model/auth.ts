export type UserRole = 'ADMIN' | 'MEMBER';

export interface AuthUser {
  id: number;
  phoneNumber: string;
  nickname: string;
  role: UserRole;
  createdAt: string;
  deletedAt?: string | null;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  user: AuthUser;
}

export interface LoginRequest {
  phoneNumber: string;
  password: string;
}

export interface RegisterRequest {
  phoneNumber: string;
  password: string;
  nickname: string;
}

export interface UpdateProfileRequest {
  nickname: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface DeleteAccountRequest {
  currentPassword: string;
}
