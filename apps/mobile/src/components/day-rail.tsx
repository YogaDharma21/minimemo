import React, { useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  useColorScheme,
} from 'react-native';
import { Colors, Spacing } from '@/constants/theme';
import { Note, TabMode, Task } from '@/types';
import { parseTaskHour, sameDay, toDateString } from '@/lib/date';
import { NoteCard } from './note-card';
import { TaskCard } from './task-card';

type Props = {
  notes: Note[];
  tasks: Task[];
  tabMode: TabMode;
  cursor: Date;
  todayDateStr: string;
  onStar: (n: Note) => void;
  onOpen: (n: Note) => void;
  onViewer: (list: string[], i: number) => void;
  unlocked?: boolean;
  onToggleTaskDone: (t: Task) => void;
  onRolloverTask: (t: Task) => void;
  onOpenTask: (t: Task) => void;
};

const fmtHour = (h: number) =>
  h === 0 ? '12am' : h < 12 ? `${h}am` : h === 12 ? '12pm' : `${h - 12}pm`;

export function DayRail({
  notes,
  tasks,
  tabMode,
  cursor,
  todayDateStr,
  onStar,
  onOpen,
  onViewer,
  unlocked,
  onToggleTaskDone,
  onRolloverTask,
  onOpenTask,
}: Props) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'light' ? 'light' : 'dark'];

  const now = new Date();
  const isToday = sameDay(cursor, now);
  const currentHour = now.getHours();
  const cursorDateStr = toDateString(cursor);
  const showTasks = tabMode !== 'notes';
  const showNotes = tabMode !== 'tasks';

  const { anytimeTasks, timedTasks } = useMemo(() => {
    if (!showTasks) {
      return { anytimeTasks: [] as Task[], timedTasks: [] as Task[] };
    }
    const overdue =
      cursorDateStr === todayDateStr
        ? tasks
            .filter((t) => !t.done && t.date < todayDateStr)
            .sort(
              (a, b) =>
                a.date.localeCompare(b.date) || a.createdAt - b.createdAt
            )
        : [];
    const untimed = tasks
      .filter((t) => t.date === cursorDateStr && parseTaskHour(t.time) === null)
      .sort((a, b) => a.createdAt - b.createdAt);
    const timed = tasks
      .filter((t) => t.date === cursorDateStr && parseTaskHour(t.time) !== null)
      .sort(
        (a, b) =>
          (a.time ?? '').localeCompare(b.time ?? '') ||
          a.createdAt - b.createdAt
      );
    return {
      anytimeTasks: [...overdue, ...untimed],
      timedTasks: timed,
    };
  }, [showTasks, tasks, cursorDateStr, todayDateStr]);

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <View style={[styles.rail, { borderLeftColor: colors.border }]}>
        {showTasks && (
          <View style={styles.hourRow}>
            <Text
              numberOfLines={1}
              style={[styles.hourLabel, { color: colors.textSecondary }]}
            >
              Anytime
            </Text>

            <View
              style={[
                styles.dot,
                {
                  borderColor: colors.border,
                  backgroundColor: anytimeTasks.length
                    ? colors.primary
                    : colors.backgroundElement,
                },
              ]}
            />

            {!anytimeTasks.length ? (
              <Text style={[styles.emptyDash, { color: colors.textSecondary }]}>
                —
              </Text>
            ) : (
              <View style={styles.notesColumn}>
                {anytimeTasks.map((task) => (
                  <TaskCard
                    key={task._id}
                    task={task}
                    todayDateStr={todayDateStr}
                    onToggleDone={onToggleTaskDone}
                    onRollover={onRolloverTask}
                    onOpen={onOpenTask}
                  />
                ))}
              </View>
            )}
          </View>
        )}

        {Array.from({ length: 24 }, (_, h) => {
          const hourNotes = showNotes
            ? notes.filter((n) => new Date(n.createdAt).getHours() === h)
            : [];
          const hourTasks = showTasks
            ? timedTasks.filter((t) => parseTaskHour(t.time) === h)
            : [];
          const hasItems = hourNotes.length > 0 || hourTasks.length > 0;
          const isNow = isToday && h === currentHour;

          return (
            <View
              key={h}
              style={[
                styles.hourRow,
                isNow && { backgroundColor: colors.backgroundElement },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[styles.hourLabel, { color: colors.textSecondary }]}
              >
                {fmtHour(h)}
              </Text>

              <View
                style={[
                  styles.dot,
                  {
                    borderColor: colors.border,
                    backgroundColor:
                      hasItems || isNow
                        ? colors.primary
                        : colors.backgroundElement,
                  },
                ]}
              />

              {!hasItems ? (
                <Text style={[styles.emptyDash, { color: colors.textSecondary }]}>
                  —
                </Text>
              ) : (
                <View style={styles.notesColumn}>
                  {hourTasks.map((task) => (
                    <TaskCard
                      key={task._id}
                      task={task}
                      todayDateStr={todayDateStr}
                      onToggleDone={onToggleTaskDone}
                      onRollover={onRolloverTask}
                      onOpen={onOpenTask}
                    />
                  ))}
                  {hourNotes.map((note) => (
                    <NoteCard
                      key={note._id}
                      note={note}
                      onStar={onStar}
                      onOpen={onOpen}
                      onViewer={onViewer}
                      unlocked={unlocked}
                    />
                  ))}
                </View>
              )}
            </View>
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
    paddingLeft: 56,
    paddingRight: Spacing.three,
    paddingBottom: 100,
  },
  rail: {
    borderLeftWidth: 1,
  },
  hourRow: {
    minHeight: 46,
    paddingLeft: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: 8,
    position: 'relative',
    justifyContent: 'center',
    marginVertical: 1,
  },
  hourLabel: {
    position: 'absolute',
    left: -56,
    top: 10,
    width: 48,
    textAlign: 'right',
    fontSize: 10,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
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
  emptyDash: {
    fontSize: 12,
    opacity: 0.5,
  },
  notesColumn: {
    flex: 1,
  },
});
