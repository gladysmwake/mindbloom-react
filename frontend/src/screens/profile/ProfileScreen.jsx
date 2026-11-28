// src/screens/profile/ProfileScreen.jsx
// MindBloom "My Sanctuary" Profile Screen
// Exporting both ProfileContent (for tabbed view) and ProfileScreen (for standalone stack)
// Fully integrated with dynamic themes, dark mode, discreet privacy shield customization, and legal popups.

import React, { useState, useEffect } from 'react';
import {
  View,
  ScrollView,
  SafeAreaView,
  StatusBar,
  Alert,
} from 'react-native';

import { useTheme } from '../../theme/ThemeContext';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { onboardingStorage } from '../../services/onboardingStorage';
import { AuthService } from '../../core/api/authService';
import { apiClient, AUTH_STORAGE_KEYS } from '../../core/api/client';
import AsyncStorage from '@react-native-async-storage/async-storage';
// Navigation Components
import { SidebarNav } from '../../components/navigation/SidebarNav';
import { BottomNavBar } from '../../components/navigation/BottomNavBar';

// Profile Sections
import { ProfileHeader } from './components/ProfileHeader';
import { SanctuaryHeroCard } from './components/SanctuaryHeroCard';
import { EverydayThingsSection } from './components/EverydayThingsSection';
import { ThemePalettePicker } from './components/ThemePalettePicker';
import { CustomizeCompanionBanner } from './components/CustomizeCompanionBanner';
import { ComfortSettingsList } from './components/ComfortSettingsList';
import { RoomToGrowSection } from './components/RoomToGrowSection';
import { SignOutSection } from './components/SignOutSection';

// Modals
import { EditProfileModal } from './components/modals/EditProfileModal';
import { NotificationSettingsModal } from './components/modals/NotificationSettingsModal';
import { CustomizeCompanionModal } from './components/modals/CustomizeCompanionModal';
import { LibraryModal } from './components/modals/LibraryModal';
import { MoodAnalyticsModal } from './components/modals/MoodAnalyticsModal';
import { PrivacyDataModal } from './components/modals/PrivacyDataModal';
import { HelpSupportModal } from './components/modals/HelpSupportModal';
import { DiscreetPrivacyModal } from './components/modals/DiscreetPrivacyModal';
import { StepAwayConfirmModal } from './components/modals/StepAwayConfirmModal';
import { LanguageRegionModal } from './components/modals/LanguageRegionModal';
import { LegalModal } from '../legal/LegalScreen';

/**
 * ProfileContent: The full profile body that can be rendered inside HomeScreen (tabbed)
 * or inside ProfileScreen (standalone stack).
 */
