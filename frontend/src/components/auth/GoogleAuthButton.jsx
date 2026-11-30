import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Platform } from 'react-native';
import { AuthService } from '../../core/api/authService';
import { styles } from './styles/GoogleAuthButton.styles';

const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

function loadGoogleIdentityScript() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('Google Sign-In is only available in a browser.'));
  }
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${GIS_SCRIPT_URL}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Could not load Google Sign-In.')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Could not load Google Sign-In.'));
    document.head.appendChild(script);
  });
}

export const GoogleAuthButton = ({ disabled = false, onSuccess, onError }) => {
  const [googleLoading, setGoogleLoading] = useState(false);

  const handlePress = async () => {
    const clientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID?.trim();
    if (!clientId) {
      onError?.('Google Sign-In is not configured yet. Please continue with your email or phone above.');
      return;
    }

    if (Platform.OS !== 'web') {
      onError?.('Google Sign-In is currently available on web. Please sign in with email or phone.');
      return;
    }

    setGoogleLoading(true);
    try {
      await loadGoogleIdentityScript();
      const tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: 'openid email profile',
        callback: async (tokenResponse) => {
          if (tokenResponse?.error || !tokenResponse?.access_token) {
            setGoogleLoading(false);
            if (tokenResponse?.error !== 'access_denied') {
              onError?.('Google Sign-In was cancelled or failed. Please try again.');
            }
            return;
          }
          try {
            const session = await AuthService.googleAuth({
              accessToken: tokenResponse.access_token,
            });
            await onSuccess?.(session);
          } catch (err) {
            const msg =
              err?.response?.data?.message ||
              err?.message ||
              'Could not complete Google Sign-In. Please try again.';
            onError?.(msg);
          } finally {
            setGoogleLoading(false);
          }
        },
        error_callback: () => {
          setGoogleLoading(false);
          onError?.('Could not open Google Sign-In popup. Please allow popups and try again.');
        },
      });
      tokenClient.requestAccessToken({ prompt: 'select_account' });
    } catch (err) {
      setGoogleLoading(false);
      onError?.(err?.message || 'Could not start Google Sign-In.');
    }
  };

  const isBusy = disabled || googleLoading;

  return (
    <View style={styles.wrapper}>
      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>or</Text>
        <View style={styles.dividerLine} />
      </View>

      <TouchableOpacity
        style={[styles.googleBtn, isBusy && styles.googleBtnDisabled]}
        onPress={handlePress}
        disabled={isBusy}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel="Continue with Google"
      >
        {googleLoading ? (
          <ActivityIndicator size="small" color="#492542" />
        ) : (
          <View style={styles.googleBadge}>
            <Text style={styles.googleBadgeText}>G</Text>
          </View>
        )}
        <Text style={styles.googleBtnText}>
          {googleLoading ? 'Connecting to Google...' : 'Continue with Google'}
        </Text>
      </TouchableOpacity>
    </View>
  );
};
