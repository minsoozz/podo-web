import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { appRoutes } from '@/shared/config/routes';
import { theme } from '@/shared/config/theme';
import { navigateBackOrReplace, normalizeBackTarget } from '@/shared/lib/navigation';
import { Screen } from '@/shared/ui/screen';
import { ScreenHeader } from '@/shared/ui/screen-header';

const sections = [
  {
    title: '서비스 목적',
    text: '포도는 공연 좌석 교환 의사를 가진 사용자가 교환글을 등록하고, 조건이 맞는 상대와 채팅으로 협의할 수 있도록 돕는 정보 중개 서비스입니다.',
  },
  {
    title: '교환 책임',
    text: '좌석 정보, 공연일, 예매 상태, 본인 확인 가능 여부는 사용자가 직접 확인해야 합니다. 포도는 안전한 협의를 돕지만 실제 교환 성립과 이행을 보증하지 않습니다.',
  },
  {
    title: '금지 행위',
    text: '허위 좌석 정보 등록, 금전 거래 유도, 타인의 개인정보 요구, 욕설과 스팸, 권한 없는 자동 수집, 서비스 운영을 방해하는 행위는 제한됩니다.',
  },
  {
    title: '운영 조치',
    text: '신고, 문의, 운영 검수 결과에 따라 교환글 비공개, 채팅 제한, 계정 이용 제한, 관련 기록 보존 등의 조치가 이뤄질 수 있습니다.',
  },
  {
    title: '문의',
    text: '서비스 이용 중 문제가 있으면 고객지원 화면에서 문의를 남길 수 있습니다. 운영자는 접수된 내용을 확인한 뒤 필요한 범위에서 답변하거나 조치합니다.',
  },
];

export default function TermsScreen() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const backTarget = normalizeBackTarget(from) ?? appRoutes.support;

  return (
    <Screen active="more">
      <ScreenHeader onPressBack={() => navigateBackOrReplace(backTarget)} title="이용약관" />
      <Text style={styles.lead}>좌석 교환은 사용자 간 협의가 핵심입니다. 포도는 명확한 정보와 안전한 대화를 기준으로 서비스를 운영합니다.</Text>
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
