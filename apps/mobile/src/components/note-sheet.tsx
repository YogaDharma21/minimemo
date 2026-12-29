import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Feather, FontAwesome } from '@expo/vector-icons';
import { Colors, MonoFont, Radii, Spacing } from '@/constants/theme';
import { DraftPhoto, Note, TabMode, Task } from '@/types';
import { compressMobileImage } from '@/lib/image';
import {
  formatShortDate,
  fromDateString,
  isValidDateString,
  isValidTimeString,
  nextDateString,
  toDateString,
} from '@/lib/date';
import { ConfirmDialog } from '@/components/confirm-dialog';

export type TaskDraft = {
  id: string | null;
  title: string;
  detail?: string;
  date: string;
  time?: string;
  done?: boolean;
};

type Props = {
  visible: boolean;
  editNote: Note | null;
  editTask: Task | null;
  tabMode: TabMode;
  cursor: Date;
  todayDateStr: string;
  onClose: () => void;
  onSaveNote: (
    body: string,
    draftPhotos: DraftPhoto[],
    editId: string | null
  ) => Promise<boolean | void>;
  onDeleteNote: (id: string) => Promise<boolean | void>;
  onSaveTask: (draft: TaskDraft) => Promise<boolean | void>;
  onDeleteTask: (id: string) => Promise<boolean | void>;
  onToggleStar?: (note: Note) => void;
  onRolloverTask?: (task: Task) => void;
};

const MONTHS_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

