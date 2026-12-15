import React from 'react';
import {
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppIcon } from '../../components/common/AppIcon';
import { useApp } from '../../store/AppContext';
import { createShadow, radii, spacing, typography } from '../../theme';
import { CallHistoryEntry, RootStackParamList } from '../../types';

const formatDuration = (sec: number): string => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
};

const formatDate = (iso: string): string => {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const CallHistoryScreen: React.FC = () => {
  const { colors, callHistory, clearCallHistory } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const confirmClear = () => {
    if (callHistory.length === 0) {
      return;
    }
    Alert.alert(
      'Clear Call History',
      'Remove all locally stored call records?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear', style: 'destructive', onPress: clearCallHistory },
      ],
    );
  };

  const handleCallBack = (item: CallHistoryEntry) => {
    if (item.mode === 'sign-to-speech') {
      navigation.navigate('SignToSpeechCall', { participantName: item.participantName });
    } else {
      navigation.navigate('SpeechToTextCall', { participantName: item.participantName });
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <AppIcon name="clock" size={24} color={colors.primaryDark} />
          <Text style={[typography.h1, { color: colors.textPrimary, marginLeft: spacing.sm }]}>
            Call History
          </Text>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Clear call history"
          onPress={confirmClear}
          style={styles.clearBtn}
        >
          <AppIcon name="trash" size={20} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>

      {callHistory.length === 0 ? (
        <View style={styles.emptyWrap}>
          <View style={[styles.emptyIcon, { backgroundColor: colors.surfaceTint }]}>
            <AppIcon name="clock" size={40} color={colors.primary} />
          </View>
          <Text style={[typography.h3, { color: colors.textPrimary, marginTop: spacing.lg }]}>
            No calls recorded yet
          </Text>
          <Text style={[typography.body, styles.emptySub, { color: colors.textSecondary }]}>
            Completed Sign-to-Speech and Speech-to-Text calls are stored locally on your device.
          </Text>
        </View>
      ) : (
        <FlatList
          data={callHistory}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <View
              style={[
                styles.card,
                createShadow(colors.shadow, 3),
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={[styles.avatar, { backgroundColor: colors.surfaceTint }]}>
                <AppIcon name="user" size={22} color={colors.primaryDark} />
              </View>
              <View style={styles.flexOne}>
                <Text style={[typography.h3, { color: colors.textPrimary }]}>
                  {item.participantName}
                </Text>
                <Text style={[typography.caption, { color: colors.textSecondary }]}>
                  {formatDate(item.startedAt)} • {formatDuration(item.durationSeconds)}
                </Text>
                <Text style={[typography.label, { color: colors.primary, marginTop: 2 }]}>
                  {item.mode === 'sign-to-speech' ? 'Sign-to-Speech' : 'Speech-to-Text'} •{' '}
                  {item.status}
                </Text>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={`Call back ${item.participantName}`}
                onPress={() => handleCallBack(item)}
                style={[styles.callBackBtn, { backgroundColor: colors.emeraldSoft }]}
              >
                <AppIcon name="phone" size={20} color={colors.emerald} />
              </TouchableOpacity>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  clearBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxxl,
  },
  emptyIcon: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptySub: {
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  list: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: spacing.md,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flexOne: {
    flex: 1,
  },
  callBackBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
