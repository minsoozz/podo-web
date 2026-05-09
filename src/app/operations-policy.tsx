import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { appRoutes } from '@/shared/config/routes';
import { theme } from '@/shared/config/theme';
import { navigateBackOrReplace, normalizeBackTarget } from '@/shared/lib/navigation';
import { Screen } from '@/shared/ui/screen';
import { ScreenHeader } from '@/shared/ui/screen-header';

const sections = [
  {
    title: '안전한 교환 원칙',
    text: '좌석 정보, 공연일, 예매 상태, 본인 확인 가능 여부는 상대와 채팅에서 다시 확인해야 합니다. 연락처, 예매 내역, 신분 정보는 꼭 필요한 범위만 공유하세요.',
  },
  {
    title: '신고와 문의',
    text: '허위 정보, 금전 거래 유도, 욕설, 사칭, 개인정보 요구, 반복 스팸이 확인되면 고객지원으로 신고하거나 문의를 남길 수 있습니다.',
  },
  {
    title: '운영 조치',
    text: '신고와 검수 결과에 따라 교환글 비공개, 채팅 제한, 계정 이용 제한, 관련 기록 보존 등의 조치가 이뤄질 수 있습니다.',
  },
  {
    title: '분쟁 대응',
    text: '사용자 간 협의가 우선이며, 분쟁이 발생하면 운영자는 접수된 기록을 바탕으로 확인 가능한 범위에서 안내합니다. 실제 거래 성립과 이행은 사용자 책임입니다.',
  },
];

export default function OperationsPolicyScreen() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const backTarget = normalizeBackTarget(from) ?? appRoutes.support;

  return (
    <Screen active="more">
      <ScreenHeader onPressBack={() => navigateBackOrReplace(backTarget)} title="운영정책" />
      <Text style={styles.lead}>포도는 공개 교환글과 채팅을 안전하게 유지하기 위해 신고, 제한, 안내 기준을 운영합니다.</Text>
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
