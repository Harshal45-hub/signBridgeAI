import React from 'react';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../store/AppContext';
import { createShadow, spacing, typography } from '../../theme';
import { AppIcon, IconName } from './AppIcon';

interface CustomTabBarProps extends BottomTabBarProps {
  onPressCenterCall: () => void;
}

export const CustomTabBar: React.FC<CustomTabBarProps> = ({
  state,
  navigation,
  onPressCenterCall,
}) => {
  const { colors } = useApp();
  const insets = useSafeAreaInsets();

  const renderTab = (routeName: string, label: string, icon: IconName, index: number) => {
    const isFocused = state.index === index;
    const tint = isFocused ? colors.primary : colors.textMuted;

    return (
      <TouchableOpacity
        key={routeName}
        accessibilityRole="tab"
        accessibilityState={{ selected: isFocused }}
        onPress={() => navigation.navigate(routeName)}
        style={styles.tabItem}
      >
        <AppIcon name={icon} size={22} color={tint} />
        <Text style={[typography.label, { color: tint, marginTop: 2 }]}>{label}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <View
      style={[
        styles.wrapper,
        createShadow(colors.shadow, 8),
        {
          backgroundColor: colors.surface,
          paddingBottom: Math.max(insets.bottom, spacing.sm),
          borderTopColor: colors.border,
        },
      ]}
    >
      {renderTab('Home', 'Home', 'home', 0)}
      {renderTab('History', 'History', 'clock', 1)}

      <View style={styles.fabSlot}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Start Sign-to-Speech Video Call"
          activeOpacity={0.9}
          onPress={onPressCenterCall}
          style={[
            styles.fab,
            createShadow(colors.primaryDark, 6),
            { backgroundColor: colors.primary },
          ]}
        >
          <AppIcon name="video" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {renderTab('Settings', 'Settings', 'settings', 2)}

      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Live Recognition Demo"
        onPress={() => navigation.getParent()?.navigate('RecognitionDemo')}
        style={styles.tabItem}
      >
        <AppIcon name="hand" size={22} color={colors.textMuted} />
        <Text style={[typography.label, { color: colors.textMuted, marginTop: 2 }]}>
          Demo
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  fabSlot: {
    flex: 1,
    alignItems: 'center',
    marginTop: -26,
  },
  fab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: '#F3EEFF',
  },
});
