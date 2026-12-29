import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@clerk/expo';
import * as WebBrowser from 'expo-web-browser';
import { Colors, MonoFont, Radii, Spacing } from '@/constants/theme';

WebBrowser.maybeCompleteAuthSession();

export default function SSOCallback() {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth();
  const colors = Colors.dark;

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      router.replace('/');
      return;
    }

    const timer = setTimeout(() => {
      router.replace('/');
    }, 5000);

    return () => clearTimeout(timer);
  }, [isLoaded, isSignedIn, router]);

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <ActivityIndicator
        size={Platform.OS === 'android' ? 20 : 'small'}
        color={colors.fgMuted}
      />
      <Text style={[styles.label, { color: colors.fgMuted }]}>
        Completing sign in
      </Text>
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => router.replace('/')}
        activeOpacity={0.7}
      >
        <Text style={[styles.backText, { color: colors.fgSubtle }]}>Back</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
  },
  label: {
    fontFamily: MonoFont,
    fontSize: 12,
    letterSpacing: 0.2,
  },
  backButton: {
    minHeight: 44,
    paddingHorizontal: Spacing.three,
    borderRadius: Radii.control,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backText: {
    fontSize: 13,
    fontWeight: '500',
  },
});
