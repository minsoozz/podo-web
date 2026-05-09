import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { authenticatedRequestWithRefresh, changePasswordApi, deleteAccountApi, updateProfileApi } from '@/features/auth/api/auth-api';
import { useAuth } from '@/features/auth/providers/auth-provider';
import { getDisplayErrorMessage } from '@/shared/api/client';
import { appRoutes } from '@/shared/config/routes';
import { theme } from '@/shared/config/theme';
import { navigateBackOrReplace } from '@/shared/lib/navigation';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { Screen } from '@/shared/ui/screen';
import { ScreenHeader } from '@/shared/ui/screen-header';

function getNicknameValidationMessage(nickname: string) {
  const normalizedNickname = nickname.trim();

  if (nickname.length === 0) {
    return '닉네임을 입력해 주세요.';
  }

  if (normalizedNickname.length === 0) {
    return '공백만으로는 닉네임을 저장할 수 없습니다.';
  }

  if (normalizedNickname.length < 2 || normalizedNickname.length > 20) {
    return '닉네임은 2~20자로 입력해 주세요.';
  }

  return null;
}

export default function AccountSettingsScreen() {
  const { clearSession, isHydrated, isLoggedIn, logout, session, setSession } = useAuth();
  const [nickname, setNickname] = useState(session?.user.nickname ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [accountDeleted, setAccountDeleted] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setNickname(session?.user.nickname ?? '');
  }, [session?.user.nickname]);

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    if (isDeletingAccount || accountDeleted) {
      return;
    }

    if (!isLoggedIn || !session) {
      router.replace(`${appRoutes.authLogin}?returnTo=${encodeURIComponent(appRoutes.accountSettings)}`);
    }
  }, [accountDeleted, isDeletingAccount, isHydrated, isLoggedIn, session]);

  const normalizedNickname = nickname.trim();
  const nicknameValidationMessage = getNicknameValidationMessage(nickname);
  const canSave = Boolean(session) && !nicknameValidationMessage && normalizedNickname !== session?.user.nickname;
  const canChangePassword =
    Boolean(session) &&
    currentPassword.length > 0 &&
    newPassword.length >= 8 &&
    newPassword.length <= 72 &&
    newPassword === newPasswordConfirm &&
    currentPassword !== newPassword;
  const canDeleteAccount = Boolean(session) && deletePassword.length > 0;

  const saveProfile = async () => {
    if (!session || !canSave || isSaving) {
      return;
    }

    setIsSaving(true);
    setNotice(null);
    setErrorMessage(null);

    try {
      let currentSession = session;
      const user = await authenticatedRequestWithRefresh(session, async (nextSession) => {
        currentSession = nextSession;
        await setSession(nextSession);
      }, (accessToken) =>
        updateProfileApi(accessToken, { nickname: normalizedNickname }),
      clearSession,
      );
      await setSession({ ...currentSession, user });
      setNotice('닉네임을 저장했습니다.');
    } catch (error) {
      setErrorMessage(getDisplayErrorMessage(error, '닉네임을 저장하지 못했습니다.', {
        forbidden: '계정 정보를 수정할 권한이 없습니다. 다시 로그인한 뒤 시도해 주세요.',
      }));
    } finally {
      setIsSaving(false);
    }
  };

  const changePassword = async () => {
    if (!session || !canChangePassword || isChangingPassword) {
      return;
    }

    setIsChangingPassword(true);
    setNotice(null);
    setErrorMessage(null);

    try {
      await authenticatedRequestWithRefresh(session, async (nextSession) => {
        await setSession(nextSession);
      }, (accessToken) =>
        changePasswordApi(accessToken, {
          currentPassword,
          newPassword,
        }),
      clearSession,
      );
      await clearSession();
      router.replace(appRoutes.authLogin);
    } catch (error) {
      setErrorMessage(getDisplayErrorMessage(error, '비밀번호를 변경하지 못했습니다.', {
        badRequest: '현재 비밀번호 또는 새 비밀번호 조건을 확인해 주세요.',
        forbidden: '계정 정보를 수정할 권한이 없습니다. 다시 로그인한 뒤 시도해 주세요.',
      }));
    } finally {
      setIsChangingPassword(false);
    }
  };

  const deleteAccount = async () => {
    if (!session || !canDeleteAccount || isDeletingAccount) {
      return;
    }

    setIsDeletingAccount(true);
    setNotice(null);
    setErrorMessage(null);

    try {
      await authenticatedRequestWithRefresh(session, async (nextSession) => {
        await setSession(nextSession);
      }, (accessToken) =>
        deleteAccountApi(accessToken, { currentPassword: deletePassword }),
      clearSession,
      );
      setAccountDeleted(true);
      await clearSession();
      router.replace(appRoutes.home);
    } catch (error) {
      setErrorMessage(getDisplayErrorMessage(error, '계정을 탈퇴 처리하지 못했습니다.', {
        badRequest: '현재 비밀번호를 확인해 주세요.',
        forbidden: '계정을 탈퇴 처리할 권한이 없습니다. 다시 로그인한 뒤 시도해 주세요.',
      }));
    } finally {
      setIsDeletingAccount(false);
    }
  };

  if (!isHydrated || !isLoggedIn) {
    return null;
  }

  return (
    <Screen active="more">
      <ScreenHeader onPressBack={() => navigateBackOrReplace(appRoutes.more)} title="계정 설정" />

      <Card style={styles.profileCard} tone="soft">
        <Text style={styles.sectionTitle}>현재 계정</Text>
        <View style={styles.profileRow}>
          <Text style={styles.profileLabel}>닉네임</Text>
          <TextInput
            accessibilityLabel="닉네임"
            autoCapitalize="none"
            onChangeText={(value) => {
              setNickname(value);
              setNotice(null);
              setErrorMessage(null);
            }}
            placeholder="닉네임"
            placeholderTextColor={theme.colors.textSoft}
            style={styles.input}
            value={nickname}
          />
          <Text style={nicknameValidationMessage ? styles.errorText : styles.helperText}>
            {nicknameValidationMessage ?? '2~20자 닉네임을 사용할 수 있습니다.'}
          </Text>
        </View>
        <View style={styles.profileRow}>
          <Text style={styles.profileLabel}>휴대폰 번호</Text>
          <Text style={styles.profileValue}>{session?.user.phoneNumber ?? '-'}</Text>
        </View>
        <View style={styles.profileRow}>
          <Text style={styles.profileLabel}>권한</Text>
          <Text style={styles.profileValue}>{session?.user.role === 'ADMIN' ? '관리자' : '일반 사용자'}</Text>
        </View>
        {notice ? <Text style={styles.noticeText}>{notice}</Text> : null}
        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
        <Button disabled={!canSave} loading={isSaving} onPress={() => void saveProfile()} text="닉네임 저장" />
      </Card>

      <Card style={styles.profileCard}>
        <Text style={styles.sectionTitle}>비밀번호 변경</Text>
        <Text style={styles.helperText}>변경 후에는 보안을 위해 다시 로그인해야 합니다.</Text>
        <View style={styles.profileRow}>
          <Text style={styles.profileLabel}>현재 비밀번호</Text>
          <TextInput
            accessibilityLabel="현재 비밀번호"
            autoCapitalize="none"
            onChangeText={(value) => {
              setCurrentPassword(value);
              setNotice(null);
              setErrorMessage(null);
            }}
            placeholder="현재 비밀번호"
            placeholderTextColor={theme.colors.textSoft}
            secureTextEntry
            style={styles.input}
            value={currentPassword}
          />
        </View>
        <View style={styles.profileRow}>
          <Text style={styles.profileLabel}>새 비밀번호</Text>
          <TextInput
            accessibilityLabel="새 비밀번호"
            autoCapitalize="none"
            onChangeText={(value) => {
              setNewPassword(value);
              setNotice(null);
              setErrorMessage(null);
            }}
            placeholder="8자 이상 새 비밀번호"
            placeholderTextColor={theme.colors.textSoft}
            secureTextEntry
            style={styles.input}
            value={newPassword}
          />
        </View>
        <View style={styles.profileRow}>
          <Text style={styles.profileLabel}>새 비밀번호 확인</Text>
          <TextInput
            accessibilityLabel="새 비밀번호 확인"
            autoCapitalize="none"
            onChangeText={(value) => {
              setNewPasswordConfirm(value);
              setNotice(null);
              setErrorMessage(null);
            }}
            placeholder="새 비밀번호 다시 입력"
            placeholderTextColor={theme.colors.textSoft}
            secureTextEntry
            style={styles.input}
            value={newPasswordConfirm}
          />
          <Text style={styles.helperText}>8~72자, 현재 비밀번호와 다른 값이어야 합니다.</Text>
        </View>
        <Button
          disabled={!canChangePassword}
          loading={isChangingPassword}
          onPress={() => void changePassword()}
          text="비밀번호 변경"
          variant="secondary"
        />
      </Card>

      <Card style={styles.actionCard}>
        <Text style={styles.sectionTitle}>계정 관련 이동</Text>
        <Button onPress={() => router.push(appRoutes.notifications)} text="알림 보기" variant="secondary" />
        <Button onPress={() => router.push(appRoutes.support)} text="이용 안내 보기" variant="secondary" />
        <Button
          onPress={async () => {
            await logout();
            router.replace(appRoutes.home);
          }}
          text="로그아웃"
        />
      </Card>

      <Card style={styles.dangerCard}>
        <Text style={styles.sectionTitle}>계정 탈퇴</Text>
        <Text style={styles.helperText}>작성한 교환글과 채팅 기록은 서비스 신뢰를 위해 보존되고, 휴대폰 번호와 닉네임은 익명 처리됩니다.</Text>
        <TextInput
          accessibilityLabel="탈퇴 확인 비밀번호"
          autoCapitalize="none"
          onChangeText={(value) => {
            setDeletePassword(value);
            setNotice(null);
            setErrorMessage(null);
          }}
          placeholder="현재 비밀번호"
          placeholderTextColor={theme.colors.textSoft}
          secureTextEntry
          style={styles.input}
          value={deletePassword}
        />
        <Button
          disabled={!canDeleteAccount}
          loading={isDeletingAccount}
          onPress={() => void deleteAccount()}
          text="계정 탈퇴"
          variant="tertiary"
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actionCard: {
    gap: 12,
  },
  dangerCard: {
    backgroundColor: theme.colors.surfaceLow,
    gap: 12,
  },
  profileCard: {
    gap: 12,
  },
  errorText: {
    color: theme.colors.errorContainer,
    fontSize: 13,
    lineHeight: 19,
  },
  helperText: {
    color: theme.colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  input: {
    backgroundColor: theme.colors.background,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '700',
    minHeight: 52,
    paddingHorizontal: 14,
  },
  noticeText: {
    color: theme.colors.primary,
    fontSize: 13,
    lineHeight: 19,
  },
  profileLabel: {
    color: theme.colors.textSoft,
    fontSize: 13,
    fontWeight: '700',
  },
  profileRow: {
    gap: 4,
  },
  profileValue: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
});
