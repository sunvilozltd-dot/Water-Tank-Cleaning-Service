import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { TrackingSettings, ConsentPreferences, TrackingEventLogItem } from '../types/tracking';
import { 
  getTrackingSettingsWithStatus,
  saveTrackingSettingsWithStatus,
  getUserConsent, 
  setUserConsent, 
  getRecentTrackingLogs, 
  clearRecentTrackingLogs,
  applyTrackingScripts, 
  trackEvent, 
  DEFAULT_TRACKING_SETTINGS,
  TRACKING_SETTINGS_EVENT,
  TRACKING_LOG_EVENT 
} from '../services/trackingService';

interface TrackingContextType {
  settings: TrackingSettings;
  consent: ConsentPreferences;
  recentLogs: TrackingEventLogItem[];
  loading: boolean;
  loadError: string | null;
  lastError: string | null;
  saveSettings: (newSettings: TrackingSettings) => Promise<boolean>;
  updateSettings: (newSettings: Partial<TrackingSettings>) => Promise<boolean>;
  updateSettingsWithStatus: (newSettings: Partial<TrackingSettings>) => Promise<{ success: boolean; error?: string }>;
  refreshSettings: () => Promise<void>;
  updateConsent: (prefs: Partial<ConsentPreferences>) => void;
  clearLogs: () => void;
  trackCustomEvent: (eventName: string, params?: Record<string, any>, isConversion?: boolean) => void;
}

const TrackingContext = createContext<TrackingContextType | undefined>(undefined);

export const TrackingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<TrackingSettings>(DEFAULT_TRACKING_SETTINGS);
  const [consent, setConsentState] = useState<ConsentPreferences>(getUserConsent());
  const [recentLogs, setRecentLogs] = useState<TrackingEventLogItem[]>(getRecentTrackingLogs());
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getTrackingSettingsWithStatus();
      setSettings(res.settings);
      setLoadError(res.error || null);
      applyTrackingScripts(res.settings);
    } catch (err: any) {
      setLoadError(err?.message || 'ট্র্যাকিং সেটিংস লোড করতে সমস্যা হয়েছে।');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
    const handleSettingsChanged = () => {
      loadSettings();
    };
    const handleLogUpdated = () => {
      setRecentLogs(getRecentTrackingLogs());
    };
    window.addEventListener(TRACKING_SETTINGS_EVENT, handleSettingsChanged);
    window.addEventListener(TRACKING_LOG_EVENT, handleLogUpdated);
    return () => {
      window.removeEventListener(TRACKING_SETTINGS_EVENT, handleSettingsChanged);
      window.removeEventListener(TRACKING_LOG_EVENT, handleLogUpdated);
    };
  }, [loadSettings]);

  const saveSettings = async (newSettings: TrackingSettings): Promise<boolean> => {
    const res = await saveTrackingSettingsWithStatus(newSettings);
    if (res.success) {
      setSettings(res.settings || newSettings);
      setLastError(null);
      return true;
    }
    setLastError(res.error || 'ট্র্যাকিং সেটিংস সংরক্ষণ ব্যর্থ হয়েছে।');
    return false;
  };

  const updateConsent = (prefs: Partial<ConsentPreferences>) => {
    setUserConsent(prefs);
    setConsentState(getUserConsent());
  };

  const clearLogs = () => {
    clearRecentTrackingLogs();
    setRecentLogs([]);
  };

  const trackCustomEvent = (eventName: string, params: Record<string, any> = {}, isConversion = false) => {
    trackEvent(eventName, params, { isConversion });
  };

  const updateSettingsWithStatus = async (
    newSettings: Partial<TrackingSettings>
  ): Promise<{ success: boolean; error?: string }> => {
    const merged: TrackingSettings = { ...settings, ...newSettings };
    const res = await saveTrackingSettingsWithStatus(merged);
    if (res.success) {
      setSettings(res.settings || merged);
      setLastError(null);
      return { success: true };
    }
    const errMsg = res.error || 'ট্র্যাকিং সেটিংস সংরক্ষণ ব্যর্থ হয়েছে।';
    setLastError(errMsg);
    return { success: false, error: errMsg };
  };

  const updateSettings = async (newSettings: Partial<TrackingSettings>): Promise<boolean> => {
    const res = await updateSettingsWithStatus(newSettings);
    return res.success;
  };

  return (
    <TrackingContext.Provider
      value={{
        settings,
        consent,
        recentLogs,
        loading,
        loadError,
        lastError,
        saveSettings,
        updateSettings,
        updateSettingsWithStatus,
        refreshSettings: loadSettings,
        updateConsent,
        clearLogs,
        trackCustomEvent
      }}
    >
      {children}
    </TrackingContext.Provider>
  );
};

export const useTracking = (): TrackingContextType => {
  const context = useContext(TrackingContext);
  if (!context) {
    console.warn('useTracking accessed outside TrackingProvider. Returning fallback defaults.');
    return {
      settings: DEFAULT_TRACKING_SETTINGS,
      consent: { necessary: true, analytics: false, marketing: false },
      recentLogs: [],
      loading: false,
      loadError: null,
      lastError: null,
      saveSettings: async () => false,
      updateSettings: async () => false,
      updateSettingsWithStatus: async () => ({ success: false, error: 'TrackingProvider not initialized' }),
      refreshSettings: async () => {},
      updateConsent: () => {},
      clearLogs: () => {},
      trackCustomEvent: () => {}
    };
  }
  return context;
};
