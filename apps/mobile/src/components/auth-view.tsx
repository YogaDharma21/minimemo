import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
  useColorScheme,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSSO } from '@clerk/expo';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Feather, FontAwesome } from '@expo/vector-icons';
import { Colors, Spacing } from '@/constants/theme';

WebBrowser.maybeCompleteAuthSession();

const MONO_FONT = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

const HOUR_WIDTH = 40;
const GUTTER_WIDTH = 25;
const TRACK_HEIGHT = 18;
const SPINE_LEFT = HOUR_WIDTH + (GUTTER_WIDTH - 1) / 2;
const SPINE_INSET = 6 + TRACK_HEIGHT / 2;

type UpperRowItem =
  | { id: string; hour: string; kind: 'empty' }
  | { id: string; hour: string; kind: 'note'; time: string; title: string; locked?: boolean };

const UPPER_ROWS: readonly UpperRowItem[] = [
  { id: '06am', hour: '06am', kind: 'empty' },
  { id: '08am', hour: '08am', kind: 'note', time: '08:15', title: 'Espresso and rough sketch' },
  { id: '11am', hour: '11am', kind: 'empty' },
  { id: '02pm', hour: '02pm', kind: 'note', time: '14:00', title: 'Locked entry', locked: true },
  { id: '05pm', hour: '05pm', kind: 'empty' },
];

const pad = (value: number) => String(value).padStart(2, '0');

const formatDateCoord = (date: Date) =>
  `${date.getFullYear()} / ${pad(date.getMonth() + 1)} / ${pad(date.getDate())}`;

