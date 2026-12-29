import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Colors, MonoFont, Spacing } from '@/constants/theme';
import { Note, TabMode, Task } from '@/types';

type Props = {
  cursor: Date;
  notes: Note[];
  tasks: Task[];
  tabMode: TabMode;
  onDrill: (d: Date) => void;
  unlocked?: boolean;
};

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function formatCount(
  noteCount: number,
  taskCount: number,
  tabMode: TabMode
): string {
  if (tabMode === 'notes' || (tabMode === 'all' && taskCount === 0)) {
    return `${noteCount}n`;
  }
  if (tabMode === 'tasks' || (tabMode === 'all' && noteCount === 0)) {
    return `${taskCount}t`;
  }
  return `${noteCount}n ${taskCount}t`;
}

export function YearView({
  cursor,
  notes,
  tasks,
  tabMode,
  onDrill,
  unlocked,
}: Props) {
  const colors = Colors.dark;
  const yr = cursor.getFullYear();
  const now = new Date();
  const curM = now.getFullYear() === yr ? now.getMonth() : -1;
  const showNotes = tabMode !== 'tasks';
  const showTasks = tabMode !== 'notes';

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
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
        const isMuted = totalCount === 0 && !isNow;

        let preview = '';
        if (monthNotes.length > 0) {
          const first = monthNotes[0];
          preview =
            first?.isLocked || (first?.important && !unlocked)
              ? 'Locked note'
              : first?.body.trim()
                ? first.body.replace(/\s+/g, ' ').trim()
                : 'Photo';
        } else if (monthTasks.length > 0) {
          preview = monthTasks[0].title;
        }

        return (
          <TouchableOpacity
            key={nm}
            activeOpacity={0.7}
            onPress={() => onDrill(new Date(yr, i, 1))}
            style={[styles.row, { borderBottomColor: colors.borderSubtle }]}
          >
            <Text
              style={[
                styles.monthName,
                {
                  color: isNow
                    ? colors.signal
                    : isMuted
                      ? colors.fgGhost
                      : colors.fg,
                },
              ]}
            >
              {nm}
            </Text>

            <Text
              numberOfLines={1}
              style={[
                styles.preview,
                { color: isMuted ? colors.fgGhost : colors.fgMuted },
              ]}
            >
              {preview}
            </Text>

            {totalCount > 0 && (
              <Text style={[styles.count, { color: colors.fgSubtle }]}>
                {`${days}d  ${formatCount(monthNotes.length, monthTasks.length, tabMode)}`}
              </Text>
            )}
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  container: {
    paddingHorizontal: Spacing.three,
    paddingBottom: 112,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    gap: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  monthName: {
    width: 40,
    fontFamily: MonoFont,
    fontSize: 13,
    fontWeight: '600',
  },
  preview: {
    flex: 1,
    fontSize: 13.5,
  },
  count: {
    fontFamily: MonoFont,
    fontVariant: ['tabular-nums'],
    fontSize: 11,
  },
});
