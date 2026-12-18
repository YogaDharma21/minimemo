import React, { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View, useColorScheme } from 'react-native';
import { ClerkProvider, useAuth, useClerk } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import { resourceCache } from '@clerk/expo/resource-cache';
import { ConvexProviderWithClerk } from 'convex/react-clerk';
import { ConvexReactClient } from 'convex/react';
import { Colors } from '@/constants/theme';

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
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'light' ? 'light' : 'dark'];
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
    <View style={[styles.failedOverlay, { backgroundColor: colors.background }]}>
      <Image
        source={
          scheme === 'light'
            ? require('../../assets/images/splash-icon.png')
            : require('../../assets/images/splash-icon-dark.png')
        }
        style={styles.logo}
        resizeMode="contain"
      />
      <Text style={[styles.configTitle, { color: colors.text }]}>Connection issue</Text>
      <Text style={[styles.configText, { color: colors.textSecondary }]}>
        Could not connect to MemoFlows authentication. Check your internet connection and try again.
      </Text>
      <TouchableOpacity
        style={[styles.retryButton, { backgroundColor: colors.primary }]}
        onPress={onRetry}
        activeOpacity={0.85}
      >
        <Text style={[styles.retryText, { color: colors.primaryForeground }]}>Retry</Text>
      </TouchableOpacity>
    </View>
  );
}

export function Providers({ children }: { children: ReactNode }) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'light' ? 'light' : 'dark'];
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
    return (
      <View style={[styles.configContainer, { backgroundColor: colors.background }]}>
        <Text style={[styles.configTitle, { color: colors.text }]}>Configuration needed</Text>
        <Text style={[styles.configText, { color: colors.textSecondary }]}>
          Set EXPO_PUBLIC_CONVEX_URL and EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY in apps/mobile/.env to connect to your backend.
        </Text>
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
    padding: 24,
  },
  failedOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 99,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  logo: {
    width: 64,
    height: 64,
    marginBottom: 16,
  },
  configTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  configText: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 340,
  },
  retryButton: {
    marginTop: 20,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
  },
  retryText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
