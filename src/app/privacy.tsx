import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { appRoutes } from '@/shared/config/routes';
import { theme } from '@/shared/config/theme';
import { navigateBackOrReplace, normalizeBackTarget } from '@/shared/lib/navigation';
import { Screen } from '@/shared/ui/screen';
import { ScreenHeader } from '@/shared/ui/screen-header';

const sections = [
  {
    title: '수집하는 정보',
    text: '회원가입과 로그인에는 휴대폰 번호, 닉네임, 비밀번호가 사용됩니다. 교환글, 위시리스트, 채팅, 알림, 고객지원 문의는 서비스 이용 기록으로 저장됩니다.',
  },
  {
    title: '이용 목적',
    text: '수집 정보는 계정 식별, 교환글 관리, 채팅방 권한 확인, 알림 제공, 문의 처리, 부정 이용 방지, 서비스 품질 개선에 사용됩니다.',
  },
  {
    title: '보관과 탈퇴',
    text: '회원 탈퇴 시 계정 식별 정보는 비식별 처리됩니다. 교환 기록과 운영 기록은 분쟁 대응과 서비스 안정성을 위해 필요한 기간 동안 보관될 수 있습니다.',
  },
  {
    title: '공유 제한',
    text: '포도는 법령상 의무 또는 사용자의 명시적 요청이 있는 경우를 제외하고 개인정보를 외부에 판매하거나 임의 제공하지 않습니다.',
  },
  {
    title: '사용자 권리',
    text: '사용자는 계정 설정과 고객지원을 통해 정보 확인, 정정, 탈퇴, 문의를 요청할 수 있습니다.',
  },
];

export default function PrivacyScreen() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const backTarget = normalizeBackTarget(from) ?? appRoutes.support;

  return (
    <Screen active="more">
      <ScreenHeader onPressBack={() => navigateBackOrReplace(backTarget)} title="개인정보 처리방침" />
      <Text style={styles.lead}>포도는 좌석 교환 과정에서 필요한 정보만 사용하고, 공개가 필요 없는 개인정보는 노출하지 않는 것을 원칙으로 합니다.</Text>
      <View style={styles.list}>
        {sections.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text style={styles.title}>{section.title}</Text>
            <Text style={styles.text}>{section.text}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.caption}>시행일: 2026년 5월 9일</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  caption: {
    color: theme.colors.textSoft,
    fontSize: 12,
    lineHeight: 18,
  },
  lead: {
    color: theme.colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
  },
  list: {
    gap: 18,
  },
  section: {
    gap: 5,
  },
  text: {
    color: theme.colors.textMuted,
    fontSize: 13,
    lineHeight: 20,
  },
  title: {
    color: theme.colors.text,
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 21,
  },
});
