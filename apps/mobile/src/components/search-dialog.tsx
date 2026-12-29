import React, { useMemo, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, FontAwesome } from '@expo/vector-icons';
import { Colors, MonoFont, Radii, Spacing } from '@/constants/theme';
import { Note, Task } from '@/types';
import { formatShortDate, fromDateString, parseTaskHour } from '@/lib/date';

type Props = {
  visible: boolean;
  notes: Note[];
  tasks: Task[];
  unlocked: boolean;
  onClose: () => void;
  onSelectNote: (note: Note) => void;
  onSelectTask: (task: Task) => void;
};

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function renderHighlighted(text: string, query: string, baseColor: string) {
  const colors = Colors.dark;
  const q = query.trim();
  if (!q) return <Text style={{ color: baseColor }}>{text}</Text>;

  const lowerText = text.toLowerCase();
  const lowerQ = q.toLowerCase();
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  let key = 0;

  while (cursor < text.length) {
    const idx = lowerText.indexOf(lowerQ, cursor);
    if (idx === -1) {
      parts.push(
        <Text key={key++} style={{ color: baseColor }}>
          {text.slice(cursor)}
        </Text>
      );
      break;
    }
    if (idx > cursor) {
      parts.push(
        <Text key={key++} style={{ color: baseColor }}>
          {text.slice(cursor, idx)}
        </Text>
      );
    }
    parts.push(
      <Text
        key={key++}
        style={{ backgroundColor: colors.signalSoft, color: colors.fg }}
      >
        {text.slice(idx, idx + q.length)}
      </Text>
    );
    cursor = idx + q.length;
  }
  return parts;
}

