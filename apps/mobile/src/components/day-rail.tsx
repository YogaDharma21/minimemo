import React, { useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Colors, MonoFont, Radii, Spacing } from '@/constants/theme';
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
  showAllHours: boolean;
  onToggleShowAllHours: () => void;
  onStar: (n: Note) => void;
  onOpen: (n: Note) => void;
  onViewer: (list: string[], i: number) => void;
  onToggleChecklist?: (note: Note, lineIndex: number) => void;
  onWrite: () => void;
  unlocked?: boolean;
  onToggleTaskDone: (t: Task) => void;
  onOpenTask: (t: Task) => void;
};

const pad = (n: number) => String(n).padStart(2, '0');
const fmtHour = (h: number) => `${pad(h)}:00`;

export function DayRail({
  notes,
  tasks,
  tabMode,
  cursor,
  todayDateStr,
  showAllHours,
  onToggleShowAllHours,
  onStar,
  onOpen,
  onViewer,
  onToggleChecklist,
  onWrite,
  unlocked,
  onToggleTaskDone,
  onOpenTask,
}: Props) {
  const colors = Colors.dark;
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 30_000);
    return () => clearInterval(timer);
  }, []);

  const isToday = sameDay(cursor, now);
  const currentHour = now.getHours();
  const nowLabel = `Now ${pad(currentHour)}:${pad(now.getMinutes())}`;
  const cursorDateStr = toDateString(cursor);
  const showTasks = tabMode !== 'notes';
  const showNotes = tabMode !== 'tasks';

  const { earlierTasks, anytimeTasks, timedTasks } = useMemo(() => {
    if (!showTasks) {
      return {
        earlierTasks: [] as Task[],
        anytimeTasks: [] as Task[],
        timedTasks: [] as Task[],
      };
    }
    const earlier =
      cursorDateStr === todayDateStr
        ? tasks
            .filter((t) => !t.done && t.date < todayDateStr)
            .sort(
              (a, b) =>
                a.date.localeCompare(b.date) || a.createdAt - b.createdAt
            )
        : [];
    const anytime = tasks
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
      earlierTasks: earlier,
      anytimeTasks: anytime,
      timedTasks: timed,
    };
  }, [showTasks, tasks, cursorDateStr, todayDateStr]);

  const hourBuckets = useMemo(() => {
    return Array.from({ length: 24 }, (_, h) => {
      const hourNotes = showNotes
        ? notes.filter((n) => new Date(n.createdAt).getHours() === h)
        : [];
      const hourTasks = showTasks
        ? timedTasks.filter((t) => parseTaskHour(t.time) === h)
        : [];
      return {
        hour: h,
        notes: hourNotes,
        tasks: hourTasks,
        hasItems: hourNotes.length > 0 || hourTasks.length > 0,
      };
    });
  }, [showNotes, showTasks, notes, timedTasks]);

  const hasAnyItems =
    earlierTasks.length > 0 ||
    anytimeTasks.length > 0 ||
    hourBuckets.some((b) => b.hasItems);

  const visibleBeforeNow = hourBuckets.filter(
    (b) => b.hour <= currentHour && (showAllHours || b.hasItems)
  );
  const visibleAfterNow = hourBuckets.filter(
    (b) => b.hour > currentHour && (showAllHours || b.hasItems)
  );
  const visibleAll = hourBuckets.filter((b) => showAllHours || b.hasItems);

  const renderHourRow = (bucket: (typeof hourBuckets)[number]) => (
    <View
      key={bucket.hour}
      style={[
        styles.hourRow,
        !bucket.hasItems && styles.emptyHourRow,
      ]}
    >
      <Text
        numberOfLines={1}
        style={[
          styles.gutterLabel,
          { color: bucket.hasItems ? colors.fgSubtle : colors.fgGhost },
        ]}
      >
        {fmtHour(bucket.hour)}
      </Text>
      <View style={styles.rowBody}>
        {bucket.tasks.map((task) => (
          <TaskCard
            key={task._id}
            task={task}
            todayDateStr={todayDateStr}
            onToggleDone={onToggleTaskDone}
            onOpen={onOpenTask}
          />
        ))}
        {bucket.notes.map((note) => (
          <NoteCard
            key={note._id}
            note={note}
            onStar={onStar}
            onOpen={onOpen}
            onViewer={onViewer}
            onToggleChecklist={onToggleChecklist}
            unlocked={unlocked}
          />
        ))}
      </View>
    </View>
  );

  const renderNowAnchor = () => (
    <View key="now-anchor" style={styles.nowRow}>
      <View style={[styles.nowDot, { backgroundColor: colors.signal }]} />
      <Text style={[styles.nowLabel, { color: colors.signal }]}>{nowLabel}</Text>
      <View style={[styles.nowRule, { backgroundColor: colors.signalLine }]} />
    </View>
  );

  if (!isToday && !hasAnyItems && !showAllHours) {
    return (
      <View style={styles.quietContainer}>
        <Text style={[styles.quietText, { color: colors.fgMuted }]}>
          Quiet day.
        </Text>
        <TouchableOpacity
          style={[styles.writeButton, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={onWrite}
          activeOpacity={0.75}
        >
          <Text style={[styles.writeText, { color: colors.fg }]}>Write</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.footerToggle}
          onPress={onToggleShowAllHours}
          activeOpacity={0.7}
        >
          <Text style={[styles.footerToggleText, { color: colors.fgSubtle }]}>
            Show full 24h
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.rail, { borderLeftColor: colors.railLine }]}>
        {earlierTasks.length > 0 && (
          <View style={styles.sectionBlock}>
            <Text style={[styles.sectionGutter, { color: colors.fgSubtle }]}>
              Earlier
            </Text>
            <View style={styles.rowBody}>
              {earlierTasks.map((task) => (
                <TaskCard
                  key={task._id}
                  task={task}
                  todayDateStr={todayDateStr}
                  onToggleDone={onToggleTaskDone}
                  onOpen={onOpenTask}
                  showDate
                />
              ))}
            </View>
          </View>
        )}

        {anytimeTasks.length > 0 && (
          <View style={styles.sectionBlock}>
            <Text style={[styles.sectionGutter, { color: colors.fgSubtle }]}>
              Anytime
            </Text>
            <View style={styles.rowBody}>
              {anytimeTasks.map((task) => (
                <TaskCard
                  key={task._id}
                  task={task}
                  todayDateStr={todayDateStr}
                  onToggleDone={onToggleTaskDone}
                  onOpen={onOpenTask}
                />
              ))}
            </View>
          </View>
        )}

        {isToday ? (
          <>
            {visibleBeforeNow.map(renderHourRow)}
            {renderNowAnchor()}
            {visibleAfterNow.map(renderHourRow)}
          </>
        ) : (
          visibleAll.map(renderHourRow)
        )}
      </View>

      <TouchableOpacity
        style={styles.footerToggle}
        onPress={onToggleShowAllHours}
        activeOpacity={0.7}
      >
        <Text style={[styles.footerToggleText, { color: colors.fgSubtle }]}>
          {showAllHours ? 'Collapse empty hours' : 'Show full 24h'}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const GUTTER_WIDTH = 54;

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  container: {
    paddingLeft: GUTTER_WIDTH + Spacing.two,
    paddingRight: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: 112,
  },
  rail: {
    borderLeftWidth: 1,
    minHeight: 120,
  },
  sectionBlock: {
    position: 'relative',
    paddingLeft: Spacing.three,
    marginBottom: Spacing.two,
  },
  sectionGutter: {
    position: 'absolute',
    left: -(GUTTER_WIDTH + 6),
    top: 12,
    width: GUTTER_WIDTH - 2,
    textAlign: 'right',
    fontFamily: MonoFont,
    fontSize: 11,
  },
  hourRow: {
    position: 'relative',
    paddingLeft: Spacing.three,
    minHeight: 36,
  },
  emptyHourRow: {
    minHeight: 28,
    justifyContent: 'center',
  },
  gutterLabel: {
    position: 'absolute',
    left: -(GUTTER_WIDTH + 6),
    top: 14,
    width: GUTTER_WIDTH - 2,
    textAlign: 'right',
    fontFamily: MonoFont,
    fontVariant: ['tabular-nums'],
    fontSize: 11,
  },
  rowBody: {
    flex: 1,
  },
  nowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
    paddingLeft: Spacing.three,
    paddingVertical: 14,
    gap: Spacing.two,
  },
  nowDot: {
    position: 'absolute',
    left: -3,
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  nowLabel: {
    fontFamily: MonoFont,
    fontVariant: ['tabular-nums'],
    fontSize: 11,
  },
  nowRule: {
    flex: 1,
    height: 1,
  },
  quietContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    gap: Spacing.three,
  },
  quietText: {
    fontSize: 15,
  },
  writeButton: {
    minHeight: 44,
    paddingHorizontal: Spacing.four,
    borderRadius: Radii.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  writeText: {
    fontSize: 14,
    fontWeight: '500',
  },
  footerToggle: {
    minHeight: 44,
    marginTop: Spacing.three,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    paddingRight: Spacing.three,
  },
  footerToggleText: {
    fontFamily: MonoFont,
    fontSize: 11,
  },
});
