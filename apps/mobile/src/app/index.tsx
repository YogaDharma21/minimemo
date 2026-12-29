import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth, useUser } from '@clerk/expo';
import { useMutation, useQuery } from 'convex/react';
import { api } from '@workspace/convex/api';
import { Feather, FontAwesome } from '@expo/vector-icons';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Colors, MonoFont, Radii, Spacing } from '@/constants/theme';
import { hashPin } from '@/lib/pin';
import { clearCachedPinHash, setCachedPinHash } from '@/lib/biometrics';
import {
  fromDateString,
  isValidDateString,
  nextDateString,
  sameDay,
  startOfDay,
  toDateString,
} from '@/lib/date';
import { DraftPhoto, Note, TabMode, Task, View as ViewMode } from '@/types';

import { AuthView } from '@/components/auth-view';
import { useClerkRetry } from '@/components/providers';
import { DayRail } from '@/components/day-rail';
import { MonthView } from '@/components/month-view';
import { YearView } from '@/components/year-view';
import { ImportantView } from '@/components/important-view';
import { NoteSheet, TaskDraft } from '@/components/note-sheet';
import { PinDialog, PinDialogMode } from '@/components/pin-dialog';
import { SearchDialog } from '@/components/search-dialog';
import { PhotoViewer } from '@/components/photo-viewer';
import { ConfirmDialog } from '@/components/confirm-dialog';

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];
const MONTHS_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const FILTER_ITEMS: Array<{ key: TabMode; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'notes', label: 'Notes' },
  { key: 'tasks', label: 'Tasks' },
];

function ShimmerLines() {
  const colors = Colors.dark;
  const opacity = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.9,
          duration: 850,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.35,
          duration: 850,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <View style={styles.shimmerWrap}>
      {(['76%', '58%', '42%'] as const).map((width) => (
        <Animated.View
          key={width}
          style={[
            styles.shimmerLine,
            {
              width,
              opacity,
              backgroundColor: colors.border,
            },
          ]}
        />
      ))}
    </View>
  );
}

