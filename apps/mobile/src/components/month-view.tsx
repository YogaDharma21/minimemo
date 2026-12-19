import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ScrollView,
  useColorScheme,
} from 'react-native';
import { Colors, Spacing } from '@/constants/theme';
import { Note, TabMode, Task } from '@/types';
import { sameDay, toDateString } from '@/lib/date';
import { CountDots, formatCountBadge } from './count-dots';

type Props = {
  cursor: Date;
  notes: Note[];
  tasks: Task[];
  tabMode: TabMode;
  onDrill: (d: Date) => void;
  unlocked?: boolean;
};

const DOW = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

export function MonthView({
  cursor,
  notes,
  tasks,
  tabMode,
  onDrill,
  unlocked,
}: Props) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'light' ? 'light' : 'dark'];

  const y = cursor.getFullYear();
  const m = cursor.getMonth();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const now = new Date();
  const showNotes = tabMode !== 'tasks';
  const showTasks = tabMode !== 'notes';

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <View style={[styles.rail, { borderLeftColor: colors.border }]}>
        {Array.from({ length: daysInMonth }, (_, k) => {
          const d = k + 1;
          const dt = new Date(y, m, d);
          const dayStr = toDateString(dt);
          const dayNotes = showNotes
            ? notes
                .filter((n) => sameDay(new Date(n.createdAt), dt))
                .sort((a, b) => a.createdAt - b.createdAt)
            : [];
          const dayTasks = showTasks
            ? tasks
                .filter((t) => t.date === dayStr)
                .sort((a, b) => a.createdAt - b.createdAt)
            : [];
          const totalCount = dayNotes.length + dayTasks.length;
          const isToday = sameDay(dt, now);

          let preview = '—';
          if (dayNotes.length > 0) {
            const first = dayNotes[0];
            preview =
              first?.isLocked || (first?.important && !unlocked)
                ? '🔒 Locked note'
                : first?.body.trim()
                  ? first.body
                  : 'photo';
          } else if (dayTasks.length > 0) {
            preview = dayTasks[0].title;
          }

          return (
            <TouchableOpacity
              key={d}
              activeOpacity={0.7}
              onPress={() => onDrill(dt)}
              style={[
                styles.dayRow,
                isToday && { backgroundColor: colors.backgroundElement },
              ]}
            >
              <View style={styles.dayLabelBox}>
                <Text style={[styles.dayNumber, { color: colors.text }]}>{d}</Text>
                <Text style={[styles.dow, { color: colors.textSecondary }]}>
                  {DOW[dt.getDay()]}
                </Text>
              </View>

              <View
                style={[
                  styles.dot,
                  {
                    borderColor: colors.border,
                    backgroundColor:
                      totalCount || isToday
                        ? colors.primary
                        : colors.backgroundElement,
                  },
                ]}
              />

              <View style={styles.contentBox}>
                <View style={styles.summaryLeft}>
                  <Text
                    numberOfLines={1}
                    style={[styles.previewText, { color: colors.textSecondary }]}
                  >
                    {preview}
                  </Text>
                  <CountDots
                    count={totalCount}
                    color={colors.primary}
                    emptyColor={colors.border}
                  />
                </View>

                {totalCount > 0 && (
                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: colors.backgroundElement },
                    ]}
                  >
                    <Text style={[styles.badgeText, { color: colors.textSecondary }]}>
                      {formatCountBadge(dayNotes.length, dayTasks.length, tabMode)}
                    </Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  container: {
    paddingLeft: 48,
    paddingRight: Spacing.three,
    paddingBottom: 100,
  },
  rail: {
    borderLeftWidth: 1,
  },
  dayRow: {
    minHeight: 52,
    paddingLeft: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: 8,
    position: 'relative',
    justifyContent: 'center',
    marginVertical: 1,
  },
  dayLabelBox: {
    position: 'absolute',
    left: -48,
    top: 6,
    width: 40,
    alignItems: 'flex-end',
  },
  dayNumber: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
  },
  dow: {
    fontSize: 10,
    fontWeight: '600',
  },
  dot: {
    position: 'absolute',
    left: -6,
    top: 14,
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
  },
  contentBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  summaryLeft: {
    flex: 1,
  },
  previewText: {
    fontSize: 13,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
