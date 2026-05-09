import Ionicons from '@expo/vector-icons/Ionicons';
import { Link, router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { LoginRequest } from '@/entities/auth/model/auth';
import { loginApi } from '@/features/auth/api/auth-api';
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

export default function LoginScreen() {
  const { setSession } = useAuth();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const [values, setValues] = useState<LoginRequest>({
    phoneNumber: '',
    password: '',
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [secure, setSecure] = useState(true);
  const normalizedPhoneNumber = normalizePhoneNumber(values.phoneNumber);
  const normalizedReturnTo = normalizeAppRoute(returnTo);
  const successHref = normalizedReturnTo ? asHref(normalizedReturnTo) : appRoutes.home;
  const closeHref = getAuthCancelRoute(normalizedReturnTo);
  const registerHref = normalizedReturnTo ? asHref(`${appRoutes.authRegister}?returnTo=${encodeURIComponent(normalizedReturnTo)}`) : appRoutes.authRegister;
  const currentRoute = normalizedReturnTo ? `${appRoutes.authLogin}?returnTo=${encodeURIComponent(normalizedReturnTo)}` : appRoutes.authLogin;
  const supportHref = withBackTarget(appRoutes.support, currentRoute);

  const submitLogin = async () => {
    if (isSubmitting) {
      return;
    }

    if (!isValidPhoneNumber(normalizedPhoneNumber)) {
      setErrorMessage('휴대폰 번호 형식이 올바르지 않습니다. (10~15자리 숫자)');
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      const session = await loginApi({
        ...values,
        phoneNumber: normalizedPhoneNumber,
      });
      await setSession(session);
      router.replace(successHref);
    } catch (error) {
      setErrorMessage(getDisplayErrorMessage(error, '로그인에 실패했습니다. 전화번호와 비밀번호를 확인해 주세요.', {
        forbidden: '로그인할 수 없습니다. 입력한 계정 정보를 다시 확인해 주세요.',
      }));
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
            <Pressable
              accessibilityLabel="닫기"
              accessibilityRole="button"
              onPress={() => router.replace(closeHref)}
              style={styles.closeButton}
              testID="auth-close-button"
            >
              <Ionicons color={theme.colors.text} name="close" size={22} />
            </Pressable>

            <View style={styles.brandIcon}>
              <Ionicons color={theme.colors.primaryDim} name="ticket-outline" size={20} />
            </View>

            <Text style={styles.title}>로그인</Text>
            <Text style={styles.subtitle}>저장한 교환글과 채팅을 이어보세요.</Text>

            <View style={styles.form}>
              <Text style={styles.label}>휴대폰 번호</Text>
              <TextInput
                autoCapitalize="none"
                keyboardType="phone-pad"
                onChangeText={(phoneNumber) => setValues((prev) => ({ ...prev, phoneNumber }))}
                placeholder="휴대폰 번호"
                placeholderTextColor={theme.colors.textSoft}
                style={styles.input}
                value={values.phoneNumber}
              />

              <Text style={styles.label}>비밀번호</Text>
              <View style={styles.passwordWrap}>
                <TextInput
                  autoCapitalize="none"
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
            </View>

            <Button loading={isSubmitting} onPress={() => void submitLogin()} style={styles.submitAction} text="로그인" />

            {errorMessage ? <Text style={styles.errorMessage}>{errorMessage}</Text> : null}

            <View style={styles.linksRow}>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push(supportHref)}
              >
                <Text style={styles.findPassword}>도움말</Text>
              </Pressable>
              <Text style={styles.helperText}>처음 오셨나요?</Text>
              <Link href={registerHref}>
                <Text style={styles.signUp}>회원가입</Text>
              </Link>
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
  brandIcon: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: theme.colors.primaryContainer,
    borderRadius: theme.radius.lg,
    height: 44,
    justifyContent: 'center',
    marginTop: 8,
    width: 44,
  },
  closeButton: {
    alignSelf: 'flex-start',
    padding: 2,
  },
  canvas: {
    backgroundColor: theme.colors.appCanvas,
    flex: 1,
    paddingBottom: isWeb ? 12 : 0,
    paddingHorizontal: isWeb ? 12 : 0,
    paddingTop: isWeb ? 12 : 0,
  },
  content: {
    flexGrow: 1,
    gap: 8,
    paddingBottom: 24,
    paddingTop: 8,
  },
  eyeButton: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 40,
  },
  findPassword: {
    color: theme.colors.primaryDim,
    fontSize: 13,
    fontWeight: '700',
  },
  form: {
    gap: 8,
    marginTop: 16,
  },
  helperText: {
    color: theme.colors.textSoft,
    fontSize: 13,
    marginHorizontal: 12,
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
  linksRow: {
    alignItems: 'center',
    flexDirection: 'row',
    marginTop: 16,
  },
  errorMessage: {
    color: theme.colors.errorContainer,
    fontSize: 13,
    marginTop: 10,
    textAlign: 'center',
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
  signUp: {
    color: theme.colors.primaryDim,
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 4,
  },
  subtitle: {
    color: theme.colors.textMuted,
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
    textAlign: 'center',
  },
  submitAction: {
    marginTop: 12,
  },
  title: {
    color: theme.colors.text,
    fontSize: 20,
    fontWeight: '700',
    marginTop: 10,
    lineHeight: 25,
    textAlign: 'center',
  },
});
