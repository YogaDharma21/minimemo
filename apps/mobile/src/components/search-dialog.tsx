import React, { useState, useMemo } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ScrollView,
  useColorScheme,
} from 'react-native';
import { Feather, FontAwesome } from '@expo/vector-icons';
import { Colors, Spacing } from '@/constants/theme';
import { Note, Task } from '@/types';
import {
  formatShortDate,
  formatTaskTime,
  fromDateString,
  parseTaskHour,
} from '@/lib/date';

type Props = {
  visible: boolean;
  notes: Note[];
  tasks: Task[];
  unlocked: boolean;
  onClose: () => void;
  onSelectNote: (note: Note) => void;
  onSelectTask: (task: Task) => void;
};

type SearchMatch =
  | { kind: 'note'; note: Note; sortAt: number }
  | { kind: 'task'; task: Task; sortAt: number };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtHour = (h: number) =>
  h === 0 ? '12am' : h < 12 ? `${h}am` : h === 12 ? '12pm' : `${h - 12}pm`;

export function SearchDialog({
  visible,
  notes,
  tasks,
  unlocked,
  onClose,
  onSelectNote,
  onSelectTask,
}: Props) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'light' ? 'light' : 'dark'];

  const [query, setQuery] = useState('');

  const matches = useMemo<SearchMatch[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];

    const noteMatches: SearchMatch[] = notes
      .filter((n) => {
        if (n.isLocked || (n.important && !unlocked)) return false;
        return n.body.toLowerCase().includes(q);
      })
      .map((note) => ({ kind: 'note', note, sortAt: note.createdAt }));

    const taskMatches: SearchMatch[] = tasks
      .filter((t) => {
        if (t.title.toLowerCase().includes(q)) return true;
        return Boolean(t.detail?.toLowerCase().includes(q));
      })
      .map((task) => {
        const dayMs = fromDateString(task.date).getTime();
        const hour = parseTaskHour(task.time);
        const sortAt = dayMs + (hour !== null ? hour * 3600000 : 0);
        return { kind: 'task', task, sortAt };
      });

    return [...noteMatches, ...taskMatches].sort((a, b) => b.sortAt - a.sortAt);
  }, [notes, tasks, unlocked, query]);

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View
          style={[
            styles.dialog,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={[styles.searchHeader, { borderBottomColor: colors.border }]}>
            <View
              style={[
                styles.searchPill,
                { backgroundColor: colors.surfaceInset },
              ]}
            >
              <Feather name="search" size={15} color={colors.textSecondary} />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="Search notes and tasks..."
                placeholderTextColor={colors.textSecondary}
                autoFocus
                value={query}
                onChangeText={setQuery}
              />
              {Boolean(query) && (
                <TouchableOpacity onPress={() => setQuery('')} hitSlop={8}>
                  <Feather name="x" size={15} color={colors.textSecondary} />
                </TouchableOpacity>
              )}
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={8}>
              <Text style={[styles.cancelText, { color: colors.textSecondary }]}>Done</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.resultsList}>
            {!query.trim() ? (
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                Type to search notes and tasks
              </Text>
            ) : matches.length === 0 ? (
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                No matching items found
              </Text>
            ) : (
              matches.map((match) => {
                if (match.kind === 'note') {
                  const { note } = match;
                  const d = new Date(note.createdAt);
                  const timeStr = `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()} · ${fmtHour(d.getHours())}`;

                  return (
                    <TouchableOpacity
                      key={`note-${note._id}`}
                      style={[styles.item, { borderBottomColor: colors.borderSubtle }]}
                      onPress={() => onSelectNote(note)}
                    >
                      <View style={styles.itemHeader}>
                        <Text style={[styles.itemTime, { color: colors.textSecondary }]}>
                          {timeStr}
                        </Text>
                        <View style={styles.itemIcons}>
                          {note.photoIds.length > 0 && (
                            <View style={styles.iconTag}>
                              <Feather name="image" size={12} color={colors.textSecondary} />
                              <Text style={[styles.tagCount, { color: colors.textSecondary }]}>
                                {note.photoIds.length}
                              </Text>
                            </View>
                          )}
                          {note.important && (
                            <FontAwesome name="star" size={12} color={colors.star} />
                          )}
                        </View>
                      </View>
                      <Text
                        numberOfLines={2}
                        style={[styles.itemBody, { color: colors.text }]}
                      >
                        {note.body || 'Photo note'}
                      </Text>
                    </TouchableOpacity>
                  );
                }

                const { task } = match;
                const year = task.date.slice(0, 4);
                const dateLabel = `${formatShortDate(task.date)}, ${year}${task.time ? ` · ${formatTaskTime(task.time)}` : ''}`;

                return (
                  <TouchableOpacity
                    key={`task-${task._id}`}
                    style={[styles.item, { borderBottomColor: colors.borderSubtle }]}
                    onPress={() => onSelectTask(task)}
                  >
                    <View style={styles.itemHeader}>
                      <Text style={[styles.itemTime, { color: colors.textSecondary }]}>
                        {dateLabel}
                      </Text>
                      <View style={styles.itemIcons}>
                        <Feather
                          name={task.done ? 'check-square' : 'square'}
                          size={12}
                          color={task.done ? colors.emerald : colors.textSecondary}
                        />
                        <Text style={[styles.kindLabel, { color: colors.textSecondary }]}>
                          Task
                        </Text>
                      </View>
                    </View>
                    <Text
                      numberOfLines={2}
                      style={[
                        styles.itemBody,
                        {
                          color: task.done ? colors.textSecondary : colors.text,
                          textDecorationLine: task.done ? 'line-through' : 'none',
                        },
                      ]}
                    >
                      {task.title}
                    </Text>
                    {Boolean(task.detail) && (
                      <Text
                        numberOfLines={1}
                        style={[styles.itemDetail, { color: colors.textSecondary }]}
                      >
                        {task.detail}
                      </Text>
                    )}
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.three,
  },
  dialog: {
    width: '100%',
    maxHeight: '80%',
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
  },
  searchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: Spacing.two,
  },
  searchPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 9999,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    gap: Spacing.two,
  },
  input: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 4,
  },
  closeBtn: {
    marginLeft: Spacing.one,
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
  },
  resultsList: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  emptyText: {
    textAlign: 'center',
    paddingVertical: Spacing.five,
    fontSize: 13,
  },
  item: {
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  itemTime: {
    fontSize: 11,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  itemIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  iconTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  tagCount: {
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  kindLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  itemBody: {
    fontSize: 13,
    lineHeight: 18,
  },
  itemDetail: {
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
});
