import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { appRoutes, type BottomNavKey } from '@/shared/config/routes';
import { theme } from '@/shared/config/theme';

interface NavItem {
  icon: keyof typeof Ionicons.glyphMap;
  key: BottomNavKey;
  label: string;
  path: (typeof appRoutes)[keyof typeof appRoutes];
}

const items: NavItem[] = [
  { icon: 'home-outline', key: 'home', label: '홈', path: appRoutes.home },
  { icon: 'compass-outline', key: 'explore', label: '탐색', path: appRoutes.explore },
  { icon: 'add-circle', key: 'register', label: '등록', path: appRoutes.exchangeNew },
  { icon: 'calendar-outline', key: 'calendar', label: '캘린더', path: appRoutes.calendar },
  { icon: 'grid-outline', key: 'more', label: '마이', path: appRoutes.more },
];

export function FigmaBottomNav({ active }: { active: BottomNavKey }) {
  return (
    <View style={styles.container} testID="bottom-navigation">
      {items.map((item) => {
        const isActive = item.key === active;
        return (
          <Pressable
            key={item.key}
            onPress={() => router.replace(item.path)}
            style={[styles.item, isActive ? styles.itemActive : null]}
            testID={`bottom-nav-${item.key}${isActive ? '-active' : ''}`}
          >
            <Ionicons name={item.icon} size={20} color={isActive ? theme.colors.primary : theme.colors.textSoft} />
            <Text style={[styles.label, isActive && styles.labelActive]}>{item.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    backgroundColor: theme.colors.glass,
    borderColor: theme.colors.shellBorder,
    borderRadius: 14,
    borderWidth: 1,
    bottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    left: 14,
    paddingBottom: 12,
    paddingHorizontal: 12,
    paddingTop: 10,
    position: 'absolute',
    right: 14,
  },
  item: {
    alignItems: 'center',
    borderRadius: 10,
    gap: 4,
    minWidth: 58,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  itemActive: {
    backgroundColor: theme.colors.primaryContainer,
  },
  label: {
    color: theme.colors.textSoft,
    fontSize: 10,
    fontWeight: '700',
  },
  labelActive: {
    color: theme.colors.primary,
    fontWeight: '800',
  },
});