const formatClockTime = (date: Date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

type Palette = (typeof Colors)['light' | 'dark'];

type RailRowProps = {
  hour: string;
  colors: Palette;
  active?: boolean;
  filled?: boolean;
  selected?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

function RailRow({
  hour,
  colors,
  active,
  filled,
  selected,
  onPress,
  style,
  children,
}: RailRowProps) {
  const rowStyle = [
    styles.railRow,
    selected && { backgroundColor: colors.surfaceInset },
    style,
  ];

  const inner = (
    <>
      <Text
        style={[
          styles.hourLabel,
          {
            color: active ? colors.amber : colors.textSecondary,
            fontWeight: active ? '600' : '500',
          },
        ]}
      >
        {hour}
      </Text>

      <View style={styles.dotSlot}>
        {active ? (
          <View style={[styles.activeHalo, { backgroundColor: colors.amberBg }]}>
            <View style={[styles.activeDot, { backgroundColor: colors.amber }]} />
          </View>
        ) : (
          <View
            style={[
              styles.dot,
              {
                borderColor: filled ? colors.textSecondary : colors.border,
                backgroundColor: filled ? colors.textSecondary : colors.background,
              },
            ]}
          />
        )}
      </View>

      <View style={styles.rowContent}>{children}</View>
    </>
  );

  if (onPress) {
    return (
      <TouchableOpacity style={rowStyle} onPress={onPress} activeOpacity={0.75}>
        {inner}
      </TouchableOpacity>
    );
  }

  return <View style={rowStyle}>{inner}</View>;
}

export function AuthView() {
  const scheme = useColorScheme();
  const isLight = scheme === 'light';
  const colors = Colors[isLight ? 'light' : 'dark'];
  const router = useRouter();

  const { startSSOFlow } = useSSO();
  const [loading, setLoading] = useState(false);
  const signingInRef = useRef(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => new Date());
  const [selectedRow, setSelectedRow] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 15_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    void WebBrowser.warmUpAsync();
    return () => {
      void WebBrowser.coolDownAsync();
    };
  }, []);

  const onUpperRowPress = useCallback((id: string) => {
    setSelectedRow((prev) => (prev === id ? null : id));
  }, []);

  const onGoogleSignIn = useCallback(async () => {
    if (signingInRef.current) return;
    signingInRef.current = true;
    setLoading(true);
    setError('');
    try {
      const { createdSessionId, setActive } = await startSSOFlow({
        strategy: 'oauth_google',
      });
      if (createdSessionId && setActive) {
        await setActive({ session: createdSessionId });
        router.replace('/');
      }
    } catch (err: unknown) {
      const clerkErr = err as { errors?: Array<{ message?: string }>; message?: string };
      setError(clerkErr?.errors?.[0]?.message || clerkErr?.message || 'Google sign in failed');
    } finally {
      signingInRef.current = false;
      setLoading(false);
    }
  }, [startSSOFlow, router]);

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top', 'bottom', 'left', 'right']}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.frame}>
          <View style={styles.header}>
            <Text style={[styles.headerText, { color: colors.textSecondary }]}>
              {formatDateCoord(now)}
            </Text>
            <Text style={[styles.headerText, { color: colors.textSecondary }]}>
              DAY RAIL
            </Text>
          </View>

          <View style={styles.rail}>
            <View
              pointerEvents="none"
              style={[styles.spine, { backgroundColor: colors.border }]}
            />

            {UPPER_ROWS.map((item) => (
              <RailRow
                key={item.id}
                hour={item.hour}
                colors={colors}
                filled={item.kind === 'note'}
                selected={selectedRow === item.id}
                onPress={() => onUpperRowPress(item.id)}
              >
                {item.kind === 'empty' ? (
                  <Text style={[styles.sparseDot, { color: colors.textSubtle }]}>·</Text>
                ) : (
                  <View
                    style={[
                      styles.noteChip,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.cardBorder,
                      },
                    ]}
                  >
                    <View style={styles.noteChipMeta}>
                      <Text style={[styles.noteChipTime, { color: colors.textSecondary }]}>
                        {item.time}
                      </Text>
                      {item.locked ? (
                        <View style={styles.lockBadge}>
                          <Feather name="lock" size={11} color={colors.amber} />
                          <Text style={[styles.lockLabel, { color: colors.amber }]}>PIN</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text
                      style={[
                        styles.noteChipTitle,
                        { color: item.locked ? colors.textSecondary : colors.text },
                      ]}
                    >
                      {item.title}
                    </Text>
                    {item.locked && selectedRow === item.id ? (
                      <Text style={[styles.pinHint, { color: colors.amber }]}>
                        PIN required after sign in
                      </Text>
                    ) : null}
                  </View>
                )}
              </RailRow>
            ))}

            <RailRow hour="08pm" colors={colors} active style={styles.authNodeRow}>
              <View
                style={[
                  styles.authCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.cardBorder,
                    shadowOpacity: isLight ? 0.08 : 0.45,
                  },
                ]}
              >
                <View style={styles.brandRow}>
                  <View style={styles.brandLeft}>
                    <Image
                      source={
                        isLight
                          ? require('../../assets/images/splash-icon.png')
                          : require('../../assets/images/splash-icon-dark.png')
                      }
                      style={styles.brandIcon}
                      resizeMode="contain"
                    />
                    <Text style={[styles.brandName, { color: colors.text }]}>MiniMemo</Text>
                  </View>
                  <Text style={[styles.liveClock, { color: colors.amber }]}>
                    {formatClockTime(now)}
                  </Text>
                </View>

                {Boolean(error) && (
                  <View style={[styles.errorBanner, { backgroundColor: colors.crimsonBg }]}>
                    <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
                  </View>
                )}

                <TouchableOpacity
                  style={[styles.button, { backgroundColor: colors.primary }]}
                  onPress={onGoogleSignIn}
                  disabled={loading}
                  activeOpacity={0.8}
                >
                  {loading ? (
                    <ActivityIndicator color={colors.primaryForeground} size="small" />
                  ) : (
                    <View style={styles.buttonContent}>
                      <FontAwesome name="google" size={16} color={colors.primaryForeground} />
                      <Text style={[styles.buttonText, { color: colors.primaryForeground }]}>
                        Continue with Google
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>
            </RailRow>

            <RailRow hour="10pm" colors={colors}>
              <Text style={[styles.sparseDot, { color: colors.textSubtle }]}>·</Text>
            </RailRow>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.four,
  },
  frame: {
    flex: 1,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.three,
    paddingHorizontal: Spacing.one,
  },
  headerText: {
    fontFamily: MONO_FONT,
    fontVariant: ['tabular-nums'],
    fontSize: 11,
    fontWeight: '500',
    letterSpacing: 1.1,
  },
  rail: {
    flex: 1,
    position: 'relative',
  },
  spine: {
    position: 'absolute',
    left: SPINE_LEFT,
    top: SPINE_INSET,
    bottom: SPINE_INSET,
    width: 1,
  },
  railRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 6,
    paddingRight: Spacing.one,
    borderRadius: 12,
  },
  hourLabel: {
    width: HOUR_WIDTH,
    textAlign: 'right',
    fontFamily: MONO_FONT,
    fontVariant: ['tabular-nums'],
    fontSize: 11,
    lineHeight: TRACK_HEIGHT,
  },
  dotSlot: {
    width: GUTTER_WIDTH,
    height: TRACK_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    borderWidth: 1.5,
  },
  activeHalo: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  rowContent: {
    flex: 1,
    minHeight: TRACK_HEIGHT,
    justifyContent: 'center',
  },
  sparseDot: {
    fontSize: 14,
    lineHeight: TRACK_HEIGHT,
  },
  noteChip: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  noteChipMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  noteChipTime: {
    fontFamily: MONO_FONT,
    fontVariant: ['tabular-nums'],
    fontSize: 11,
    fontWeight: '500',
  },
  lockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  lockLabel: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.8,
  },
  noteChipTitle: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  pinHint: {
    marginTop: 5,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '500',
  },
  authNodeRow: {
    marginTop: 'auto',
    paddingTop: Spacing.three,
  },
  authCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.three,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowRadius: 20,
    elevation: 4,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  brandIcon: {
    width: 20,
    height: 20,
  },
  brandName: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  liveClock: {
    fontFamily: MONO_FONT,
    fontVariant: ['tabular-nums'],
    fontSize: 12,
    fontWeight: '600',
  },
  errorBanner: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  errorText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
  },
  button: {
    width: '100%',
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