export const ProfileContent = ({
  companionId: initialCompanionId,
  userFocusAreas = ['anxiety'],
  onProfileUpdated,
  onNavigateHome,
  onNavigateChill,
  onNavigateJournal,
  onSignOut,
  isWide = false,
}) => {
  const { theme, companionId: globalCompanionId, setCompanionId: setGlobalCompanionId } = useTheme();

  const [companionId, setCompanionId] = useState(initialCompanionId || globalCompanionId || 'noodle');
  const [profile, setProfile] = useState({
    nickname: '',
    bio: '',
    location: 'Kenya · East Africa',
    focusAreas: userFocusAreas,
  });

  const [stats, setStats] = useState({
    daysHere: 1,
    streak: 1,
    seeds: 1,
  });

  const [activeModal, setActiveModal] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const [saved, storedUser] = await Promise.all([
          onboardingStorage.getPreferences(),
          AuthService.getStoredUser(),
        ]);
        if (saved || storedUser) {
          const comp = saved?.companionId || saved?.companion;
          if (comp) setCompanionId(comp);
          const resolvedNick = storedUser?.nickname || saved?.nickname;
          setProfile((prev) => ({
            ...prev,
            nickname: resolvedNick || prev.nickname,
            bio: saved?.bio || prev.bio,
            age: saved?.age || prev.age,
            ageBand: saved?.ageBand || storedUser?.ageBand || prev.ageBand,
            gender: saved?.gender || storedUser?.gender || prev.gender || 'prefer_not',
            interests: Array.isArray(saved?.interests)
              ? saved.interests
              : Array.isArray(storedUser?.interests)
                ? storedUser.interests
                : prev.interests || [],
            location: saved?.location || prev.location,
            focusAreas: Array.isArray(saved?.focusAreas)
              ? saved.focusAreas
              : Array.isArray(storedUser?.primaryStruggles)
                ? storedUser.primaryStruggles
                : prev.focusAreas,
          }));
        }
      } catch (err) {
        console.warn('Failed loading profile preferences:', err);
      }
    })();
  }, []);

  const handleSaveProfile = async (updated) => {
    const newProfile = {
      ...profile,
      ...updated,
      // Age & ageBand remain constant and cannot be changed after onboarding
      age: profile.age,
      ageBand: profile.ageBand,
      focusAreas: Array.isArray(updated.focusAreas) ? updated.focusAreas : profile.focusAreas,
      interests: Array.isArray(updated.interests) ? updated.interests : profile.interests,
    };
    await onboardingStorage.savePreferences({
      ...newProfile,
      companionId,
    });

    const storedUser = await AuthService.getStoredUser();
    if (storedUser) {
      const updatedUser = {
        ...storedUser,
        nickname: newProfile.nickname,
        bio: newProfile.bio,
        primaryStruggles: newProfile.focusAreas,
        interests: newProfile.interests,
      };
      await AsyncStorage.setItem(AUTH_STORAGE_KEYS.USER_PROFILE, JSON.stringify(updatedUser));

      try {
        await apiClient.patch('/user/profile', {
          nickname: newProfile.nickname,
          bio: newProfile.bio,
          primaryStruggles: newProfile.focusAreas,
          interests: newProfile.interests,
        });
      } catch (backendErr) {
        console.warn('Profile saved locally but could not sync with the account:', backendErr);
        Alert.alert(
          'Saved on this device',
          'Your changes are saved here, but could not sync to your account. Reopen Edit Profile and save again when your connection is back.',
        );
      }
    }

    setProfile(newProfile);
    onProfileUpdated?.(newProfile);
    setActiveModal(null);
  };

  const handleSelectCompanion = async (newCompanionId) => {
    setCompanionId(newCompanionId);
    setGlobalCompanionId(newCompanionId);
    try {
      await onboardingStorage.savePreferences({
        ...profile,
        companion: newCompanionId,
        companionId: newCompanionId,
      });
    } catch { }
    setActiveModal(null);
  };

  return (
    <View style={[styles.contentMaxWrapper, isWide && styles.contentMaxWrapperWide]}>
      {/* Profile Top Bar */}
      <ProfileHeader
        onHomePress={onNavigateHome}
        onNotificationPress={() => setActiveModal('notifications')}
      />

      {/* Sanctuary Hero Card */}
      <SanctuaryHeroCard
        profile={profile}
        companionId={companionId}
        stats={stats}
        onEditPress={() => setActiveModal('edit')}
        onCompanionPress={() => setActiveModal('customize')}
      />

      {/* Everyday Little Things (Library, Mood Analytics, Journal) */}
      <EverydayThingsSection
        onLibraryPress={() => setActiveModal('library')}
        onMoodPress={() => setActiveModal('mood')}
        onJournalPress={onNavigateJournal}
      />

      {/* Theme Palette Picker (Make yourself at home) */}
      <ThemePalettePicker />

      {/* Companion Customize Banner */}
      <CustomizeCompanionBanner
        companionId={companionId}
        onPress={() => setActiveModal('customize')}
      />

      {/* Comfort Settings */}
      <ComfortSettingsList
        onNotificationsPress={() => setActiveModal('notifications')}
        onLanguagePress={() => setActiveModal('language')}
        onPrivacyPress={() => setActiveModal('privacy')}
        onDiscreetShieldPress={() => setActiveModal('discreet')}
      />

      {/* Room to Grow (Learned Vocabulary removed per request) */}
      <RoomToGrowSection
        onHelpPress={() => setActiveModal('help')}
        onTermsPress={() => setActiveModal('legal_terms')}
        onDisclaimerPress={() => setActiveModal('legal_disclaimer')}
      />

      {/* Sign Out Section & Footer */}
      <SignOutSection onSignOut={() => setActiveModal('step_away')} />

      {/* Step Away Confirmation Modal */}
      <StepAwayConfirmModal
        visible={activeModal === 'step_away'}
        theme={theme}
        onClose={() => setActiveModal(null)}
        onConfirm={async () => {
          await AuthService.logout();
          setActiveModal(null);
          onSignOut?.();
        }}
      />

      {/* -- Modals ------------------------------------------ */}
      <EditProfileModal
        visible={activeModal === 'edit'}
        profile={profile}
        theme={theme}
        onClose={() => setActiveModal(null)}
        onSave={handleSaveProfile}
      />

      <NotificationSettingsModal
        visible={activeModal === 'notifications'}
        companionId={companionId}
        theme={theme}
        isWide={isWide}
        onClose={() => setActiveModal(null)}
        onSave={() => setActiveModal(null)}
      />

      <CustomizeCompanionModal
        visible={activeModal === 'customize'}
        currentCompanionId={companionId}
        theme={theme}
        onClose={() => setActiveModal(null)}
        onSelectCompanion={handleSelectCompanion}
      />

      <LibraryModal
        visible={activeModal === 'library'}
        theme={theme}
        onClose={() => setActiveModal(null)}
        onNavigateChill={() => {
          setActiveModal(null);
          onNavigateChill?.();
        }}
      />

      <MoodAnalyticsModal
        visible={activeModal === 'mood'}
        theme={theme}
        onClose={() => setActiveModal(null)}
      />

      <PrivacyDataModal
        visible={activeModal === 'privacy'}
        theme={theme}
        onClose={() => setActiveModal(null)}
        onViewLegal={() => setActiveModal('legal_privacy')}
      />

      <HelpSupportModal
        visible={activeModal === 'help'}
        theme={theme}
        onClose={() => setActiveModal(null)}
      />

      <LanguageRegionModal
        visible={activeModal === 'language'}
        theme={theme}
        onClose={() => setActiveModal(null)}
      />

      <DiscreetPrivacyModal
        visible={activeModal === 'discreet'}
        onClose={() => setActiveModal(null)}
      />

      <LegalModal
        visible={typeof activeModal === 'string' && activeModal.startsWith('legal')}
        initialTab={
          activeModal === 'legal_privacy'
            ? 'privacy'
            : activeModal === 'legal_disclaimer'
              ? 'disclaimer'
              : 'terms'
        }
        onClose={() => setActiveModal(null)}
      />
    </View>
  );
};