export function NoteSheet({
  visible,
  editNote,
  editTask,
  tabMode,
  cursor,
  todayDateStr,
  onClose,
  onSaveNote,
  onDeleteNote,
  onSaveTask,
  onDeleteTask,
  onToggleStar,
  onRolloverTask,
}: Props) {
  const colors = Colors.dark;

  const [isTask, setIsTask] = useState(false);
  const [body, setBody] = useState('');
  const [draftPhotos, setDraftPhotos] = useState<DraftPhoto[]>([]);

  const [taskTitle, setTaskTitle] = useState('');
  const [taskDetail, setTaskDetail] = useState('');
  const [taskDate, setTaskDate] = useState('');
  const [taskTime, setTaskTime] = useState('');
  const [taskDone, setTaskDone] = useState(false);

  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [calMonth, setCalMonth] = useState<Date>(() => new Date());
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [selectedHour, setSelectedHour] = useState('09');
  const [selectedMin, setSelectedMin] = useState('00');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [permissionDialog, setPermissionDialog] = useState<{
    visible: boolean;
    needsSettings: boolean;
    message: string;
  }>({
    visible: false,
    needsSettings: false,
    message: '',
  });

  const isEditing = Boolean(editNote || editTask);
  const canRollover = Boolean(
    editTask && !editTask.done && editTask.date <= todayDateStr && onRolloverTask
  );

  const hydratedNoteKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (visible && !editTask && editNote) {
      const nextKey = `${editNote._id}:${editNote.isLocked ? 'locked' : 'open'}`;
      if (hydratedNoteKeyRef.current === nextKey) {
        return;
      }
      hydratedNoteKeyRef.current = nextKey;
    } else {
      hydratedNoteKeyRef.current = null;
    }

    setError('');
    setDeleteConfirmOpen(false);
    setDeleting(false);
    setSaving(false);
    setDatePickerOpen(false);
    setTimePickerOpen(false);
    setPermissionDialog({ visible: false, needsSettings: false, message: '' });

    if (editTask) {
      setIsTask(true);
      setTaskTitle(editTask.title);
      setTaskDetail(editTask.detail ?? '');
      setTaskDate(editTask.date);
      setTaskTime(editTask.time ?? '');
      setTaskDone(editTask.done);
      setCalMonth(fromDateString(editTask.date));
      if (editTask.time && isValidTimeString(editTask.time)) {
        setSelectedHour(editTask.time.slice(0, 2));
        setSelectedMin(editTask.time.slice(3, 5));
      } else {
        setSelectedHour('09');
        setSelectedMin('00');
      }
      setBody('');
      setDraftPhotos([]);
      return;
    }

    if (editNote) {
      setIsTask(false);
      setBody(editNote.body);
      setDraftPhotos(
        editNote.photoIds.map((id, i) => ({
          kind: 'stored',
          storageId: id,
          url: editNote.photoUrls[i] ?? '',
        }))
      );
      setTaskTitle('');
      setTaskDetail('');
      setTaskDate(toDateString(cursor));
      setTaskTime('');
      setTaskDone(false);
      setCalMonth(new Date(cursor));
      return;
    }

    setIsTask(tabMode === 'tasks');
    setBody('');
    setDraftPhotos([]);
    setTaskTitle('');
    setTaskDetail('');
    const initDate = toDateString(cursor);
    setTaskDate(initDate);
    setCalMonth(new Date(cursor));
    setTaskTime('');
    setSelectedHour('09');
    setSelectedMin('00');
    setTaskDone(false);
  }, [editNote, editTask, tabMode, cursor, visible]);

  const calendarCells = useMemo(() => {
    const y = calMonth.getFullYear();
    const m = calMonth.getMonth();
    const firstDow = new Date(y, m, 1).getDay();
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const cells: Array<{ day: number | null; dateStr: string }> = [];
    for (let i = 0; i < firstDow; i++) {
      cells.push({ day: null, dateStr: '' });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        day: d,
        dateStr: toDateString(new Date(y, m, d)),
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ day: null, dateStr: '' });
    }
    return cells;
  }, [calMonth]);

  const onPickPhotos = async () => {
    setError('');
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        quality: 0.82,
      });
      if (!res.canceled && res.assets) {
        const added: DraftPhoto[] = await Promise.all(
          res.assets.map(async (a) => {
            const compressed = await compressMobileImage(a, 2048, 0.82);
            return {
              kind: 'new',
              uri: compressed.uri,
              mimeType: compressed.mimeType,
            };
          })
        );
        setDraftPhotos((prev) => [...prev, ...added]);
      }
    } catch (err: any) {
      setError(err?.message || 'Could not pick photos');
    }
  };

  const launchCamera = async () => {
    try {
      const res = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.82,
      });
      if (!res.canceled && res.assets) {
        const added: DraftPhoto[] = await Promise.all(
          res.assets.map(async (a) => {
            const compressed = await compressMobileImage(a, 2048, 0.82);
            return {
              kind: 'new',
              uri: compressed.uri,
              mimeType: compressed.mimeType,
            };
          })
        );
        setDraftPhotos((prev) => [...prev, ...added]);
      }
    } catch (err: any) {
      setError(err?.message || 'Could not capture photo');
    }
  };

  const onTakePhoto = async () => {
    setError('');
    try {
      let { status, canAskAgain } =
        await ImagePicker.getCameraPermissionsAsync();
      if (status !== 'granted' && canAskAgain) {
        const req = await ImagePicker.requestCameraPermissionsAsync();
        status = req.status;
        canAskAgain = req.canAskAgain;
      }

      if (status === 'granted') {
        await launchCamera();
        return;
      }

      if (!canAskAgain) {
        setPermissionDialog({
          visible: true,
          needsSettings: true,
          message:
            'Camera permission is disabled in system settings. Open settings to allow access.',
        });
      } else {
        setError('Camera access required.');
      }
    } catch (err: any) {
      setError(err?.message || 'Could not access camera');
    }
  };

  const handlePermissionConfirm = () => {
    const isSettings = permissionDialog.needsSettings;
    setPermissionDialog((prev) => ({ ...prev, visible: false }));
    if (isSettings) {
      void Linking.openSettings();
    }
  };

  const removePhoto = (index: number) => {
    setDraftPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (saving) return;

    if (isTask) {
      const trimmedTitle = taskTitle.trim();
      const trimmedDate = taskDate.trim();
      const trimmedTime = taskTime.trim();
      if (!trimmedTitle) {
        setError('Task title required.');
        return;
      }
      if (!isValidDateString(trimmedDate)) {
        setError('Select a date.');
        return;
      }
      if (trimmedTime && !isValidTimeString(trimmedTime)) {
        setError('Invalid time.');
        return;
      }

      setSaving(true);
      setError('');
      try {
        const ok = await onSaveTask({
          id: editTask ? editTask._id : null,
          title: trimmedTitle,
          detail: taskDetail.trim() || undefined,
          date: trimmedDate,
          time: trimmedTime || undefined,
          done: editTask ? taskDone : false,
        });
        if (ok !== false) {
          onClose();
        }
      } catch (err: any) {
        setError(err?.message || 'Could not save task');
      } finally {
        setSaving(false);
      }
      return;
    }

    const trimmed = body.trim();
    if (!trimmed && !draftPhotos.length) return;
    setSaving(true);
    setError('');
    try {
      const ok = await onSaveNote(
        trimmed,
        draftPhotos,
        editNote ? editNote._id : null
      );
      if (ok !== false) {
        onClose();
      }
    } catch (err: any) {
      setError(err?.message || 'Could not save note');
    } finally {
      setSaving(false);
    }
  };

  const executeDelete = async () => {
    if (deleting) return;
    const targetId = editTask?._id ?? editNote?._id;
    if (!targetId) return;

    setDeleting(true);
    setError('');
    try {
      const ok = editTask
        ? await onDeleteTask(targetId)
        : await onDeleteNote(targetId);
      if (ok !== false) {
        setDeleteConfirmOpen(false);
        onClose();
      } else {
        setDeleting(false);
      }
    } catch (err: any) {
      setError(
        err?.message ||
          (editTask ? 'Could not delete task' : 'Could not delete note')
      );
      setDeleting(false);
      setDeleteConfirmOpen(false);
    }
  };

  const tomorrowDateStr = nextDateString(todayDateStr);
  const dateDisplay =
    taskDate === todayDateStr
      ? 'Today'
      : taskDate === tomorrowDateStr
        ? 'Tomorrow'
        : isValidDateString(taskDate)
          ? formatShortDate(taskDate)
          : 'Date';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <TouchableOpacity
          style={[styles.backdrop, { backgroundColor: colors.backdrop }]}
          activeOpacity={1}
          onPress={onClose}
        />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.header}>
            {!isEditing ? (
              <TouchableOpacity
                style={styles.makeTaskToggle}
                onPress={() => {
                  setError('');
                  setDatePickerOpen(false);
                  setTimePickerOpen(false);
                  setIsTask((prev) => !prev);
                }}
                activeOpacity={0.75}
                accessibilityRole="switch"
                accessibilityState={{ checked: isTask }}
              >
                <View
                  style={[
                    styles.miniCheck,
                    {
                      borderColor: isTask
                        ? colors.signal
                        : colors.checkboxBorder,
                      backgroundColor: isTask ? colors.signalSoft : 'transparent',
                    },
                  ]}
                >
                  {isTask && (
                    <Feather name="check" size={11} color={colors.signal} />
                  )}
                </View>
                <Text
                  style={[
                    styles.makeTaskText,
                    { color: isTask ? colors.signal : colors.fgMuted },
                  ]}
                >
                  Make task
                </Text>
              </TouchableOpacity>
            ) : (
              <Text style={[styles.headerTitle, { color: colors.fgSubtle }]}>
                {editTask ? 'Task' : 'Note'}
              </Text>
            )}

            <View style={styles.headerRight}>
              {editNote && onToggleStar && (
                <TouchableOpacity
                  style={styles.headerIconBtn}
                  onPress={() => onToggleStar(editNote)}
                  accessibilityLabel={
                    editNote.important ? 'Remove star' : 'Star note'
                  }
                >
                  {editNote.important ? (
                    <FontAwesome name="star" size={16} color={colors.signal} />
                  ) : (
                    <Feather name="star" size={16} color={colors.fgMuted} />
                  )}
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={styles.headerIconBtn}
                onPress={onClose}
                accessibilityLabel="Close composer"
              >
                <Feather name="x" size={18} color={colors.fgMuted} />
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView
            style={styles.scrollBody}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {!isTask ? (
              <>
                <TextInput
                  style={[styles.noteInput, { color: colors.fg }]}
                  placeholder="type a thought..."
                  placeholderTextColor={colors.fgGhost}
                  multiline
                  autoFocus={!isEditing}
                  value={body}
                  onChangeText={setBody}
                  textAlignVertical="top"
                />

                {draftPhotos.length > 0 && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.photoList}
                  >
                    {draftPhotos.map((p, i) => (
                      <View key={i} style={styles.photoThumb}>
                        <Image
                          source={{ uri: p.kind === 'stored' ? p.url : p.uri }}
                          style={styles.thumbImage}
                        />
                        <TouchableOpacity
                          style={[
                            styles.removePhoto,
                            { backgroundColor: colors.bgWell },
                          ]}
                          onPress={() => removePhoto(i)}
                          hitSlop={8}
                        >
                          <Feather name="x" size={12} color={colors.fg} />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </ScrollView>
                )}

                <View style={styles.toolRow}>
                  <TouchableOpacity
                    style={styles.toolButton}
                    onPress={onPickPhotos}
                    activeOpacity={0.7}
                  >
                    <Feather name="image" size={16} color={colors.fgMuted} />
                    <Text style={[styles.toolText, { color: colors.fgMuted }]}>
                      Add photo
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.toolButton}
                    onPress={onTakePhoto}
                    activeOpacity={0.7}
                  >
                    <Feather name="camera" size={16} color={colors.fgMuted} />
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <View style={styles.taskForm}>
                <TextInput
                  style={[styles.taskTitleInput, { color: colors.fg }]}
                  placeholder="Task title"
                  placeholderTextColor={colors.fgGhost}
                  autoFocus={!isEditing}
                  value={taskTitle}
                  onChangeText={setTaskTitle}
                />

                <TextInput
                  style={[styles.taskDetailInput, { color: colors.fgMuted }]}
                  placeholder="Optional detail"
                  placeholderTextColor={colors.fgGhost}
                  multiline
                  value={taskDetail}
                  onChangeText={setTaskDetail}
                  textAlignVertical="top"
                />

                <View style={styles.pickerTriggers}>
                  <TouchableOpacity
                    style={[
                      styles.pickerBtn,
                      {
                        backgroundColor: datePickerOpen
                          ? colors.active
                          : colors.surface,
                      },
                    ]}
                    onPress={() => {
                      setTimePickerOpen(false);
                      setDatePickerOpen((prev) => !prev);
                    }}
                    activeOpacity={0.75}
                  >
                    <Feather
                      name="calendar"
                      size={14}
                      color={datePickerOpen ? colors.signal : colors.fgMuted}
                    />
                    <Text
                      style={[
                        styles.pickerBtnText,
                        { color: datePickerOpen ? colors.signal : colors.fg },
                      ]}
                    >
                      {dateDisplay}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.pickerBtn,
                      {
                        backgroundColor: timePickerOpen
                          ? colors.active
                          : colors.surface,
                      },
                    ]}
                    onPress={() => {
                      setDatePickerOpen(false);
                      setTimePickerOpen((prev) => !prev);
                    }}
                    activeOpacity={0.75}
                  >
                    <Feather
                      name="clock"
                      size={14}
                      color={
                        timePickerOpen || taskTime
                          ? colors.signal
                          : colors.fgMuted
                      }
                    />
                    <Text
                      style={[
                        styles.pickerBtnText,
                        {
                          color:
                            timePickerOpen || taskTime
                              ? colors.signal
                              : colors.fgMuted,
                        },
                      ]}
                    >
                      {taskTime || 'Time'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {datePickerOpen && (
                  <View
                    style={[
                      styles.inlinePicker,
                      {
                        backgroundColor: colors.bgWell,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View style={styles.calQuickRow}>
                      <TouchableOpacity
                        style={styles.calQuickBtn}
                        onPress={() => {
                          setTaskDate(todayDateStr);
                          setCalMonth(fromDateString(todayDateStr));
                          setDatePickerOpen(false);
                        }}
                      >
                        <Text style={[styles.calQuickText, { color: colors.signal }]}>
                          Today
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.calQuickBtn}
                        onPress={() => {
                          setTaskDate(tomorrowDateStr);
                          setCalMonth(fromDateString(tomorrowDateStr));
                          setDatePickerOpen(false);
                        }}
                      >
                        <Text style={[styles.calQuickText, { color: colors.fgMuted }]}>
                          Tomorrow
                        </Text>
                      </TouchableOpacity>
                    </View>

                    <View style={styles.calHeader}>
                      <TouchableOpacity
                        style={styles.calNavBtn}
                        onPress={() =>
                          setCalMonth(
                            (m) => new Date(m.getFullYear(), m.getMonth() - 1, 1)
                          )
                        }
                      >
                        <Feather
                          name="chevron-left"
                          size={16}
                          color={colors.fgMuted}
                        />
                      </TouchableOpacity>
                      <Text style={[styles.calMonthTitle, { color: colors.fg }]}>
                        {`${MONTHS_FULL[calMonth.getMonth()]} ${calMonth.getFullYear()}`}
                      </Text>
                      <TouchableOpacity
                        style={styles.calNavBtn}
                        onPress={() =>
                          setCalMonth(
                            (m) => new Date(m.getFullYear(), m.getMonth() + 1, 1)
                          )
                        }
                      >
                        <Feather
                          name="chevron-right"
                          size={16}
                          color={colors.fgMuted}
                        />
                      </TouchableOpacity>
                    </View>

                    <View style={styles.calWeekRow}>
                      {WEEKDAYS.map((wd, idx) => (
                        <Text
                          key={`${wd}-${idx}`}
                          style={[styles.calWeekday, { color: colors.fgSubtle }]}
                        >
                          {wd}
                        </Text>
                      ))}
                    </View>

                    <View style={styles.calGrid}>
                      {calendarCells.map((cell, idx) => {
                        if (cell.day === null) {
                          return <View key={idx} style={styles.calCell} />;
                        }
                        const selected = cell.dateStr === taskDate;
                        const isTodayCell = cell.dateStr === todayDateStr;
                        return (
                          <TouchableOpacity
                            key={cell.dateStr}
                            style={[
                              styles.calCell,
                              selected && {
                                backgroundColor: colors.stone,
                                borderRadius: Radii.control,
                              },
                            ]}
                            onPress={() => {
                              setTaskDate(cell.dateStr);
                              setDatePickerOpen(false);
                            }}
                          >
                            <Text
                              style={[
                                styles.calDayText,
                                {
                                  color: selected
                                    ? colors.stoneFg
                                    : isTodayCell
                                      ? colors.signal
                                      : colors.fg,
                                },
                              ]}
                            >
                              {cell.day}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                )}

                {timePickerOpen && (
                  <View
                    style={[
                      styles.inlinePicker,
                      {
                        backgroundColor: colors.bgWell,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View style={styles.timeHeaderRow}>
                      <Text style={[styles.timeLabel, { color: colors.fgSubtle }]}>
                        Hour
                      </Text>
                      {Boolean(taskTime) && (
                        <TouchableOpacity
                          style={styles.clearTimeBtn}
                          onPress={() => {
                            setTaskTime('');
                            setTimePickerOpen(false);
                          }}
                        >
                          <Text style={[styles.clearTimeText, { color: colors.fgMuted }]}>
                            Clear
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.timeStrip}
                    >
                      {HOURS.map((h) => {
                        const active = h === selectedHour && Boolean(taskTime);
                        return (
                          <TouchableOpacity
                            key={h}
                            style={[
                              styles.timeChip,
                              active && { backgroundColor: colors.signalSoft },
                            ]}
                            onPress={() => {
                              setSelectedHour(h);
                              setTaskTime(`${h}:${selectedMin}`);
                            }}
                          >
                            <Text
                              style={[
                                styles.timeChipText,
                                { color: active ? colors.signal : colors.fg },
                              ]}
                            >
                              {h}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>

                    <Text
                      style={[
                        styles.timeLabel,
                        { color: colors.fgSubtle, marginTop: Spacing.two },
                      ]}
                    >
                      Minute
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.timeStrip}
                    >
                      {MINUTES.map((m) => {
                        const active = m === selectedMin && Boolean(taskTime);
                        return (
                          <TouchableOpacity
                            key={m}
                            style={[
                              styles.timeChip,
                              active && { backgroundColor: colors.signalSoft },
                            ]}
                            onPress={() => {
                              setSelectedMin(m);
                              setTaskTime(`${selectedHour}:${m}`);
                            }}
                          >
                            <Text
                              style={[
                                styles.timeChipText,
                                { color: active ? colors.signal : colors.fg },
                              ]}
                            >
                              {m}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                )}

                {Boolean(editTask) && (
                  <View style={styles.editTaskMeta}>
                    <TouchableOpacity
                      style={styles.doneToggleRow}
                      onPress={() => setTaskDone((prev) => !prev)}
                      activeOpacity={0.7}
                    >
                      <View
                        style={[
                          styles.doneCheck,
                          {
                            borderColor: taskDone
                              ? colors.ok
                              : colors.checkboxBorder,
                            backgroundColor: taskDone ? colors.ok : 'transparent',
                          },
                        ]}
                      >
                        {taskDone && (
                          <Feather
                            name="check"
                            size={12}
                            color={colors.signalFg}
                          />
                        )}
                      </View>
                      <Text style={[styles.doneToggleText, { color: colors.fg }]}>
                        {taskDone ? 'Done' : 'Mark done'}
                      </Text>
                    </TouchableOpacity>

                    {canRollover && editTask && (
                      <TouchableOpacity
                        style={styles.rolloverBtn}
                        onPress={() => {
                          onRolloverTask?.(editTask);
                          onClose();
                        }}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[styles.rolloverText, { color: colors.signal }]}
                        >
                          Move to tomorrow
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </View>
            )}
          </ScrollView>

          {Boolean(error) && (
            <Text style={[styles.errorText, { color: colors.err }]}>
              {error}
            </Text>
          )}

          {deleteConfirmOpen ? (
            <View
              style={[
                styles.inlineDeleteBar,
                { borderTopColor: colors.borderSubtle },
              ]}
            >
              <Text style={[styles.deletePrompt, { color: colors.fgMuted }]}>
                {editTask ? 'Delete this task?' : 'Delete this note?'}
              </Text>
              <View style={styles.deleteActions}>
                <TouchableOpacity
                  style={styles.inlineCancelBtn}
                  onPress={() => setDeleteConfirmOpen(false)}
                  disabled={deleting}
                >
                  <Text style={[styles.inlineCancelText, { color: colors.fgMuted }]}>
                    Cancel
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.inlineConfirmBtn,
                    { backgroundColor: colors.err },
                  ]}
                  onPress={executeDelete}
                  disabled={deleting}
                >
                  <Text
                    style={[
                      styles.inlineConfirmText,
                      { color: colors.signalFg },
                    ]}
                  >
                    Delete
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View
              style={[
                styles.footerBar,
                { borderTopColor: colors.borderSubtle },
              ]}
            >
              {isEditing ? (
                <TouchableOpacity
                  style={styles.deleteLinkBtn}
                  onPress={() => setDeleteConfirmOpen(true)}
                  disabled={deleting}
                >
                  <Text style={[styles.deleteLinkText, { color: colors.err }]}>
                    Delete
                  </Text>
                </TouchableOpacity>
              ) : (
                <View />
              )}

              <TouchableOpacity
                style={[styles.saveButton, { backgroundColor: colors.stone }]}
                onPress={handleSave}
                disabled={saving}
                activeOpacity={0.82}
              >
                {saving ? (
                  <ActivityIndicator color={colors.stoneFg} size="small" />
                ) : (
                  <Text style={[styles.saveText, { color: colors.stoneFg }]}>
                    Save
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>

        <ConfirmDialog
          visible={permissionDialog.visible}
          useModal={false}
          title="Camera permission"
          message={permissionDialog.message}
          confirmText={permissionDialog.needsSettings ? 'Open Settings' : 'OK'}
          cancelText="Cancel"
          onCancel={() =>
            setPermissionDialog((prev) => ({ ...prev, visible: false }))
          }
          onConfirm={handlePermissionConfirm}
        />
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: Radii.overlay,
    borderTopRightRadius: Radii.overlay,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.four,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 44,
    marginBottom: Spacing.one,
  },
  headerTitle: {
    fontFamily: MonoFont,
    fontSize: 12,
  },
  makeTaskToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    gap: 8,
    paddingRight: Spacing.two,
  },
  miniCheck: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  makeTaskText: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerIconBtn: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollBody: {
    flexGrow: 0,
  },
  noteInput: {
    minHeight: 136,
    fontSize: 15.5,
    lineHeight: 24,
    paddingVertical: Spacing.two,
  },
  photoList: {
    marginTop: Spacing.two,
    marginBottom: Spacing.one,
  },
  photoThumb: {
    width: 68,
    height: 68,
    borderRadius: Radii.card,
    marginRight: Spacing.two,
    overflow: 'hidden',
    position: 'relative',
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  removePhoto: {
    position: 'absolute',
    top: 4,
    right: 4,
    borderRadius: Radii.circle,
    width: 22,
    height: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  toolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  toolButton: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingRight: Spacing.two,
    gap: 6,
  },
  toolText: {
    fontSize: 13,
    fontWeight: '500',
  },
  taskForm: {
    gap: Spacing.two,
    paddingVertical: Spacing.one,
  },
  taskTitleInput: {
    minHeight: 44,
    fontSize: 16,
    fontWeight: '500',
    paddingVertical: 6,
  },
  taskDetailInput: {
    minHeight: 68,
    fontSize: 14,
    lineHeight: 20,
    paddingVertical: 4,
  },
  pickerTriggers: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  pickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: Radii.control,
    gap: 8,
  },
  pickerBtnText: {
    fontFamily: MonoFont,
    fontVariant: ['tabular-nums'],
    fontSize: 12.5,
  },
  inlinePicker: {
    borderRadius: Radii.card,
    borderWidth: 1,
    padding: Spacing.three,
    marginTop: Spacing.one,
  },
  calQuickRow: {
    flexDirection: 'row',
    gap: Spacing.three,
    marginBottom: Spacing.two,
  },
  calQuickBtn: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  calQuickText: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  calHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.two,
  },
  calNavBtn: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  calMonthTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  calWeekRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  calWeekday: {
    flex: 1,
    textAlign: 'center',
    fontFamily: MonoFont,
    fontSize: 10,
  },
  calGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calCell: {
    width: '14.2857%',
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  calDayText: {
    fontFamily: MonoFont,
    fontVariant: ['tabular-nums'],
    fontSize: 12.5,
  },
  timeHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  timeLabel: {
    fontFamily: MonoFont,
    fontSize: 11,
  },
  clearTimeBtn: {
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  clearTimeText: {
    fontSize: 12,
  },
  timeStrip: {
    gap: 6,
    paddingVertical: 4,
  },
  timeChip: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: Radii.control,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  timeChipText: {
    fontFamily: MonoFont,
    fontVariant: ['tabular-nums'],
    fontSize: 12.5,
  },
  editTaskMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.one,
  },
  doneToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    gap: 8,
  },
  doneCheck: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  doneToggleText: {
    fontSize: 13.5,
  },
  rolloverBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingLeft: Spacing.two,
  },
  rolloverText: {
    fontSize: 13,
    fontWeight: '500',
  },
  errorText: {
    fontSize: 12.5,
    marginTop: Spacing.two,
  },
  footerBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: Spacing.three,
    paddingTop: Spacing.two,
  },
  deleteLinkBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingRight: Spacing.three,
  },
  deleteLinkText: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  saveButton: {
    minHeight: 44,
    minWidth: 88,
    paddingHorizontal: Spacing.four,
    borderRadius: Radii.control,
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveText: {
    fontSize: 14,
    fontWeight: '600',
  },
  inlineDeleteBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: Spacing.three,
    paddingTop: Spacing.two,
    gap: Spacing.two,
  },
  deletePrompt: {
    fontSize: 13.5,
    flex: 1,
  },
  deleteActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  inlineCancelBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  inlineCancelText: {
    fontSize: 13.5,
  },
  inlineConfirmBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: Radii.control,
    justifyContent: 'center',
    alignItems: 'center',
  },
  inlineConfirmText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
});
