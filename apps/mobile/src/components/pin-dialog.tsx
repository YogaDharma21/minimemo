import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radii, Spacing } from '@/constants/theme';
import {
  checkBiometrics,
  getCachedPinHash,
  promptBiometricUnlock,
  type BiometryType,
} from '@/lib/biometrics';

export type PinDialogMode = 'set' | 'check' | 'reset' | 'manage';

type Props = {
  visible: boolean;
  mode: PinDialogMode;
  hasPin?: boolean;
  error: string;
  userId?: string;
  onCancel: () => void;
  onSubmit: (pin: string) => void;
  onRemovePin?: () => void;
  onForgotPin?: () => void;
  onBiometricSuccess?: (cachedHash: string) => void;
};

export function PinDialog({
  visible,
  mode,
  hasPin = false,
  error,
  userId,
  onCancel,
  onSubmit,
  onRemovePin,
  onForgotPin,
  onBiometricSuccess,
}: Props) {
  const colors = Colors.dark;

  const [pin, setPin] = useState('');
  const [focused, setFocused] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometryType, setBiometryType] = useState<BiometryType>('none');
  const [biometricPrompting, setBiometricPrompting] = useState(false);
  const autoTriggered = useRef(false);

  const triggerBiometric = useCallback(async () => {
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

  useEffect(() => {
    if (!visible) {
      autoTriggered.current = false;
      setBiometricAvailable(false);
      setFocused(false);
      return;
    }

    setPin('');

    if (mode !== 'check' || !userId || !onBiometricSuccess) {
      return;
    }

    let active = true;

    const init = async () => {
      const [bioStatus, cachedHash] = await Promise.all([
        checkBiometrics(),
        getCachedPinHash(userId),
      ]);

      if (!active) return;

      const available = bioStatus.isAvailable && Boolean(cachedHash);
      setBiometricAvailable(available);
      setBiometryType(bioStatus.biometryType);

      if (available && cachedHash && !autoTriggered.current) {
        autoTriggered.current = true;
        setBiometricPrompting(true);
        try {
          const ok = await promptBiometricUnlock();
          if (active && ok) {
            onBiometricSuccess(cachedHash);
          }
        } finally {
          if (active) {
            setBiometricPrompting(false);
          }
        }
      }
    };

    void init();

    return () => {
      active = false;
    };
  }, [visible, mode, userId, onBiometricSuccess]);

  const title =
    mode === 'set'
      ? 'Set PIN'
      : mode === 'reset'
        ? 'Reset PIN'
        : mode === 'manage'
          ? 'PIN Settings'
          : 'PIN';

  const helper =
    mode === 'set' || mode === 'reset' || mode === 'manage'
      ? 'Four characters or more.'
      : '';

  const submitLabel = mode === 'check' ? 'Unlock' : 'Save';
  const cancelLabel = mode === 'reset' ? 'Back' : 'Cancel';

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onCancel}
    >
      <View style={[styles.backdrop, { backgroundColor: colors.backdrop }]}>
        <View
          style={[
            styles.dialog,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[styles.title, { color: colors.fg }]}>{title}</Text>
          {Boolean(helper) && (
            <Text style={[styles.helper, { color: colors.fgMuted }]}>
              {helper}
            </Text>
          )}

          <View style={styles.inputRow}>
            <TextInput
              style={[
                styles.input,
                {
                  color: colors.fg,
                  borderBottomColor: focused ? colors.signal : colors.border,
                },
              ]}
              placeholder="PIN"
              placeholderTextColor={colors.fgGhost}
              secureTextEntry
              keyboardType="numeric"
              autoFocus={!biometricAvailable}
              value={pin}
              onChangeText={setPin}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onSubmitEditing={() => onSubmit(pin)}
            />
            {mode === 'check' && biometricAvailable && (
              <TouchableOpacity
                style={[
                  styles.biometricButton,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
                onPress={triggerBiometric}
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

          {Boolean(error) && (
            <Text style={[styles.error, { color: colors.err }]}>{error}</Text>
          )}

          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.button, styles.cancelButton, { borderColor: colors.border }]}
              onPress={onCancel}
              activeOpacity={0.7}
            >
              <Text style={[styles.buttonText, { color: colors.fgMuted }]}>
                {cancelLabel}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, { backgroundColor: colors.stone }]}
              onPress={() => onSubmit(pin)}
              activeOpacity={0.8}
            >
              <Text style={[styles.buttonText, { color: colors.stoneFg }]}>
                {submitLabel}
              </Text>
            </TouchableOpacity>
          </View>

          {mode === 'check' && Boolean(onForgotPin) && (
            <TouchableOpacity
              style={styles.secondaryLink}
              onPress={onForgotPin}
              activeOpacity={0.7}
            >
              <Text style={[styles.secondaryLinkText, { color: colors.fgSubtle }]}>
                Forgot PIN?
              </Text>
            </TouchableOpacity>
          )}

          {mode === 'manage' && hasPin && Boolean(onRemovePin) && (
            <TouchableOpacity
              style={styles.secondaryLink}
              onPress={onRemovePin}
              activeOpacity={0.7}
            >
              <Text style={[styles.secondaryLinkText, { color: colors.err }]}>
                Remove
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
  },
  dialog: {
    width: '100%',
    maxWidth: 320,
    borderRadius: Radii.overlay,
    borderWidth: 1,
    padding: Spacing.four,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  helper: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: Spacing.two,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.two,
    marginBottom: Spacing.two,
    gap: Spacing.two,
  },
  input: {
    flex: 1,
    minHeight: 44,
    borderBottomWidth: 1,
    fontSize: 16,
    letterSpacing: 3,
    paddingVertical: 8,
  },
  biometricButton: {
    width: 44,
    height: 44,
    borderRadius: Radii.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  error: {
    fontSize: 12.5,
    marginBottom: Spacing.two,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  button: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radii.control,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  secondaryLink: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: Spacing.one,
  },
  secondaryLinkText: {
    fontSize: 13,
    fontWeight: '500',
  },
});