export function SearchDialog({
  visible,
  notes,
  tasks,
  unlocked,
  onClose,
  onSelectNote,
  onSelectTask,
}: Props) {
  const colors = Colors.dark;
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);

  const { taskMatches, noteMatches } = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return { taskMatches: [] as Task[], noteMatches: [] as Note[] };
    }

    const matchedTasks = tasks
      .filter((t) => {
        if (t.title.toLowerCase().includes(q)) return true;
        return Boolean(t.detail?.toLowerCase().includes(q));
      })
      .sort((a, b) => {
        const aHour = parseTaskHour(a.time);
        const bHour = parseTaskHour(b.time);
        const aAt = fromDateString(a.date).getTime() + (aHour ?? 0) * 3600000;
        const bAt = fromDateString(b.date).getTime() + (bHour ?? 0) * 3600000;
        return bAt - aAt;
      });

    const matchedNotes = notes
      .filter((n) => {
        if (n.isLocked || (n.important && !unlocked)) return false;
        return n.body.toLowerCase().includes(q);
      })
      .sort((a, b) => b.createdAt - a.createdAt);

    return { taskMatches: matchedTasks, noteMatches: matchedNotes };
  }, [notes, tasks, unlocked, query]);

  const hasQuery = Boolean(query.trim());
  const totalCount = taskMatches.length + noteMatches.length;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
    >
      <View style={[styles.backdrop, { backgroundColor: colors.backdrop }]}>
        <SafeAreaView style={styles.safeWrap} edges={['top', 'left', 'right']}>
          <View
            style={[
              styles.dialog,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.searchRow,
                { borderBottomColor: focused ? colors.signal : colors.border },
              ]}
            >
              <Feather name="search" size={16} color={colors.fgSubtle} />
              <TextInput
                style={[styles.input, { color: colors.fg }]}
                placeholder="Search"
                placeholderTextColor={colors.fgGhost}
                autoFocus
                value={query}
                onChangeText={setQuery}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
              />
              {Boolean(query) && (
                <TouchableOpacity
                  style={styles.iconHit}
                  onPress={() => setQuery('')}
                  accessibilityLabel="Clear search"
                >
                  <Feather name="x" size={16} color={colors.fgSubtle} />
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={styles.iconHit}
                onPress={onClose}
                accessibilityLabel="Close search"
              >
                <Text style={[styles.closeText, { color: colors.fgMuted }]}>
                  Done
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.results}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {!hasQuery ? (
                <Text style={[styles.emptyText, { color: colors.fgSubtle }]}>
                  Search notes and tasks.
                </Text>
              ) : totalCount === 0 ? (
                <Text style={[styles.emptyText, { color: colors.fgMuted }]}>
                  No matches
                </Text>
              ) : (
                <>
                  {taskMatches.length > 0 && (
                    <View style={styles.group}>
                      <Text style={[styles.groupLabel, { color: colors.fgSubtle }]}>
                        Tasks
                      </Text>
                      {taskMatches.map((task) => {
                        const year = task.date.slice(0, 4);
                        const dateLabel = `${formatShortDate(task.date)}, ${year}${task.time ? `  ${task.time}` : ''}`;
                        return (
                          <TouchableOpacity
                            key={`task-${task._id}`}
                            style={[
                              styles.item,
                              { borderBottomColor: colors.borderSubtle },
                            ]}
                            onPress={() => onSelectTask(task)}
                          >
                            <View style={styles.itemMetaRow}>
                              <Text
                                style={[
                                  styles.itemDate,
                                  { color: colors.fgSubtle },
                                ]}
                              >
                                {dateLabel}
                              </Text>
                              {task.done && (
                                <Feather
                                  name="check"
                                  size={12}
                                  color={colors.ok}
                                />
                              )}
                            </View>
                            <Text
                              numberOfLines={2}
                              style={[
                                styles.itemBody,
                                task.done && styles.doneText,
                              ]}
                            >
                              {renderHighlighted(
                                task.title,
                                query,
                                task.done ? colors.fgSubtle : colors.fg
                              )}
                            </Text>
                            {Boolean(task.detail) && (
                              <Text
                                numberOfLines={1}
                                style={styles.itemDetail}
                              >
                                {renderHighlighted(
                                  task.detail ?? '',
                                  query,
                                  colors.fgMuted
                                )}
                              </Text>
                            )}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}

                  {noteMatches.length > 0 && (
                    <View style={styles.group}>
                      <Text style={[styles.groupLabel, { color: colors.fgSubtle }]}>
                        Notes
                      </Text>
                      {noteMatches.map((note) => {
                        const d = new Date(note.createdAt);
                        const hh = String(d.getHours()).padStart(2, '0');
                        const mm = String(d.getMinutes()).padStart(2, '0');
                        const timeStr = `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}  ${hh}:${mm}`;
                        return (
                          <TouchableOpacity
                            key={`note-${note._id}`}
                            style={[
                              styles.item,
                              { borderBottomColor: colors.borderSubtle },
                            ]}
                            onPress={() => onSelectNote(note)}
                          >
                            <View style={styles.itemMetaRow}>
                              <Text
                                style={[
                                  styles.itemDate,
                                  { color: colors.fgSubtle },
                                ]}
                              >
                                {timeStr}
                              </Text>
                              <View style={styles.itemIcons}>
                                {note.photoIds.length > 0 && (
                                  <Feather
                                    name="image"
                                    size={12}
                                    color={colors.fgSubtle}
                                  />
                                )}
                                {note.important && (
                                  <FontAwesome
                                    name="star"
                                    size={12}
                                    color={colors.signal}
                                  />
                                )}
                              </View>
                            </View>
                            <Text numberOfLines={2} style={styles.itemBody}>
                              {renderHighlighted(
                                note.body.replace(/\s+/g, ' ').trim() || 'Photo',
                                query,
                                colors.fg
                              )}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </>
              )}
            </ScrollView>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    paddingHorizontal: Spacing.three,
  },
  safeWrap: {
    flex: 1,
    paddingTop: Spacing.two,
  },
  dialog: {
    width: '100%',
    maxHeight: '78%',
    borderRadius: Radii.overlay,
    borderWidth: 1,
    overflow: 'hidden',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingLeft: Spacing.three,
    paddingRight: Spacing.one,
    borderBottomWidth: 1,
    gap: Spacing.two,
  },
  input: {
    flex: 1,
    minHeight: 44,
    fontSize: 15,
  },
  iconHit: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeText: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  results: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
  },
  emptyText: {
    textAlign: 'center',
    paddingVertical: Spacing.five,
    fontSize: 13.5,
  },
  group: {
    paddingTop: Spacing.three,
  },
  groupLabel: {
    fontFamily: MonoFont,
    fontSize: 11,
    marginBottom: Spacing.one,
  },
  item: {
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 3,
  },
  itemMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemDate: {
    fontFamily: MonoFont,
    fontVariant: ['tabular-nums'],
    fontSize: 11,
  },
  itemIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  itemBody: {
    fontSize: 14,
    lineHeight: 20,
  },
  doneText: {
    textDecorationLine: 'line-through',
  },
  itemDetail: {
    fontSize: 12.5,
    lineHeight: 18,
  },
});
