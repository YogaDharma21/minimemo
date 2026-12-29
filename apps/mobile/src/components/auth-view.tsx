import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSSO } from '@clerk/expo';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { FontAwesome } from '@expo/vector-icons';
import { Colors, Radii, Spacing } from '@/constants/theme';

WebBrowser.maybeCompleteAuthSession();

export function AuthView() {
  const colors = Colors.dark;
  const router = useRouter();

  const { startSSOFlow } = useSSO();
  const [loading, setLoading] = useState(false);
  const signingInRef = useRef(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    void WebBrowser.warmUpAsync();
    return () => {
      void WebBrowser.coolDownAsync();
    };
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
      const clerkErr = err as {
        errors?: Array<{ message?: string }>;
        message?: string;
      };
      setError(
        clerkErr?.errors?.[0]?.message ||
          clerkErr?.message ||
          'Google sign in failed'
      );
    } finally {
      signingInRef.current = false;
      setLoading(false);
    }
  }, [startSSOFlow, router]);

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.bg }]}
      edges={['top', 'bottom', 'left', 'right']}
    >
      <View style={styles.center}>
        <Image
          source={require('../../assets/images/splash-icon-dark.png')}
          style={styles.icon}
          resizeMode="contain"
        />
        <Text style={[styles.title, { color: colors.fg }]}>MiniMemo</Text>
        <Text style={[styles.subtitle, { color: colors.fgMuted }]}>
          A quiet place for daily flow.
        </Text>

        {Boolean(error) && (
          <Text style={[styles.errorText, { color: colors.err }]}>{error}</Text>
        )}

        <TouchableOpacity
          style={[styles.button, { backgroundColor: colors.stone }]}
          onPress={onGoogleSignIn}
          disabled={loading}
          activeOpacity={0.82}
        >
          {loading ? (
            <ActivityIndicator color={colors.stoneFg} size="small" />
          ) : (
            <View style={styles.buttonContent}>
              <FontAwesome name="google" size={15} color={colors.stoneFg} />
              <Text style={[styles.buttonText, { color: colors.stoneFg }]}>
                Continue with Google
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
  },
  icon: {
    width: 56,
    height: 56,
    marginBottom: Spacing.three,
  },
  title: {
    fontSize: 23,
    fontWeight: '600',
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: Spacing.four,
  },
  errorText: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: Spacing.three,
    maxWidth: 280,
  },
  button: {
    width: '100%',
    maxWidth: 280,
    minHeight: 44,
    paddingHorizontal: Spacing.three,
    borderRadius: Radii.control,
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
    fontSize: 14,
    fontWeight: '600',
  },
});
