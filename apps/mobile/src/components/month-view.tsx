import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Colors, MonoFont, Spacing } from '@/constants/theme';
import { Note, TabMode, Task } from '@/types';
import { sameDay, toDateString } from '@/lib/date';

type Props = {
  cursor: Date;
  notes: Note[];
  tasks: Task[];
  tabMode: TabMode;
  onDrill: (d: Date) => void;
  unlocked?: boolean;
};

const DOW = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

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

export function MonthView({
  cursor,
  notes,
  tasks,
  tabMode,
  onDrill,
  unlocked,
}: Props) {
  const colors = Colors.dark;
  const [activeOnly, setActiveOnly] = useState(true);

  const y = cursor.getFullYear();
  const m = cursor.getMonth();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const todayStr = toDateString(new Date());
  const showNotes = tabMode !== 'tasks';
  const showTasks = tabMode !== 'notes';

  const rows = useMemo(() => {
    return Array.from({ length: daysInMonth }, (_, k) => {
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
      const isToday = dayStr === todayStr;

      let preview = '';
      if (dayNotes.length > 0) {
        const first = dayNotes[0];
        preview =
          first?.isLocked || (first?.important && !unlocked)
            ? 'Locked note'
            : first?.body.trim()
              ? first.body.replace(/\s+/g, ' ').trim()
              : 'Photo';
      } else if (dayTasks.length > 0) {
        preview = dayTasks[0].title;
      }

      return {
        day: d,
        date: dt,
        dow: DOW[dt.getDay()],
        noteCount: dayNotes.length,
        taskCount: dayTasks.length,
        totalCount,
        isToday,
        preview,
      };
    });
  }, [daysInMonth, y, m, showNotes, showTasks, notes, tasks, unlocked, todayStr]);

  const visibleRows = activeOnly
    ? rows.filter((r) => r.totalCount > 0 || r.isToday)
    : rows;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.toggleBar, { borderBottomColor: colors.borderSubtle }]}>
        <TouchableOpacity
          style={styles.toggleButton}
          onPress={() => setActiveOnly(true)}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.toggleText,
              {
                color: activeOnly ? colors.fg : colors.fgSubtle,
                fontWeight: activeOnly ? '600' : '400',
              },
            ]}
          >
            Active only
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.toggleButton}
          onPress={() => setActiveOnly(false)}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.toggleText,
              {
                color: !activeOnly ? colors.fg : colors.fgSubtle,
                fontWeight: !activeOnly ? '600' : '400',
              },
            ]}
          >
            All days
          </Text>
        </TouchableOpacity>
      </View>

      {visibleRows.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={[styles.emptyText, { color: colors.fgMuted }]}>
            No entries.
          </Text>
        </View>
      ) : (
        visibleRows.map((row) => {
          const isMuted = row.totalCount === 0 && !row.isToday;
          return (
            <TouchableOpacity
              key={row.day}
              activeOpacity={0.7}
              onPress={() => onDrill(row.date)}
              style={[styles.row, { borderBottomColor: colors.borderSubtle }]}
            >
              <View style={styles.dateCol}>
                <Text
                  style={[
                    styles.dayNumber,
                    {
                      color: row.isToday
                        ? colors.signal
                        : isMuted
                          ? colors.fgGhost
                          : colors.fg,
                    },
                  ]}
                >
                  {String(row.day).padStart(2, '0')}
                </Text>
                <Text
                  style={[
                    styles.dow,
                    {
                      color: row.isToday
                        ? colors.signal
                        : isMuted
                          ? colors.fgGhost
                          : colors.fgSubtle,
                    },
                  ]}
                >
                  {row.dow}
                </Text>
              </View>

              <Text
                numberOfLines={1}
                style={[
                  styles.preview,
                  { color: isMuted ? colors.fgGhost : colors.fgMuted },
                ]}
              >
                {row.preview}
              </Text>

              {row.totalCount > 0 && (
                <Text style={[styles.count, { color: colors.fgSubtle }]}>
                  {formatCount(row.noteCount, row.taskCount, tabMode)}
                </Text>
              )}
            </TouchableOpacity>
          );
        })
      )}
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
  toggleBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  toggleButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingRight: Spacing.two,
  },
  toggleText: {
    fontSize: 12.5,
  },
  emptyBox: {
    paddingVertical: Spacing.five,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    gap: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  dateCol: {
    flexDirection: 'row',
    alignItems: 'baseline',
    width: 52,
    gap: 6,
  },
  dayNumber: {
    fontFamily: MonoFont,
    fontVariant: ['tabular-nums'],
    fontSize: 13,
    fontWeight: '600',
  },
  dow: {
    fontFamily: MonoFont,
    fontSize: 10,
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
