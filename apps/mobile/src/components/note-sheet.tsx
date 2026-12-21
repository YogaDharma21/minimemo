import React, { useState, useEffect } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ScrollView,
  Image,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Linking,
  useColorScheme,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Feather } from '@expo/vector-icons';
import { Colors, Spacing } from '@/constants/theme';
import { DraftPhoto, Note, TabMode, Task } from '@/types';
import { compressMobileImage } from '@/lib/image';
import {
  isValidDateString,
  isValidTimeString,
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

type SheetMode = 'note' | 'task';

type Props = {
  visible: boolean;
  editNote: Note | null;
  editTask: Task | null;
  tabMode: TabMode;
  cursor: Date;
  onClose: () => void;
  onSaveNote: (
    body: string,
    draftPhotos: DraftPhoto[],
    editId: string | null
  ) => Promise<boolean | void>;
  onDeleteNote: (id: string) => Promise<boolean | void>;
  onSaveTask: (draft: TaskDraft) => Promise<boolean | void>;
  onDeleteTask: (id: string) => Promise<boolean | void>;
};

export function NoteSheet({
  visible,
  editNote,
  editTask,
  tabMode,
  cursor,
  onClose,
  onSaveNote,
  onDeleteNote,
  onSaveTask,
  onDeleteTask,
}: Props) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'light' ? 'light' : 'dark'];

  const [mode, setMode] = useState<SheetMode>('note');
  const [body, setBody] = useState('');
  const [draftPhotos, setDraftPhotos] = useState<DraftPhoto[]>([]);

  const [taskTitle, setTaskTitle] = useState('');
  const [taskDetail, setTaskDetail] = useState('');
  const [taskDate, setTaskDate] = useState('');
  const [taskTime, setTaskTime] = useState('');
  const [taskDone, setTaskDone] = useState(false);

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

  useEffect(() => {
    setError('');
    setDeleteConfirmOpen(false);
    setDeleting(false);
    setSaving(false);
    setPermissionDialog({ visible: false, needsSettings: false, message: '' });

    if (editTask) {
      setMode('task');
      setTaskTitle(editTask.title);
      setTaskDetail(editTask.detail ?? '');
      setTaskDate(editTask.date);
      setTaskTime(editTask.time ?? '');
      setTaskDone(editTask.done);
      setBody('');
      setDraftPhotos([]);
      return;
    }

    if (editNote) {
      setMode('note');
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
      return;
    }

    setMode(tabMode === 'tasks' ? 'task' : 'note');
    setBody('');
    setDraftPhotos([]);
    setTaskTitle('');
    setTaskDetail('');
    setTaskDate(toDateString(cursor));
    setTaskTime('');
    setTaskDone(false);
  }, [editNote, editTask, tabMode, cursor, visible]);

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
      let { status, canAskAgain } = await ImagePicker.getCameraPermissionsAsync();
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
            'Camera permission is disabled in system settings. Open settings to grant permission.',
        });
      } else {
        setError('Camera access is required to take photos.');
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

    if (mode === 'task') {
      const trimmedTitle = taskTitle.trim();
      const trimmedDate = taskDate.trim();
      const trimmedTime = taskTime.trim();
      if (!trimmedTitle) {
        setError('Title is required');
        return;
      }
      if (!isValidDateString(trimmedDate)) {
        setError('Use YYYY-MM-DD for date');
        return;
      }
      if (trimmedTime && !isValidTimeString(trimmedTime)) {
        setError('Use HH:MM for time');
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
      const ok = await onSaveNote(trimmed, draftPhotos, editNote ? editNote._id : null);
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
      }
    } catch (err: any) {
      setError(
        err?.message || (editTask ? 'Could not delete task' : 'Could not delete note')
      );
      setDeleting(false);
      setDeleteConfirmOpen(false);
    }
  };

  const sheetTitle = editTask
    ? 'Edit task'
    : editNote
      ? 'Edit note'
      : mode === 'task'
        ? 'New task'
        : 'New note';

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
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.card,
              borderTopColor: colors.border,
            },
          ]}
        >
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.textSecondary }]}>
              {sheetTitle}
            </Text>
            <TouchableOpacity onPress={onClose} hitSlop={8}>
              <Feather name="x" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {!isEditing && (
            <View
              style={[
                styles.modeSwitch,
                {
                  backgroundColor: colors.backgroundElement,
                  borderColor: colors.border,
                },
              ]}
            >
              {(['note', 'task'] as const).map((item) => {
                const active = mode === item;
                return (
                  <TouchableOpacity
                    key={item}
                    onPress={() => {
                      setError('');
                      setMode(item);
                    }}
                    style={[
                      styles.modeOption,
                      active && { backgroundColor: colors.primary },
                    ]}
                  >
                    <Text
                      style={[
                        styles.modeLabel,
                        {
                          color: active
                            ? colors.primaryForeground
                            : colors.textSecondary,
                        },
                      ]}
                    >
                      {item === 'note' ? 'Note' : 'Task'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {mode === 'note' ? (
            <>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.backgroundElement,
                    color: colors.text,
                    borderColor: colors.border,
                  },
                ]}
                placeholder="type a note"
                placeholderTextColor={colors.textSecondary}
                multiline
                numberOfLines={4}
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
                        style={styles.removePhoto}
                        onPress={() => removePhoto(i)}
                        hitSlop={6}
                      >
                        <Feather name="x" size={12} color="#fff" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>
              )}

              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={onTakePhoto}
                >
                  <Feather name="camera" size={16} color={colors.textSecondary} />
                  <Text style={[styles.actionButtonText, { color: colors.textSecondary }]}>
                    Camera
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={onPickPhotos}
                >
                  <Feather name="image" size={16} color={colors.textSecondary} />
                  <Text style={[styles.actionButtonText, { color: colors.textSecondary }]}>
                    {draftPhotos.length ? `${draftPhotos.length} photos` : 'Photos'}
                  </Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <View style={styles.taskForm}>
              <TextInput
                style={[
                  styles.singleInput,
                  {
                    backgroundColor: colors.backgroundElement,
                    color: colors.text,
                    borderColor: colors.border,
                  },
                ]}
                placeholder="Task title"
                placeholderTextColor={colors.textSecondary}
                value={taskTitle}
                onChangeText={setTaskTitle}
              />

              <TextInput
                style={[
                  styles.detailInput,
                  {
                    backgroundColor: colors.backgroundElement,
                    color: colors.text,
                    borderColor: colors.border,
                  },
                ]}
                placeholder="Details (optional)"
                placeholderTextColor={colors.textSecondary}
                multiline
                numberOfLines={3}
                value={taskDetail}
                onChangeText={setTaskDetail}
                textAlignVertical="top"
              />

              <View style={styles.dateTimeRow}>
                <View style={styles.dateTimeField}>
                  <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                    Date
                  </Text>
                  <TextInput
                    style={[
                      styles.singleInput,
                      styles.tabularInput,
                      {
                        backgroundColor: colors.backgroundElement,
                        color: colors.text,
                        borderColor: colors.border,
                      },
                    ]}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={colors.textSecondary}
                    value={taskDate}
                    onChangeText={setTaskDate}
                    keyboardType="numbers-and-punctuation"
                    maxLength={10}
                  />
                </View>

                <View style={styles.dateTimeField}>
                  <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                    Time
                  </Text>
                  <TextInput
                    style={[
                      styles.singleInput,
                      styles.tabularInput,
                      {
                        backgroundColor: colors.backgroundElement,
                        color: colors.text,
                        borderColor: colors.border,
                      },
                    ]}
                    placeholder="HH:MM"
                    placeholderTextColor={colors.textSecondary}
                    value={taskTime}
                    onChangeText={setTaskTime}
                    keyboardType="numbers-and-punctuation"
                    maxLength={5}
                  />
                </View>
              </View>

              {Boolean(editTask) && (
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => setTaskDone((prev) => !prev)}
                  style={[
                    styles.doneToggleRow,
                    {
                      backgroundColor: colors.backgroundElement,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.checkbox,
                      {
                        borderColor: colors.emerald,
                        backgroundColor: taskDone ? colors.emerald : 'transparent',
                      },
                    ]}
                  >
                    {taskDone && (
                      <Feather
                        name="check"
                        size={12}
                        color={colors.primaryForeground}
                      />
                    )}
                  </View>
                  <Text style={[styles.doneToggleText, { color: colors.text }]}>
                    {taskDone ? 'Completed' : 'Mark as done'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {Boolean(error) && (
            <View
              style={[
                styles.errorBox,
                {
                  borderColor: colors.destructive,
                  backgroundColor: colors.surfaceInset,
                },
              ]}
            >
              <Text style={[styles.errorText, { color: colors.destructive }]}>
                {error}
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={[styles.saveButton, { backgroundColor: colors.primary }]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color={colors.primaryForeground} size="small" />
            ) : (
              <Text style={[styles.saveText, { color: colors.primaryForeground }]}>
                Save
              </Text>
            )}
          </TouchableOpacity>

          {isEditing && (
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={() => setDeleteConfirmOpen(true)}
              disabled={deleting}
            >
              <Text style={[styles.deleteText, { color: colors.destructive }]}>
                {editTask ? 'Delete task' : 'Delete note'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <ConfirmDialog
          visible={permissionDialog.visible}
          useModal={false}
          title="Camera permission"
          message={permissionDialog.message}
          confirmText={permissionDialog.needsSettings ? 'Open Settings' : 'Continue'}
          cancelText="Cancel"
          onCancel={() =>
            setPermissionDialog((prev) => ({ ...prev, visible: false }))
          }
          onConfirm={handlePermissionConfirm}
        />

        <ConfirmDialog
          visible={deleteConfirmOpen}
          useModal={false}
          title={editTask ? 'Delete task' : 'Delete note'}
          message={
            editTask
              ? 'Are you sure you want to delete this task?'
              : 'Are you sure you want to delete this note?'
          }
          confirmText="Delete"
          cancelText="Cancel"
          isDestructive
          onCancel={() => setDeleteConfirmOpen(false)}
          onConfirm={executeDelete}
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
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    padding: Spacing.four,
    paddingBottom: Spacing.five,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.two,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
  },
  modeSwitch: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: Spacing.three,
  },
  modeOption: {
    flex: 1,
    height: 32,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modeLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    minHeight: 100,
    borderRadius: 12,
    borderWidth: 1,
    padding: Spacing.three,
    fontSize: 15,
  },
  taskForm: {
    gap: Spacing.two,
  },
  singleInput: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    fontSize: 15,
  },
  tabularInput: {
    fontVariant: ['tabular-nums'],
  },
  detailInput: {
    minHeight: 76,
    borderRadius: 12,
    borderWidth: 1,
    padding: Spacing.three,
    fontSize: 14,
  },
  dateTimeRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  dateTimeField: {
    flex: 1,
    gap: 4,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '600',
    paddingLeft: 2,
  },
  doneToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    height: 42,
    paddingHorizontal: Spacing.three,
    borderRadius: 12,
    borderWidth: 1,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  doneToggleText: {
    fontSize: 14,
    fontWeight: '500',
  },
  photoList: {
    marginTop: Spacing.two,
    flexDirection: 'row',
  },
  photoThumb: {
    width: 60,
    height: 60,
    borderRadius: 16,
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
    top: 2,
    right: 2,
    backgroundColor: 'rgba(0,0,0,0.65)',
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    marginTop: Spacing.two,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  actionButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 12,
    borderWidth: 1,
    gap: Spacing.two,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
  },
  saveButton: {
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: Spacing.three,
  },
  saveText: {
    fontSize: 14,
    fontWeight: '600',
  },
  deleteButton: {
    marginTop: Spacing.two,
    alignItems: 'center',
    paddingVertical: Spacing.one,
  },
  deleteText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
