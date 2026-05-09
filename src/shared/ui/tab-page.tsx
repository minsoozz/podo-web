import type { PropsWithChildren } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { BottomNavKey } from '@/shared/config/routes';
import { theme } from '@/shared/config/theme';
import { FigmaBottomNav } from '@/shared/ui/figma-bottom-nav';

interface TabPageProps extends PropsWithChildren {
  active: BottomNavKey;
  contentContainerStyle?: StyleProp<ViewStyle>;
}

export function TabPage({ active, children, contentContainerStyle }: TabPageProps) {
  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View style={styles.canvas}>
        <View style={styles.page}>
          <ScrollView contentContainerStyle={[styles.content, contentContainerStyle]} style={styles.scrollView}>
            {children}
          </ScrollView>
          <FigmaBottomNav active={active} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const isWeb = Platform.OS === 'web';

const styles = StyleSheet.create({
  canvas: {
    backgroundColor: theme.colors.appCanvas,
    flex: 1,
    paddingBottom: isWeb ? 12 : 0,
    paddingHorizontal: isWeb ? 12 : 0,
    paddingTop: isWeb ? 12 : 0,
  },
  content: {
    flexGrow: 1,
    paddingBottom: 136,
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
    width: '100%',
  },
  safeArea: {
    backgroundColor: theme.colors.appCanvas,
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
});
