import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import type { RegisterRequest } from '@/entities/auth/model/auth';
import { registerApi } from '@/features/auth/api/auth-api';
import { isValidPhoneNumber, normalizePhoneNumber } from '@/features/auth/lib/phone';
import { useAuth } from '@/features/auth/providers/auth-provider';
import { getDisplayErrorMessage } from '@/shared/api/client';
import { appRoutes, getAuthCancelRoute, normalizeAppRoute } from '@/shared/config/routes';
import { theme } from '@/shared/config/theme';
import { withBackTarget } from '@/shared/lib/navigation';
import { Button } from '@/shared/ui/button';

function asHref(path: string): Href {
  return path as Href;
}

export default function RegisterScreen() {
  const { setSession } = useAuth();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const [values, setValues] = useState<RegisterRequest>({
    nickname: '',
    password: '',
    phoneNumber: '',
  });
  const [agreed, setAgreed] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [secure, setSecure] = useState(true);
  const normalizedPhoneNumber = normalizePhoneNumber(values.phoneNumber);
  const normalizedNickname = values.nickname.trim();
  const normalizedReturnTo = normalizeAppRoute(returnTo);
  const successHref = normalizedReturnTo ? asHref(normalizedReturnTo) : appRoutes.home;
  const loginHref = normalizedReturnTo ? asHref(`${appRoutes.authLogin}?returnTo=${encodeURIComponent(normalizedReturnTo)}`) : appRoutes.authLogin;
  const closeHref = getAuthCancelRoute(normalizedReturnTo);
  const currentRoute = normalizedReturnTo ? `${appRoutes.authRegister}?returnTo=${encodeURIComponent(normalizedReturnTo)}` : appRoutes.authRegister;
  const termsHref = withBackTarget(appRoutes.terms, currentRoute);
  const privacyHref = withBackTarget(appRoutes.privacy, currentRoute);

  const submitRegister = async () => {
    if (isSubmitting) {
      return;
    }
    if (!agreed) {
      setErrorMessage('이용약관과 개인정보 처리방침에 동의해 주세요.');
      return;
    }
    if (!isValidPhoneNumber(normalizedPhoneNumber)) {
      setErrorMessage('휴대폰 번호 형식이 올바르지 않습니다. (10~15자리 숫자)');
      return;
    }
    if (normalizedNickname.length < 2 || normalizedNickname.length > 20) {
      setErrorMessage('닉네임은 2~20자로 입력해 주세요.');
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      const session = await registerApi({
        ...values,
        nickname: normalizedNickname,
        phoneNumber: normalizedPhoneNumber,
      });
      await setSession(session);
      router.replace(successHref);
    } catch (error) {
      setErrorMessage(getDisplayErrorMessage(error, '회원가입에 실패했습니다. 입력값을 확인해 주세요.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.safeArea}>
        <View style={styles.canvas}>
          <View style={styles.page}>
            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View style={styles.header}>
              <Pressable
                accessibilityLabel="닫기"
                accessibilityRole="button"
                onPress={() => router.replace(closeHref)}
                style={styles.closeButton}
                testID="auth-close-button"
              >
                <Ionicons color={theme.colors.text} name="close" size={22} />
              </Pressable>
              <Text style={styles.headerTitle}>회원가입</Text>
              <View style={styles.headerSpace} />
            </View>

            <Text style={styles.title}>계정 만들기</Text>
            <Text style={styles.subtitle}>교환글과 채팅을 이어볼 계정을 만듭니다.</Text>

            <View style={styles.form}>
              <Text style={styles.label}>닉네임</Text>
              <TextInput
                accessibilityLabel="닉네임"
                autoCapitalize="none"
                maxLength={20}
                onChangeText={(nickname) => {
                  setValues((prev) => ({ ...prev, nickname }));
                  setErrorMessage(null);
                }}
                placeholder="닉네임"
                placeholderTextColor={theme.colors.textSoft}
                style={styles.input}
                value={values.nickname}
              />
              <Text style={styles.helperText}>2~20자 닉네임을 사용할 수 있습니다.</Text>

              <Text style={styles.label}>비밀번호</Text>
              <View style={styles.passwordWrap}>
                <TextInput
                  onChangeText={(password) => setValues((prev) => ({ ...prev, password }))}
                  placeholder="비밀번호"
                  placeholderTextColor={theme.colors.textSoft}
                  secureTextEntry={secure}
                  style={styles.passwordInput}
                  value={values.password}
                />
                <Pressable onPress={() => setSecure((prev) => !prev)} style={styles.eyeButton}>
                  <Ionicons color={theme.colors.textSoft} name={secure ? 'eye-outline' : 'eye-off-outline'} size={20} />
                </Pressable>
              </View>

              <Text style={styles.label}>휴대폰 번호</Text>
              <TextInput
                keyboardType="phone-pad"
                onChangeText={(phoneNumber) => setValues((prev) => ({ ...prev, phoneNumber }))}
                placeholder="010-0000-0000"
                placeholderTextColor={theme.colors.textSoft}
                style={styles.input}
                value={values.phoneNumber}
              />
            </View>

            <Pressable
              accessibilityLabel="약관 동의"
              accessibilityRole="checkbox"
              accessibilityState={{ checked: agreed }}
              onPress={() => setAgreed((prev) => !prev)}
              style={styles.agreeRow}
            >
              <View style={[styles.checkCircle, agreed && styles.checkCircleActive]} />
              <Text style={styles.agreeText}>
                <Text onPress={() => router.push(termsHref)} style={styles.agreeStrong}>이용약관</Text>과{' '}
                <Text onPress={() => router.push(privacyHref)} style={styles.agreeStrong}>개인정보 처리방침</Text>에 동의합니다.
              </Text>
            </Pressable>

            <Button
              loading={isSubmitting}
              onPress={() => void submitRegister()}
              style={styles.submitAction}
              text="가입하기"
            />

            {errorMessage ? <Text style={styles.errorMessage}>{errorMessage}</Text> : null}

            <View style={styles.footerRow}>
              <Text style={styles.footerText}>이미 계정이 있으신가요?</Text>
              <Pressable onPress={() => router.replace(loginHref)}>
                <Text style={styles.loginText}>로그인</Text>
              </Pressable>
            </View>
            </ScrollView>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const isWeb = Platform.OS === 'web';

const styles = StyleSheet.create({
  agreeRow: {
    alignItems: 'center',
    flexDirection: 'row',
    marginTop: 16,
  },
  agreeStrong: {
    color: theme.colors.primaryDim,
    fontWeight: '700',
  },
  agreeText: {
    color: theme.colors.textMuted,
    fontSize: 12,
    marginLeft: 8,
  },
  checkCircle: {
    borderColor: theme.colors.outlineVariant,
    borderRadius: 8,
    borderWidth: 1.5,
    height: 16,
    width: 16,
  },
  checkCircleActive: {
    backgroundColor: theme.colors.primaryDim,
    borderColor: theme.colors.primaryDim,
  },
  closeButton: {
    padding: 2,
  },
  canvas: {
    backgroundColor: theme.colors.appCanvas,
    flex: 1,
    paddingBottom: isWeb ? 12 : 0,
    paddingHorizontal: isWeb ? 12 : 0,
    paddingTop: isWeb ? 12 : 0,
  },
  eyeButton: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 40,
  },
  footerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 16,
  },
  errorMessage: {
    color: theme.colors.errorContainer,
    fontSize: 13,
    marginTop: 10,
    textAlign: 'center',
  },
  footerText: {
    color: theme.colors.textMuted,
    fontSize: 13,
  },
  form: {
    gap: 8,
    marginTop: 16,
  },
  content: {
    flexGrow: 1,
    paddingBottom: 24,
    paddingTop: 8,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  headerSpace: {
    width: 22,
  },
  headerTitle: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  helperText: {
    color: theme.colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  input: {
    backgroundColor: theme.colors.secondaryContainer,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    color: theme.colors.text,
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  label: {
    color: theme.colors.text,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 6,
  },
  loginText: {
    color: theme.colors.primaryDim,
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 4,
  },
  page: {
    alignSelf: 'center',
    backgroundColor: theme.colors.background,
    borderColor: theme.colors.shellBorder,
    borderRadius: isWeb ? 2 : 0,
    borderWidth: isWeb ? 1 : 0,
    flex: 1,
    maxWidth: 440,
    overflow: 'hidden',
    paddingHorizontal: 16,
    width: '100%',
  },
  passwordInput: {
    color: theme.colors.text,
    flex: 1,
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  passwordWrap: {
    alignItems: 'center',
    backgroundColor: theme.colors.secondaryContainer,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    flexDirection: 'row',
  },
  safeArea: {
    backgroundColor: theme.colors.appCanvas,
    flex: 1,
  },
  submitAction: {
    marginTop: 18,
  },
  subtitle: {
    color: theme.colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  title: {
    color: theme.colors.text,
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 25,
    marginTop: 18,
  },
});