/**
 * ProfileScreen: Standalone screen wrapper with full navigation support.
 */
export const ProfileScreen = ({ navigation, route }) => {
  const { theme, isDark } = useTheme();
  const { isDesktop, isTablet } = useResponsiveLayout();
  const isWide = isDesktop || isTablet;

  const companionId = route?.params?.companion || 'kovu';
  const focusAreas = route?.params?.focusAreas || ['anxiety'];

  const handleNavigate = (routeId) => {
    if (routeId === 'home') {
      navigation?.navigate?.('Home', { tab: 'home' });
    } else if (routeId === 'journal') {
      navigation?.navigate?.('Journal', { companion: companionId });
    } else if (routeId === 'sanctuary') {
      // Already on profile
    } else if (routeId === 'chill' || routeId === 'soundscapes') {
      navigation?.navigate?.('Chill');
    } else if (routeId === 'community' || routeId === 'baraza') {
      navigation?.navigate?.('Community');
    } else if (routeId === 'aurora') {
      navigation?.navigate?.('Aurora');
    } else if (routeId === 'breath') {
      Alert.alert('Tulia Breathing', '60-second breathing exercise starting...');
    } else {
      Alert.alert('MindBloom', `Navigating to ${routeId}...`);
    }
  };

  const handleSignOut = () => {
    navigation?.reset?.({
      index: 0,
      routes: [{ name: 'Welcome' }],
    });
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg }]}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.bg}
      />

      <View style={[styles.layoutContainer, { backgroundColor: theme.bg }]}>
        {/* Desktop Sidebar Navigation */}
        {isWide && (
          <SidebarNav
            activeRoute="sanctuary"
            onNavigate={handleNavigate}
            companionId={companionId}
          />
        )}

        {/* Main Content Area */}
        <View style={[styles.mainContent, { backgroundColor: theme.bg }]}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.scrollContainer,
              isWide && styles.scrollContainerWide,
              { backgroundColor: theme.bg },
            ]}
          >
            <ProfileContent
              companionId={companionId}
              userFocusAreas={focusAreas}
              onNavigateHome={() => navigation?.navigate?.('Home', { tab: 'home' })}
              onNavigateChill={() => navigation?.navigate?.('Chill')}
              onNavigateJournal={() =>
                navigation?.navigate?.('Journal', { companion: companionId })
              }
              onSignOut={handleSignOut}
              isWide={isWide}
            />
          </ScrollView>

          {/* Mobile Bottom Navigation Bar */}
          {!isWide && (
            <BottomNavBar
              activeRoute="sanctuary"
              onNavigate={handleNavigate}
              companionId={companionId}
            />
          )}
        </View>
      </View>
    </SafeAreaView>
  );
};

import { styles } from './styles/ProfileScreen.styles';
