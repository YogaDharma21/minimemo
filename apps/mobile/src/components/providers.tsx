import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ClerkProvider, useAuth, useClerk } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import { resourceCache } from '@clerk/expo/resource-cache';
import { ConvexProviderWithClerk } from 'convex/react-clerk';
import { ConvexReactClient } from 'convex/react';
import { Colors, MonoFont, Radii, Spacing } from '@/constants/theme';

const ClerkRetryContext = createContext<() => void>(() => {});

export function useClerkRetry() {
  return useContext(ClerkRetryContext);
}

interface ClerkWithStatus {
  status?: string;
  on?: (event: string, cb: (status: string) => void) => void;
  off?: (event: string, cb: (status: string) => void) => void;
}

function ClerkErrorOverlay({ onRetry }: { onRetry: () => void }) {
  const colors = Colors.dark;
  const clerk = useClerk() as unknown as ClerkWithStatus;
  const [failed, setFailed] = useState(clerk?.status === 'error');

  useEffect(() => {
    setFailed(clerk?.status === 'error');
    const handleStatus = (status: string) => {
      setFailed(status === 'error');
    };
    clerk?.on?.('status', handleStatus);
    return () => {
      clerk?.off?.('status', handleStatus);
    };
  }, [clerk]);

  if (!failed) return null;

  return (
    <View style={[styles.failedOverlay, { backgroundColor: colors.bg }]}>
      <Image
        source={require('../../assets/images/splash-icon-dark.png')}
        style={styles.logo}
        resizeMode="contain"
      />
      <Text style={[styles.title, { color: colors.fg }]}>Connection issue</Text>
      <Text style={[styles.subtitle, { color: colors.fgMuted }]}>
        Could not reach auth service.
      </Text>
      <TouchableOpacity
        style={[styles.retryButton, { backgroundColor: colors.stone }]}
        onPress={onRetry}
        activeOpacity={0.85}
      >
        <Text style={[styles.retryText, { color: colors.stoneFg }]}>Retry</Text>
      </TouchableOpacity>
    </View>
  );
}

export function Providers({ children }: { children: ReactNode }) {
  const colors = Colors.dark;
  const convexUrl = process.env.EXPO_PUBLIC_CONVEX_URL;
  const clerkKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const [retryKey, setRetryKey] = useState(0);

  const retryClerk = useCallback(() => {
    setRetryKey((prev) => prev + 1);
  }, []);

  const convex = useMemo(
    () => (convexUrl ? new ConvexReactClient(convexUrl) : null),
    [convexUrl]
  );

  if (!convexUrl || !clerkKey || !convex) {
    const missing: string[] = [];
    if (!convexUrl) missing.push('EXPO_PUBLIC_CONVEX_URL');
    if (!clerkKey) missing.push('EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY');

    return (
      <View style={[styles.configContainer, { backgroundColor: colors.bg }]}>
        <Text style={[styles.title, { color: colors.fg }]}>Missing variables</Text>
        <View style={styles.varList}>
          {missing.map((name) => (
            <Text key={name} style={[styles.varItem, { color: colors.fgMuted }]}>
              {name}
            </Text>
          ))}
        </View>
      </View>
    );
  }

  return (
    <ClerkRetryContext.Provider value={retryClerk}>
      <ClerkProvider
        key={retryKey}
        publishableKey={clerkKey}
        tokenCache={tokenCache}
        __experimental_resourceCache={resourceCache}
      >
        <ClerkErrorOverlay onRetry={retryClerk} />
        <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
          {children}
        </ConvexProviderWithClerk>
      </ClerkProvider>
    </ClerkRetryContext.Provider>
  );
}

const styles = StyleSheet.create({
  configContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
  },
  failedOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 99,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
  },
  logo: {
    width: 52,
    height: 52,
    marginBottom: Spacing.three,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: Spacing.two,
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 320,
  },
  varList: {
    marginTop: Spacing.one,
    gap: 6,
    alignItems: 'center',
  },
  varItem: {
    fontFamily: MonoFont,
    fontSize: 12,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: Spacing.four,
    minHeight: 44,
    paddingHorizontal: Spacing.four,
    borderRadius: Radii.control,
    justifyContent: 'center',
    alignItems: 'center',
  },
  retryText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
