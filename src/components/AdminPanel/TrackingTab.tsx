import React, { useState, useEffect, useRef } from 'react';
import { useTracking } from '../../context/TrackingContext';
import { BarChart3, Save, Check, AlertCircle, RefreshCw } from 'lucide-react';
import { isSupabaseConfigured, SUPABASE_NOT_CONFIGURED_MESSAGE } from '../../utils/supabaseConfig';

export const TrackingTab: React.FC = () => {
  const { settings, updateSettingsWithStatus, loading, loadError, refreshSettings } = useTracking();
  const supabaseReady = isSupabaseConfigured();

  const [metaPixelId, setMetaPixelId] = useState(settings?.metaPixelId || '');
  const [ga4Id, setGa4Id] = useState(settings?.ga4MeasurementId || '');
  const [gtmId, setGtmId] = useState(settings?.gtmContainerId || settings?.googleTagManagerId || '');
  const [metaEnabled, setMetaEnabled] = useState(Boolean(settings?.metaEnabled));
  const [ga4Enabled, setGa4Enabled] = useState(Boolean(settings?.googleAnalyticsEnabled));
  const [gtmEnabled, setGtmEnabled] = useState(Boolean(settings?.googleTagManagerEnabled ?? settings?.gtmEnabled));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const hasEditedRef = useRef(false);

  useEffect(() => {
    if (hasEditedRef.current) return;
    setMetaPixelId(settings?.metaPixelId || '');
    setGa4Id(settings?.ga4MeasurementId || '');
    setGtmId(settings?.gtmContainerId || settings?.googleTagManagerId || '');
    setMetaEnabled(Boolean(settings?.metaEnabled));
    setGa4Enabled(Boolean(settings?.googleAnalyticsEnabled));
    setGtmEnabled(Boolean(settings?.googleTagManagerEnabled ?? settings?.gtmEnabled));
  }, [settings]);

  const handleSave = async () => {
    setSaveError(null);
    setSaved(false);
    setSaving(true);
    try {
      const res = await updateSettingsWithStatus({
        metaPixelId: metaPixelId.trim(),
        ga4MeasurementId: ga4Id.trim(),
        gtmContainerId: gtmId.trim(),
        googleTagManagerId: gtmId.trim(),
        metaEnabled,
        googleAnalyticsEnabled: ga4Enabled,
        googleTagManagerEnabled: gtmEnabled,
        gtmEnabled
      });
      if (!res.success) {
        setSaveError(res.error || 'ট্র্যাকিং সেটিংস ডাটাবেজে সংরক্ষণ করা যায়নি। আপনার পরিবর্তনগুলো ফর্মে সংরক্ষিত আছে।');
        return;
      }
      hasEditedRef.current = false;
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err: any) {
      setSaveError(err?.message || 'ট্র্যাকিং সেটিংস সংরক্ষণ করতে ত্রুটি হয়েছে।');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-xl p-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-blue-400" />
            <span>Tracking, Analytics &amp; Conversion Pixels</span>
          </h2>
          <p className="text-xs text-slate-400">
            Configure Meta Pixel, Google Analytics 4, and GTM (Optional — খালি রাখলে ট্র্যাকিং নিরাপদভাবে বন্ধ থাকবে, সাইট বা বিল্ডে কোনো সমস্যা হবে না)।
          </p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || loading}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 shadow cursor-pointer"
        >
          {saving ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : saved ? (
            <Check className="w-4 h-4 text-emerald-300" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          <span>{saving ? 'Saving...' : saved ? 'Saved!' : 'Save Tracking'}</span>
        </button>
      </div>

      {!supabaseReady && (
        <div role="alert" className="p-3.5 rounded-xl bg-amber-950/70 border border-amber-700/70 text-amber-200 text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
          <span>{SUPABASE_NOT_CONFIGURED_MESSAGE}</span>
        </div>
      )}

      {loadError && (
        <div role="alert" className="p-3.5 rounded-xl bg-rose-950/70 border border-rose-800 text-rose-200 text-xs flex items-center justify-between gap-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
            <span>ট্র্যাকিং ডেটা লোড করতে সমস্যা হয়েছে: {loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              hasEditedRef.current = false;
              refreshSettings();
            }}
            className="px-2.5 py-1 rounded bg-rose-900/80 hover:bg-rose-800 text-white font-semibold shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {saveError && (
        <div role="alert" className="p-3.5 rounded-xl bg-rose-950/80 border border-rose-700 text-rose-200 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
          <span>{saveError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Meta Pixel */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Meta Pixel (Facebook Ads)</h3>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={metaEnabled}
                onChange={(e) => {
                  hasEditedRef.current = true;
                  setSaved(false);
                  setMetaEnabled(e.target.checked);
                }}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Pixel ID</label>
            <input
              type="text"
              value={metaPixelId}
              onChange={(e) => {
                hasEditedRef.current = true;
                setSaved(false);
                setMetaPixelId(e.target.value);
              }}
              placeholder="e.g. 1234567890123456"
              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-white text-xs font-mono"
            />
          </div>
        </div>

        {/* Google Analytics 4 */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Google Analytics 4 (GA4)</h3>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={ga4Enabled}
                onChange={(e) => {
                  hasEditedRef.current = true;
                  setSaved(false);
                  setGa4Enabled(e.target.checked);
                }}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Measurement ID</label>
            <input
              type="text"
              value={ga4Id}
              onChange={(e) => {
                hasEditedRef.current = true;
                setSaved(false);
                setGa4Id(e.target.value);
              }}
              placeholder="G-XXXXXXXXXX"
              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-white text-xs font-mono"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