export default function HomeScreen() {
  const colors = Colors.dark;

  const { isLoaded, isSignedIn, userId, signOut } = useAuth();
  const { user } = useUser();
  const retryClerk = useClerkRetry();
  const [authTimedOut, setAuthTimedOut] = useState(false);

  useEffect(() => {
    if (isLoaded) {
      setAuthTimedOut(false);
      return;
    }
    const timer = setTimeout(() => setAuthTimedOut(true), 12000);
    return () => clearTimeout(timer);
  }, [isLoaded]);

  const userInitials = useMemo(() => {
    const first = user?.firstName?.trim()?.[0] ?? '';
    const last = user?.lastName?.trim()?.[0] ?? '';
    const combined = `${first}${last}`.toUpperCase();
    if (combined) return combined;
    const email = user?.primaryEmailAddress?.emailAddress?.trim() ?? '';
    if (email) return email[0].toUpperCase();
    return 'U';
  }, [user]);

  const [activePinHash, setActivePinHash] = useState<string | null>(null);
  const activePinHashRef = useRef<string | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showAllHours, setShowAllHours] = useState(false);

  const [toast, setToast] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => {
      setToast('');
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const notes = useQuery(
    api.notes.listMine,
    activePinHash ? { pinHash: activePinHash } : {}
  ) as Note[] | undefined;
  const tasks = useQuery(api.tasks.listMine, {}) as Task[] | undefined;
  const settings = useQuery(api.userSettings.getMe, {}) as
    | { hasPin?: boolean }
    | null
    | undefined;

  const createNote = useMutation(api.notes.create);
  const updateNote = useMutation(api.notes.update);
  const removeNote = useMutation(api.notes.remove).withOptimisticUpdate(
    (localStore, { id, pinHash }) => {
      const queryArgsList: Array<{ pinHash?: string }> = [{}];
      if (activePinHash) queryArgsList.push({ pinHash: activePinHash });
      if (pinHash && pinHash !== activePinHash) queryArgsList.push({ pinHash });
      for (const qArgs of queryArgsList) {
        const current = localStore.getQuery(api.notes.listMine, qArgs);
        if (Array.isArray(current)) {
          localStore.setQuery(
            api.notes.listMine,
            qArgs,
            current.filter((n) => n._id !== id)
          );
        }
      }
    }
  );
  const setImportant = useMutation(api.notes.setImportant).withOptimisticUpdate(
    (localStore, { id, important, pinHash }) => {
      const queryArgsList: Array<{ pinHash?: string }> = [{}];
      if (activePinHash) queryArgsList.push({ pinHash: activePinHash });
      if (pinHash && pinHash !== activePinHash) queryArgsList.push({ pinHash });
      for (const qArgs of queryArgsList) {
        const current = localStore.getQuery(api.notes.listMine, qArgs);
        if (Array.isArray(current)) {
          localStore.setQuery(
            api.notes.listMine,
            qArgs,
            current.map((n) =>
              n._id === id
                ? {
                    ...n,
                    important,
                    isLocked: important ? Boolean(n.isLocked && !unlocked) : false,
                  }
                : n
            )
          );
        }
      }
    }
  );

  const createTask = useMutation(api.tasks.create);
  const updateTask = useMutation(api.tasks.update);
  const toggleTaskDone = useMutation(api.tasks.toggleDone).withOptimisticUpdate(
    (localStore, { id }) => {
      const current = localStore.getQuery(api.tasks.listMine, {});
      if (Array.isArray(current)) {
        localStore.setQuery(
          api.tasks.listMine,
          {},
          current.map((t) =>
            t._id === id ? { ...t, done: !t.done, updatedAt: Date.now() } : t
          )
        );
      }
    }
  );
  const rolloverTaskTomorrow = useMutation(
    api.tasks.rolloverTomorrow
  ).withOptimisticUpdate((localStore, { id, todayDate }) => {
    const current = localStore.getQuery(api.tasks.listMine, {});
    if (Array.isArray(current)) {
      localStore.setQuery(
        api.tasks.listMine,
        {},
        current.map((t) => {
          if (t._id !== id) return t;
          const baseDate =
            todayDate && isValidDateString(todayDate) && t.date < todayDate
              ? todayDate
              : t.date;
          return {
            ...t,
            date: nextDateString(baseDate),
            updatedAt: Date.now(),
          };
        })
      );
    }
  });
  const removeTask = useMutation(api.tasks.remove).withOptimisticUpdate(
    (localStore, { id }) => {
      const current = localStore.getQuery(api.tasks.listMine, {});
      if (Array.isArray(current)) {
        localStore.setQuery(
          api.tasks.listMine,
          {},
          current.filter((t) => t._id !== id)
        );
      }
    }
  );

  const getUploadUrl = useMutation(api.notes.generateUploadUrl);
  const setPinHash = useMutation(api.userSettings.setPinHash);
  const verifyPin = useMutation(api.userSettings.verifyPin);
  const removePin = useMutation(api.userSettings.removePin);

  const [view, setView] = useState<ViewMode>('day');
  const [tabMode, setTabMode] = useState<TabMode>('all');
  const [cursor, setCursor] = useState<Date>(() => new Date());

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editNote, setEditNote] = useState<Note | null>(null);
  const [editTask, setEditTask] = useState<Task | null>(null);

  const [pinOpen, setPinOpen] = useState(false);
  const [pinMode, setPinMode] = useState<PinDialogMode>('check');
  const [pinError, setPinError] = useState('');
  const [inlinePinError, setInlinePinError] = useState('');
  const pinResolve = useRef<((ok: boolean) => void) | null>(null);

  const [searchOpen, setSearchOpen] = useState(false);
  const [viewer, setViewer] = useState<{ list: string[]; index: number } | null>(
    null
  );

  const hasPin = Boolean(settings?.hasPin);
  const allNotes = useMemo(() => notes ?? [], [notes]);
  const allTasks = useMemo(() => tasks ?? [], [tasks]);
  const todayDateStr = toDateString(new Date());

  const rawDayNotes = useMemo(
    () =>
      allNotes
        .filter((n) => sameDay(new Date(n.createdAt), cursor))
        .sort((a, b) => a.createdAt - b.createdAt),
    [allNotes, cursor]
  );

  const rawImportantNotes = useMemo(
    () =>
      allNotes
        .filter((n) => n.important)
        .sort((a, b) => b.createdAt - a.createdAt),
    [allNotes]
  );

  const activeNoteIds = useMemo(() => {
    const visibleActive =
      view === 'day'
        ? rawDayNotes
        : view === 'important'
          ? rawImportantNotes
          : [];
    const ids = visibleActive
      .filter(
        (n) => !n.isLocked && (!n.important || unlocked) && n.photoIds.length > 0
      )
      .map((n) => n._id);
    if (
      editNote &&
      !editNote.isLocked &&
      (!editNote.important || unlocked) &&
      editNote.photoIds.length > 0
    ) {
      ids.push(editNote._id);
    }
    return Array.from(new Set(ids));
  }, [view, rawDayNotes, rawImportantNotes, editNote, unlocked]);

  const photoUrlMap = (useQuery(
    api.notes.getPhotoUrls,
    activeNoteIds.length
      ? {
          noteIds: activeNoteIds as any,
          pinHash: activePinHash ?? undefined,
        }
      : 'skip'
  ) ?? {}) as Record<string, string>;

  const dayNotes = useMemo(() => {
    return rawDayNotes.map((n) => ({
      ...n,
      photoUrls: n.photoIds
        .map((id) => photoUrlMap[id])
        .filter((u): u is string => Boolean(u)),
    }));
  }, [rawDayNotes, photoUrlMap]);

  const importantNotes = useMemo(() => {
    return rawImportantNotes.map((n) => ({
      ...n,
      photoUrls: n.photoIds
        .map((id) => photoUrlMap[id])
        .filter((u): u is string => Boolean(u)),
    }));
  }, [rawImportantNotes, photoUrlMap]);

  const activeEditNote = useMemo(() => {
    if (!editNote) return null;
    return {
      ...editNote,
      photoUrls: editNote.photoIds
        .map((id) => photoUrlMap[id])
        .filter((u): u is string => Boolean(u)),
    };
  }, [editNote, photoUrlMap]);

  const dayItemCount = useMemo(() => {
    const cursorDateStr = toDateString(cursor);
    const noteCount = tabMode === 'tasks' ? 0 : rawDayNotes.length;
    const taskCount =
      tabMode === 'notes'
        ? 0
        : allTasks.filter((t) => {
            if (t.date === cursorDateStr) return true;
            return cursorDateStr === todayDateStr && !t.done && t.date < todayDateStr;
          }).length;
    return noteCount + taskCount;
  }, [tabMode, rawDayNotes, allTasks, cursor, todayDateStr]);

  const shift = useCallback(
    (d: number) => {
      setCursor((c) => {
        const n = new Date(c);
        if (view === 'day') n.setDate(n.getDate() + d);
        else if (view === 'month') n.setMonth(n.getMonth() + d);
        else if (view === 'year') n.setFullYear(n.getFullYear() + d);
        return n;
      });
    },
    [view]
  );

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(view === 'day' || view === 'month')
        .activeOffsetX([-20, 20])
        .failOffsetY([-15, 15])
        .runOnJS(true)
        .onEnd((e) => {
          const SWIPE_THRESHOLD = 50;
          const VELOCITY_THRESHOLD = 500;
          if (
            e.translationX < -SWIPE_THRESHOLD ||
            (e.translationX < -20 && e.velocityX < -VELOCITY_THRESHOLD)
          ) {
            shift(1);
          } else if (
            e.translationX > SWIPE_THRESHOLD ||
            (e.translationX > 20 && e.velocityX > VELOCITY_THRESHOLD)
          ) {
            shift(-1);
          }
        }),
    [view, shift]
  );

  const drill = useCallback((v: ViewMode, date?: Date) => {
    if (date) setCursor(date);
    setView(v);
  }, []);

  const askPin = useCallback(
    (mode: PinDialogMode): Promise<boolean> => {
      if (mode === 'check' && unlocked) return Promise.resolve(true);
      setPinMode(mode);
      setPinError('');
      setPinOpen(true);
      return new Promise((res) => {
        pinResolve.current = res;
      });
    },
    [unlocked]
  );

  const closePin = (ok: boolean) => {
    setPinOpen(false);
    setPinError('');
    pinResolve.current?.(ok);
    pinResolve.current = null;
  };

  const lockVault = useCallback(() => {
    activePinHashRef.current = null;
    setActivePinHash(null);
    setUnlocked(false);
    setInlinePinError('');
    showToast('Vault locked');
  }, [showToast]);

  const submitPin = async (pinValue: string) => {
    if (!userId) return;
    if (pinMode === 'set' || pinMode === 'reset' || pinMode === 'manage') {
      if (pinValue.length < 4) {
        setPinError('Four characters or more.');
        return;
      }
      const hash = await hashPin(userId, pinValue);
      await setPinHash({ pinHash: hash });
      activePinHashRef.current = hash;
      await setCachedPinHash(userId, hash);
      setActivePinHash(hash);
      setUnlocked(true);
      setInlinePinError('');
      closePin(true);
      showToast(pinMode === 'reset' ? 'PIN reset' : 'PIN saved');
      return;
    }

    const hash = await hashPin(userId, pinValue);
    const ok = await verifyPin({ pinHash: hash });
    if (ok) {
      activePinHashRef.current = hash;
      await setCachedPinHash(userId, hash);
      setActivePinHash(hash);
      setUnlocked(true);
      setInlinePinError('');
      closePin(true);
    } else {
      setPinError('Wrong PIN.');
    }
  };

  const submitInlineUnlock = async (pinValue: string) => {
    if (!userId) return;
    const hash = await hashPin(userId, pinValue);
    const ok = await verifyPin({ pinHash: hash });
    if (ok) {
      activePinHashRef.current = hash;
      await setCachedPinHash(userId, hash);
      setActivePinHash(hash);
      setUnlocked(true);
      setInlinePinError('');
    } else {
      setInlinePinError('Wrong PIN.');
    }
  };

  const submitBiometricHash = async (cachedHash: string) => {
    if (!userId) return;
    const ok = await verifyPin({ pinHash: cachedHash });
    if (ok) {
      activePinHashRef.current = cachedHash;
      setActivePinHash(cachedHash);
      setUnlocked(true);
      setInlinePinError('');
      closePin(true);
    } else {
      await clearCachedPinHash(userId);
      setPinError('Wrong PIN.');
      setInlinePinError('Wrong PIN.');
    }
  };

  const handleRemovePin = async () => {
    if (!userId) return;
    try {
      await removePin({ pinHash: activePinHashRef.current ?? undefined });
      activePinHashRef.current = null;
      await clearCachedPinHash(userId);
      setActivePinHash(null);
      setUnlocked(false);
      setInlinePinError('');
      closePin(false);
      showToast('PIN removed');
    } catch {
      setPinError('Wrong PIN.');
    }
  };

  const needPin = useCallback(async (): Promise<boolean> => {
    if (unlocked && activePinHashRef.current) return true;
    if (!hasPin) return askPin('set');
    return askPin('check');
  }, [unlocked, hasPin, askPin]);

  const openImportant = async () => {
    if (view === 'important') {
      setView('day');
      return;
    }
    setInlinePinError('');
    if (!hasPin) {
      const ok = await askPin('set');
      if (!ok) return;
    }
    setView('important');
  };

  const openPinSettings = async () => {
    setMenuOpen(false);
    if (!hasPin) {
      await askPin('set');
      return;
    }
    if (!unlocked) {
      const ok = await askPin('check');
      if (!ok) return;
    }
    await askPin('manage');
  };

  const toggleStar = async (note: Note) => {
    try {
      if ((note.isLocked || !note.important || !unlocked) && !(await needPin())) {
        return;
      }
      await setImportant({
        id: note._id as any,
        important: !note.important,
        pinHash: activePinHashRef.current ?? undefined,
      });
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not update note');
    }
  };

  const handleOpenNote = async (n: Note) => {
    if (n.isLocked || (n.important && !unlocked)) {
      const ok = await needPin();
      if (!ok) return;
      const fresh = allNotes.find((item) => item._id === n._id && !item.isLocked);
      if (fresh) n = fresh;
    }
    setEditTask(null);
    setEditNote(n);
    setSheetOpen(true);
  };

  const handleOpenTask = (t: Task) => {
    setEditNote(null);
    setEditTask(t);
    setSheetOpen(true);
  };

  useEffect(() => {
    if (!sheetOpen || !editNote) return;
    const current = allNotes.find((n) => n._id === editNote._id);
    if (
      current &&
      !current.isLocked &&
      (editNote.isLocked || current.important !== editNote.important)
    ) {
      setEditNote(current);
    }
  }, [allNotes, editNote, sheetOpen]);

  const uploadDrafts = async (drafts: DraftPhoto[]): Promise<string[]> => {
    return Promise.all(
      drafts.map(async (p) => {
        if (p.kind === 'stored') return p.storageId;
        const url = (await getUploadUrl({})) as string;
        const response = await fetch(p.uri);
        const blob = await response.blob();
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': p.mimeType || blob.type || 'image/jpeg' },
          body: blob,
        });
        if (!res.ok) throw new Error('Upload failed');
        const { storageId } = (await res.json()) as { storageId: string };
        return storageId;
      })
    );
  };

  const handleSaveNote = async (
    body: string,
    draftPhotos: DraftPhoto[],
    editId: string | null
  ) => {
    if (editId) {
      const note =
        allNotes.find((n) => n._id === editId) ??
        (editNote?._id === editId ? editNote : null);
      if (
        (note?.important || note?.isLocked) &&
        (!unlocked || !activePinHashRef.current)
      ) {
        const ok = await needPin();
        if (!ok) return false;
      }
    }
    const photoIds = (await uploadDrafts(draftPhotos)) as any;
    if (editId) {
      await updateNote({
        id: editId as any,
        body,
        photoIds,
        pinHash: activePinHashRef.current ?? undefined,
      });
    } else {
      const base = sameDay(cursor, new Date())
        ? Date.now()
        : startOfDay(cursor).getTime() +
          (Date.now() - startOfDay(new Date()).getTime());
      await createNote({ body, photoIds, createdAt: base });
    }
    return true;
  };

  const handleToggleChecklist = async (note: Note, lineIndex: number) => {
    if (note.isLocked || (note.important && !unlocked)) return;
    const lines = note.body.split('\n');
    const line = lines[lineIndex];
    if (line === undefined) return;
    const match = /^(\s*[-*]\s+)\[([ xX])\](\s?.*)$/.exec(line);
    if (!match) return;
    const nextState = match[2].toLowerCase() === 'x' ? ' ' : 'x';
    lines[lineIndex] = `${match[1]}[${nextState}]${match[3]}`;
    try {
      await updateNote({
        id: note._id as any,
        body: lines.join('\n'),
        photoIds: note.photoIds as any,
        pinHash: activePinHashRef.current ?? undefined,
      });
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not update note');
    }
  };

  const handleDeleteNote = async (id: string) => {
    const note =
      allNotes.find((n) => n._id === id) ??
      (editNote?._id === id ? editNote : null);
    if (
      (note?.important || note?.isLocked) &&
      (!unlocked || !activePinHashRef.current)
    ) {
      const ok = await needPin();
      if (!ok) return false;
    }
    await removeNote({
      id: id as any,
      pinHash: activePinHashRef.current ?? undefined,
    });
    return true;
  };

  const handleSaveTask = async (draft: TaskDraft) => {
    if (draft.id) {
      await updateTask({
        id: draft.id as any,
        title: draft.title,
        detail: draft.detail,
        date: draft.date,
        time: draft.time,
        done: draft.done,
      });
    } else {
      await createTask({
        title: draft.title,
        detail: draft.detail,
        date: draft.date,
        time: draft.time,
      });
    }
    return true;
  };

  const handleDeleteTask = async (id: string) => {
    await removeTask({ id: id as any });
    return true;
  };

  const handleToggleTaskDone = async (t: Task) => {
    try {
      await toggleTaskDone({ id: t._id as any });
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not update task');
    }
  };

  const handleRolloverTask = async (t: Task) => {
    try {
      await rolloverTaskTomorrow({ id: t._id as any, todayDate: todayDateStr });
      showToast('Moved to tomorrow');
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not move task');
    }
  };

  const onConfirmSignOut = async () => {
    setConfirmSignOut(false);
    activePinHashRef.current = null;
    setActivePinHash(null);
    setUnlocked(false);
    if (userId) await clearCachedPinHash(userId);
    signOut();
  };

  const openComposer = () => {
    setEditNote(null);
    setEditTask(null);
    setSheetOpen(true);
  };

  if (!isLoaded) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.bg }]}>
        <Image
          source={require('../../assets/images/splash-icon-dark.png')}
          style={styles.splashIcon}
          resizeMode="contain"
        />
        <ActivityIndicator
          size={Platform.OS === 'android' ? 20 : 'small'}
          color={colors.fgMuted}
        />
        <Text style={[styles.loadingLabel, { color: colors.fgMuted }]}>
          Loading MiniMemo
        </Text>
        {authTimedOut && (
          <TouchableOpacity
            onPress={() => {
              setAuthTimedOut(false);
              retryClerk();
            }}
            style={[
              styles.retryBtn,
              { borderColor: colors.border, backgroundColor: colors.surface },
            ]}
          >
            <Text style={[styles.retryBtnText, { color: colors.fg }]}>
              Retry connection
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  if (!isSignedIn) {
    return <AuthView />;
  }

  const isToday = sameDay(cursor, new Date()) && view === 'day';
  const showTodayLink = view !== 'important' && !isToday;

  const headingTitle =
    view === 'day'
      ? `${WEEKDAYS_SHORT[cursor.getDay()]}, ${MONTHS[cursor.getMonth()]} ${cursor.getDate()}`
      : view === 'month'
        ? `${MONTHS_FULL[cursor.getMonth()]} ${cursor.getFullYear()}`
        : view === 'year'
          ? String(cursor.getFullYear())
          : 'Important';

  const headingCount =
    view === 'day'
      ? dayItemCount > 0
        ? String(dayItemCount)
        : ''
      : view === 'important' && (!hasPin || unlocked)
        ? String(importantNotes.length)
        : '';

  return (
    <SafeAreaView
      style={[styles.root, { backgroundColor: colors.bg }]}
      edges={['top', 'bottom', 'left', 'right']}
    >
      <View style={[styles.header, { borderBottomColor: colors.borderSubtle }]}>
        <View style={styles.headerLeft}>
          <View style={styles.breadcrumb}>
            <TouchableOpacity
              style={styles.breadBtn}
              onPress={() => setView('year')}
              hitSlop={4}
            >
              <Text style={[styles.breadText, { color: colors.fgMuted }]}>
                {cursor.getFullYear()}
              </Text>
            </TouchableOpacity>
            <Text style={[styles.breadSlash, { color: colors.fgGhost }]}>/</Text>
            <TouchableOpacity
              style={styles.breadBtn}
              onPress={() => setView('month')}
              hitSlop={4}
            >
              <Text style={[styles.breadText, { color: colors.fgMuted }]}>
                {MONTHS[cursor.getMonth()]}
              </Text>
            </TouchableOpacity>
            <Text style={[styles.breadSlash, { color: colors.fgGhost }]}>/</Text>
            <TouchableOpacity
              style={styles.breadBtn}
              onPress={() => setView('day')}
              hitSlop={4}
            >
              <Text style={[styles.breadText, { color: colors.fg }]}>
                {String(cursor.getDate()).padStart(2, '0')}
              </Text>
            </TouchableOpacity>
          </View>

          {view !== 'important' && (
            <View style={styles.chevrons}>
              <TouchableOpacity
                style={styles.headerSmallBtn}
                onPress={() => shift(-1)}
                hitSlop={6}
                accessibilityLabel="Previous"
              >
                <Feather name="chevron-left" size={16} color={colors.fgMuted} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.headerSmallBtn}
                onPress={() => shift(1)}
                hitSlop={6}
                accessibilityLabel="Next"
              >
                <Feather name="chevron-right" size={16} color={colors.fgMuted} />
              </TouchableOpacity>
            </View>
          )}

          {showTodayLink && (
            <TouchableOpacity
              style={styles.todayBtn}
              onPress={() => {
                setCursor(new Date());
                setView('day');
              }}
              hitSlop={6}
            >
              <Text style={[styles.todayText, { color: colors.signal }]}>
                Today
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.headerIconBtn}
            onPress={() => setSearchOpen(true)}
            hitSlop={4}
            accessibilityLabel="Search"
          >
            <Feather name="search" size={16} color={colors.fgMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.headerIconBtn}
            onPress={openImportant}
            hitSlop={4}
            accessibilityLabel="Important"
          >
            {view === 'important' ? (
              <FontAwesome name="star" size={16} color={colors.signal} />
            ) : (
              <Feather name="star" size={16} color={colors.fgMuted} />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.avatarTouch}
            onPress={() => setMenuOpen(true)}
            hitSlop={4}
            accessibilityLabel="Account menu"
          >
            <View
              style={[
                styles.avatarCircle,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.avatarText, { color: colors.fg }]}>
                {userInitials}
              </Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.headingBar}>
        <View style={styles.headingLeft}>
          <Text style={[styles.headingTitle, { color: colors.fg }]}>
            {headingTitle}
          </Text>
          {Boolean(headingCount) && (
            <Text style={[styles.headingCount, { color: colors.fgSubtle }]}>
              {headingCount}
            </Text>
          )}
          {view === 'important' && hasPin && unlocked && (
            <TouchableOpacity
              style={styles.lockHeadingBtn}
              onPress={lockVault}
              accessibilityLabel="Lock vault"
            >
              <Feather name="lock" size={15} color={colors.fgSubtle} />
            </TouchableOpacity>
          )}
        </View>

        {tabMode !== 'all' && view !== 'important' && (
          <TouchableOpacity
            style={[
              styles.filterChip,
              { backgroundColor: colors.signalSoft },
            ]}
            onPress={() => setTabMode('all')}
            activeOpacity={0.75}
            accessibilityLabel="Clear filter"
          >
            <Text style={[styles.filterChipText, { color: colors.signal }]}>
              {tabMode === 'notes' ? 'Notes' : 'Tasks'}
            </Text>
            <Feather name="x" size={12} color={colors.signal} />
          </TouchableOpacity>
        )}
      </View>

      {notes === undefined || tasks === undefined ? (
        <ShimmerLines />
      ) : (
        <GestureDetector gesture={panGesture}>
          <View style={styles.content}>
            {view === 'day' && (
              <DayRail
                notes={dayNotes}
                tasks={allTasks}
                tabMode={tabMode}
                cursor={cursor}
                todayDateStr={todayDateStr}
                showAllHours={showAllHours}
                onToggleShowAllHours={() => setShowAllHours((prev) => !prev)}
                onStar={toggleStar}
                onOpen={handleOpenNote}
                onViewer={(list, i) => setViewer({ list, index: i })}
                onToggleChecklist={handleToggleChecklist}
                onWrite={openComposer}
                unlocked={unlocked}
                onToggleTaskDone={handleToggleTaskDone}
                onOpenTask={handleOpenTask}
              />
            )}
            {view === 'month' && (
              <MonthView
                cursor={cursor}
                notes={allNotes}
                tasks={allTasks}
                tabMode={tabMode}
                onDrill={(d) => drill('day', d)}
                unlocked={unlocked}
              />
            )}
            {view === 'year' && (
              <YearView
                cursor={cursor}
                notes={allNotes}
                tasks={allTasks}
                tabMode={tabMode}
                onDrill={(d) => drill('month', d)}
                unlocked={unlocked}
              />
            )}
            {view === 'important' && (
              <ImportantView
                notes={importantNotes}
                hasPin={hasPin}
                unlocked={unlocked}
                userId={userId ?? undefined}
                pinError={inlinePinError}
                onUnlock={submitInlineUnlock}
                onBiometricSuccess={submitBiometricHash}
                onForgotPin={() => {
                  setInlinePinError('');
                  void askPin('reset');
                }}
                onStar={toggleStar}
                onOpen={handleOpenNote}
                onViewer={(list, i) => setViewer({ list, index: i })}
                onToggleChecklist={handleToggleChecklist}
              />
            )}
          </View>
        </GestureDetector>
      )}

      {Boolean(toast) && (
        <View
          pointerEvents="none"
          style={[
            styles.toast,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.toastText, { color: colors.fg }]}>{toast}</Text>
        </View>
      )}

      <TouchableOpacity
        style={[
          styles.fab,
          { backgroundColor: colors.surface, borderColor: colors.fabBorder },
        ]}
        onPress={openComposer}
        activeOpacity={0.8}
        accessibilityLabel="New entry"
      >
        <Feather name="plus" size={22} color={colors.fg} />
      </TouchableOpacity>

      <Modal
        visible={menuOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setMenuOpen(false)}
      >
        <TouchableOpacity
          style={[styles.menuBackdrop, { backgroundColor: colors.backdrop }]}
          activeOpacity={1}
          onPress={() => setMenuOpen(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[
              styles.menuCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.menuSectionLabel, { color: colors.fgSubtle }]}>
              Filter
            </Text>
            {FILTER_ITEMS.map((item) => {
              const active = tabMode === item.key;
              return (
                <TouchableOpacity
                  key={item.key}
                  style={styles.menuRow}
                  onPress={() => {
                    setTabMode(item.key);
                    if (view === 'important') setView('day');
                    setMenuOpen(false);
                  }}
                >
                  <Text style={[styles.menuRowText, { color: colors.fg }]}>
                    {item.label}
                  </Text>
                  {active && (
                    <Text style={[styles.menuStatus, { color: colors.signal }]}>
                      On
                    </Text>
                  )}
                </TouchableOpacity>
              );
            })}

            <View
              style={[
                styles.menuDivider,
                { backgroundColor: colors.borderSubtle },
              ]}
            />

            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => {
                setShowAllHours((prev) => !prev);
                setMenuOpen(false);
              }}
            >
              <Text style={[styles.menuRowText, { color: colors.fg }]}>
                Show all 24h
              </Text>
              <Text
                style={[
                  styles.menuStatus,
                  { color: showAllHours ? colors.signal : colors.fgSubtle },
                ]}
              >
                {showAllHours ? 'On' : 'Off'}
              </Text>
            </TouchableOpacity>

            <View
              style={[
                styles.menuDivider,
                { backgroundColor: colors.borderSubtle },
              ]}
            />

            <TouchableOpacity style={styles.menuRow} onPress={openPinSettings}>
              <Text style={[styles.menuRowText, { color: colors.fg }]}>
                PIN Settings
              </Text>
            </TouchableOpacity>

            {hasPin && unlocked && (
              <TouchableOpacity
                style={styles.menuRow}
                onPress={() => {
                  setMenuOpen(false);
                  lockVault();
                }}
              >
                <Text style={[styles.menuRowText, { color: colors.fg }]}>
                  Lock vault
                </Text>
              </TouchableOpacity>
            )}

            <View
              style={[
                styles.menuDivider,
                { backgroundColor: colors.borderSubtle },
              ]}
            />

            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => {
                setMenuOpen(false);
                setConfirmSignOut(true);
              }}
            >
              <Text style={[styles.menuRowText, { color: colors.err }]}>
                Sign out
              </Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      <NoteSheet
        visible={sheetOpen}
        editNote={activeEditNote}
        editTask={editTask}
        tabMode={tabMode}
        cursor={cursor}
        todayDateStr={todayDateStr}
        onClose={() => setSheetOpen(false)}
        onSaveNote={handleSaveNote}
        onDeleteNote={handleDeleteNote}
        onSaveTask={handleSaveTask}
        onDeleteTask={handleDeleteTask}
        onToggleStar={toggleStar}
        onRolloverTask={handleRolloverTask}
      />

      <PinDialog
        visible={pinOpen}
        mode={pinMode}
        hasPin={hasPin}
        error={pinError}
        userId={userId ?? undefined}
        onCancel={() => closePin(false)}
        onSubmit={submitPin}
        onRemovePin={handleRemovePin}
        onForgotPin={() => {
          setPinError('');
          setPinMode('reset');
        }}
        onBiometricSuccess={submitBiometricHash}
      />

      <SearchDialog
        visible={searchOpen}
        notes={allNotes}
        tasks={allTasks}
        unlocked={unlocked}
        onClose={() => setSearchOpen(false)}
        onSelectNote={async (n) => {
          setSearchOpen(false);
          if (n.important && !unlocked) {
            const ok = await needPin();
            if (!ok) return;
          }
          if (tabMode === 'tasks') setTabMode('all');
          setCursor(new Date(n.createdAt));
          setView('day');
        }}
        onSelectTask={(t) => {
          setSearchOpen(false);
          if (tabMode === 'notes') setTabMode('all');
          setCursor(fromDateString(t.date));
          setView('day');
        }}
      />

      {viewer && (
        <PhotoViewer
          list={viewer.list}
          index={viewer.index}
          onClose={() => setViewer(null)}
          onNav={(i) => setViewer((v) => (v ? { ...v, index: i } : v))}
        />
      )}

      <ConfirmDialog
        visible={confirmSignOut}
        title="Sign out"
        message="Sign out of MiniMemo?"
        confirmText="Sign out"
        cancelText="Cancel"
        isDestructive
        onCancel={() => setConfirmSignOut(false)}
        onConfirm={onConfirmSignOut}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
  },
  splashIcon: {
    width: 52,
    height: 52,
    marginBottom: Spacing.one,
  },
  loadingLabel: {
    fontFamily: MonoFont,
    fontSize: 12,
  },
  retryBtn: {
    marginTop: Spacing.two,
    minHeight: 44,
    paddingHorizontal: Spacing.four,
    borderRadius: Radii.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  retryBtnText: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  header: {
    height: 48,
    paddingHorizontal: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  breadcrumb: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  breadBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 1,
  },
  breadText: {
    fontFamily: MonoFont,
    fontVariant: ['tabular-nums'],
    fontSize: 12,
  },
  breadSlash: {
    fontFamily: MonoFont,
    fontSize: 11,
  },
  chevrons: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 2,
  },
  headerSmallBtn: {
    width: 28,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  todayBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  todayText: {
    fontSize: 12,
    fontWeight: '500',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerIconBtn: {
    width: 34,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarTouch: {
    width: 36,
    height: 44,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  avatarCircle: {
    width: 26,
    height: 26,
    borderRadius: Radii.circle,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontFamily: MonoFont,
    fontSize: 10,
    fontWeight: '600',
  },
  headingBar: {
    paddingHorizontal: Spacing.three,
    paddingTop: 14,
    paddingBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  headingLeft: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
  },
  headingTitle: {
    fontSize: 23,
    fontWeight: '600',
    letterSpacing: -0.4,
  },
  headingCount: {
    fontFamily: MonoFont,
    fontVariant: ['tabular-nums'],
    fontSize: 12,
  },
  lockHeadingBtn: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    minHeight: 30,
    borderRadius: Radii.control,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '500',
  },
  content: {
    flex: 1,
  },
  shimmerWrap: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.four,
    gap: 20,
  },
  shimmerLine: {
    height: 1,
  },
  toast: {
    position: 'absolute',
    bottom: 88,
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radii.control,
    borderWidth: 1,
  },
  toastText: {
    fontSize: 12.5,
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    width: 48,
    height: 48,
    borderRadius: Radii.circle,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuBackdrop: {
    flex: 1,
    alignItems: 'flex-end',
    paddingTop: 58,
    paddingRight: Spacing.three,
  },
  menuCard: {
    width: 210,
    borderRadius: Radii.overlay,
    borderWidth: 1,
    paddingVertical: 6,
  },
  menuSectionLabel: {
    fontFamily: MonoFont,
    fontSize: 11,
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 2,
  },
  menuRow: {
    minHeight: 44,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  menuRowText: {
    fontSize: 14,
  },
  menuStatus: {
    fontFamily: MonoFont,
    fontSize: 11,
  },
  menuDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 4,
  },
});
