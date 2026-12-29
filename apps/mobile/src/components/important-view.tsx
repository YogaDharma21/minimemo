import React, { useCallback, useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { Colors, Radii, Spacing } from '@/constants/theme';
import { Note } from '@/types';
import {
  checkBiometrics,
  getCachedPinHash,
  promptBiometricUnlock,
  type BiometryType,
} from '@/lib/biometrics';
import { NoteCard } from './note-card';

type Props = {
  notes: Note[];
  hasPin: boolean;
  unlocked: boolean;
  userId?: string;
  pinError: string;
  onUnlock: (pin: string) => void;
  onBiometricSuccess?: (cachedHash: string) => void;
  onForgotPin: () => void;
  onStar: (n: Note) => void;
  onOpen: (n: Note) => void;
  onViewer: (list: string[], i: number) => void;
  onToggleChecklist?: (note: Note, lineIndex: number) => void;
};

export function ImportantView({
  notes,
  hasPin,
  unlocked,
  userId,
  pinError,
  onUnlock,
  onBiometricSuccess,
  onForgotPin,
  onStar,
  onOpen,
  onViewer,
  onToggleChecklist,
}: Props) {
  const colors = Colors.dark;
  const [pin, setPin] = useState('');
  const [focused, setFocused] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometryType, setBiometryType] = useState<BiometryType>('none');
  const [biometricPrompting, setBiometricPrompting] = useState(false);

  const isLocked = hasPin && !unlocked;

  useEffect(() => {
    if (!isLocked || !userId || !onBiometricSuccess) {
      setBiometricAvailable(false);
      return;
    }
    let active = true;
    const init = async () => {
      const [status, cachedHash] = await Promise.all([
        checkBiometrics(),
        getCachedPinHash(userId),
      ]);
      if (!active) return;
      setBiometricAvailable(status.isAvailable && Boolean(cachedHash));
      setBiometryType(status.biometryType);
    };
    void init();
    return () => {
      active = false;
    };
  }, [isLocked, userId, onBiometricSuccess]);

  useEffect(() => {
    if (unlocked) {
      setPin('');
    }
  }, [unlocked]);

  const handleBiometric = useCallback(async () => {
    if (biometricPrompting || !userId || !onBiometricSuccess) return;
    setBiometricPrompting(true);
    try {
      const cachedHash = await getCachedPinHash(userId);
      if (!cachedHash) {
        setBiometricAvailable(false);
        return;
      }
      const ok = await promptBiometricUnlock();
      if (ok) {
        onBiometricSuccess(cachedHash);
      }
    } finally {
      setBiometricPrompting(false);
    }
  }, [biometricPrompting, userId, onBiometricSuccess]);

  if (isLocked) {
    return (
      <View style={styles.lockedContainer}>
        <Feather name="lock" size={20} color={colors.fgMuted} />
        <Text style={[styles.lockedTitle, { color: colors.fg }]}>PIN</Text>

        <View style={styles.inputWrap}>
          <TextInput
            style={[
              styles.pinInput,
              {
                color: colors.fg,
                borderBottomColor: focused ? colors.signal : colors.border,
              },
            ]}
            placeholder="PIN"
            placeholderTextColor={colors.fgGhost}
            secureTextEntry
            keyboardType="numeric"
            value={pin}
            onChangeText={setPin}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onSubmitEditing={() => onUnlock(pin)}
          />
          {biometricAvailable && (
            <TouchableOpacity
              style={[
                styles.bioButton,
                { borderColor: colors.border, backgroundColor: colors.surface },
              ]}
              onPress={handleBiometric}
              disabled={biometricPrompting}
              accessibilityLabel="Unlock with biometrics"
            >
              <Ionicons
                name={biometryType === 'face' ? 'scan-outline' : 'finger-print'}
                size={18}
                color={colors.fg}
              />
            </TouchableOpacity>
          )}
        </View>

        {Boolean(pinError) && (
          <Text style={[styles.errorText, { color: colors.err }]}>
            {pinError}
          </Text>
        )}

        <TouchableOpacity
          style={[styles.unlockButton, { backgroundColor: colors.stone }]}
          onPress={() => onUnlock(pin)}
          activeOpacity={0.82}
        >
          <Text style={[styles.unlockText, { color: colors.stoneFg }]}>
            Unlock
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.forgotButton}
          onPress={onForgotPin}
          activeOpacity={0.7}
        >
          <Text style={[styles.forgotText, { color: colors.fgSubtle }]}>
            Forgot PIN?
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!notes.length) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={[styles.emptyText, { color: colors.fgMuted }]}>
          No starred notes.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      {notes.map((n) => (
        <NoteCard
          key={n._id}
          note={n}
          onStar={onStar}
          onOpen={onOpen}
          onViewer={onViewer}
          onToggleChecklist={onToggleChecklist}
          unlocked={unlocked}
        />
      ))}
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
  emptyContainer: {
    flex: 1,
    padding: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
  },
  lockedContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    paddingBottom: 64,
  },
  lockedTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: Spacing.two,
    marginBottom: Spacing.three,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    maxWidth: 240,
    gap: Spacing.two,
  },
  pinInput: {
    flex: 1,
    minHeight: 44,
    borderBottomWidth: 1,
    fontSize: 16,
    textAlign: 'center',
    letterSpacing: 4,
    paddingVertical: 8,
  },
  bioButton: {
    width: 44,
    height: 44,
    borderRadius: Radii.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 12.5,
    marginTop: Spacing.two,
  },
  unlockButton: {
    width: '100%',
    maxWidth: 240,
    minHeight: 44,
    borderRadius: Radii.control,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: Spacing.three,
  },
  unlockText: {
    fontSize: 14,
    fontWeight: '600',
  },
  forgotButton: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: Spacing.one,
    paddingHorizontal: Spacing.three,
  },
  forgotText: {
    fontSize: 13,
  },
});
