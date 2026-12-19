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
import { CountDots, formatCountBadge } from './count-dots';

type Props = {
  cursor: Date;
  notes: Note[];
  tasks: Task[];
  tabMode: TabMode;
  onDrill: (d: Date) => void;
  unlocked?: boolean;
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function YearView({
  cursor,
  notes,
  tasks,
  tabMode,
  onDrill,
  unlocked,
}: Props) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'light' ? 'light' : 'dark'];

  const yr = cursor.getFullYear();
  const now = new Date();
  const curM = now.getFullYear() === yr ? now.getMonth() : -1;
  const showNotes = tabMode !== 'tasks';
  const showTasks = tabMode !== 'notes';

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <View style={[styles.rail, { borderLeftColor: colors.border }]}>
        {MONTHS.map((nm, i) => {
          const monthPrefix = `${String(yr).padStart(4, '0')}-${String(i + 1).padStart(2, '0')}-`;

          const monthNotes = showNotes
            ? notes
                .filter((n) => {
                  const d = new Date(n.createdAt);
                  return d.getFullYear() === yr && d.getMonth() === i;
                })
                .sort((a, b) => a.createdAt - b.createdAt)
            : [];

          const monthTasks = showTasks
            ? tasks
                .filter((t) => t.date.startsWith(monthPrefix))
                .sort(
                  (a, b) =>
                    a.date.localeCompare(b.date) || a.createdAt - b.createdAt
                )
            : [];

          const totalCount = monthNotes.length + monthTasks.length;

          const activeDayKeys = new Set<number>();
          for (const n of monthNotes) activeDayKeys.add(new Date(n.createdAt).getDate());
          for (const t of monthTasks) activeDayKeys.add(Number(t.date.slice(8, 10)));
          const days = activeDayKeys.size;

          const isNow = i === curM;

          let preview = '—';
          if (monthNotes.length > 0) {
            const first = monthNotes[0];
            preview =
              first?.isLocked || (first?.important && !unlocked)
                ? '🔒 Locked note'
                : first?.body.trim()
                  ? first.body
                  : 'photo';
          } else if (monthTasks.length > 0) {
            preview = monthTasks[0].title;
          }

          const badgeLabel = formatCountBadge(
            monthNotes.length,
            monthTasks.length,
            tabMode
          );

          return (
            <TouchableOpacity
              key={nm}
              activeOpacity={0.7}
              onPress={() => onDrill(new Date(yr, i, 1))}
              style={[
                styles.monthRow,
                isNow && { backgroundColor: colors.backgroundElement },
              ]}
            >
              <View style={styles.monthLabelBox}>
                <Text style={[styles.monthName, { color: colors.text }]}>{nm}</Text>
                <Text style={[styles.yearShort, { color: colors.textSecondary }]}>
                  {String(yr).slice(2)}
                </Text>
              </View>

              <View
                style={[
                  styles.dot,
                  {
                    borderColor: colors.border,
                    backgroundColor:
                      totalCount || isNow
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
                  <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                    {totalCount > 0
                      ? `${days} ${days === 1 ? 'day' : 'days'} · ${badgeLabel}`
                      : 'empty'}
                  </Text>
                </View>

                {totalCount > 0 && (
                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: colors.backgroundElement },
                    ]}
                  >
                    <Text style={[styles.badgeText, { color: colors.textSecondary }]}>
                      {badgeLabel}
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
  monthRow: {
    minHeight: 56,
    paddingLeft: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 8,
    position: 'relative',
    justifyContent: 'center',
    marginVertical: 1,
  },
  monthLabelBox: {
    position: 'absolute',
    left: -48,
    top: 10,
    width: 40,
    alignItems: 'flex-end',
  },
  monthName: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 16,
  },
  yearShort: {
    fontSize: 10,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  dot: {
    position: 'absolute',
    left: -6,
    top: 18,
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
  metaText: {
    fontSize: 11,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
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
