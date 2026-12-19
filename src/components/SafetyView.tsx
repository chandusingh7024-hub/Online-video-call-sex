import { useState, type FormEvent } from 'react';
import { Lock, ShieldCheck, Trash2, UserCheck } from 'lucide-react';
import type { InterestTag, LanguagePreference, UserProfile } from '../types/sakhi';
import { INTEREST_OPTIONS, LANGUAGE_OPTIONS, sanitizeText } from '../utils/matching';

interface SafetyViewProps {
  profile: UserProfile;
  blockedIds: string[];
  onUpdateProfile: (next: UserProfile) => void;
  onClearBlocked: () => void;
  onResetAccount: () => void;
}

export function SafetyView({
  profile,
  blockedIds,
  onUpdateProfile,
  onClearBlocked,
  onResetAccount,
}: SafetyViewProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [city, setCity] = useState(profile.city);
  const [language, setLanguage] = useState<LanguagePreference>(profile.language);
  const [interests, setInterests] = useState<InterestTag[]>(profile.interests);
  const [blurCameraDefault, setBlurCameraDefault] = useState(profile.blurCameraDefault);
  const [savedNote, setSavedNote] = useState<string | null>(null);

  const toggleInterest = (tag: InterestTag) => {
    setInterests((prev) =>
      prev.includes(tag)
        ? prev.length > 1
          ? prev.filter((item) => item !== tag)
          : prev
        : prev.length < 4
          ? [...prev, tag]
          : prev,
    );
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeText(displayName, 32);
    if (cleaned.length < 2) {
      setSavedNote('Display name must be at least 2 characters.');
      return;
    }

    onUpdateProfile({
      ...profile,
      displayName: cleaned,
      city: sanitizeText(city, 40),
      language,
      interests,
      blurCameraDefault,
    });
    setSavedNote('Your profile preferences have been saved.');
    window.setTimeout(() => setSavedNote(null), 2500);
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 pb-24 md:pb-14">
      <div className="max-w-3xl mb-10">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ink">
          Safety & profile settings
        </h1>
        <p className="text-sm text-ink-muted mt-2 leading-relaxed">
          Sakhi is designed exclusively for women aged 18 and older. Video and audio flow directly
          between browsers via peer-to-peer WebRTC — nothing is recorded or saved.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-7 bg-surface border border-line rounded-2xl p-6 sm:p-8">
          <h2 className="font-display text-2xl font-semibold text-ink mb-5">Your profile</h2>

          <form onSubmit={handleSave} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="settings-name" className="block text-sm font-medium text-ink mb-1.5">
                  Display name
                </label>
                <input
                  id="settings-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={32}
                  className="w-full min-h-[44px] px-3.5 rounded-lg border border-line bg-canvas text-sm text-ink focus:outline-none focus:ring-2 focus:ring-berry/25 focus:border-berry"
                />
              </div>

              <div>
                <label htmlFor="settings-city" className="block text-sm font-medium text-ink mb-1.5">
                  City (optional)
                </label>
                <input
                  id="settings-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  maxLength={40}
                  className="w-full min-h-[44px] px-3.5 rounded-lg border border-line bg-canvas text-sm text-ink focus:outline-none focus:ring-2 focus:ring-berry/25 focus:border-berry"
                />
              </div>
            </div>

            <div>
              <label htmlFor="settings-lang" className="block text-sm font-medium text-ink mb-1.5">
                Preferred language
              </label>
              <select
                id="settings-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguagePreference)}
                className="w-full min-h-[44px] px-3.5 rounded-lg border border-line bg-canvas text-sm text-ink focus:outline-none focus:ring-2 focus:ring-berry/25 focus:border-berry"
              >
                {LANGUAGE_OPTIONS.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-sm font-medium text-ink mb-2">Interests</span>
              <div className="flex flex-wrap gap-2">
                {INTEREST_OPTIONS.map((tag) => {
                  const active = interests.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleInterest(tag)}
                      className={`min-h-[40px] px-3.5 py-1.5 text-sm font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-berry-soft text-berry border-berry/40'
                          : 'bg-canvas text-ink-muted border-line hover:text-ink'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-start gap-3 cursor-pointer pt-2 border-t border-line">
              <input
                type="checkbox"
                checked={blurCameraDefault}
                onChange={(e) => setBlurCameraDefault(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-berry"
              />
              <span className="text-sm text-ink">
                Enable soft camera blur by default when joining calls
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-berry hover:bg-berry-dark rounded-lg transition-colors cursor-pointer"
              >
                Save Preferences
              </button>
              {savedNote && (
                <span className="text-sm text-ink-muted" role="status">
                  {savedNote}
                </span>
              )}
            </div>
          </form>
        </section>

        <aside className="lg:col-span-5 space-y-6">
          <div className="bg-surface border border-line rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-ink">Community commitments</h2>
            <ul className="space-y-3 text-sm text-ink-muted leading-relaxed">
              <li className="flex items-start gap-3">
                <UserCheck className="w-4 h-4 text-berry mt-1 shrink-0" />
                <span>Women-only & 18+ space. Do not share invite links with strangers or men.</span>
              </li>
              <li className="flex items-start gap-3">
                <Lock className="w-4 h-4 text-berry mt-1 shrink-0" />
                <span>Zero recording or screenshots without explicit consent from everyone on call.</span>
              </li>
              <li className="flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-berry mt-1 shrink-0" />
                <span>Use Report & Block anytime to end a call immediately and prevent re-matching.</span>
              </li>
            </ul>
          </div>

          <div className="bg-surface border border-line rounded-2xl p-6 space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-xl font-semibold text-ink">Blocked list</h2>
              <span className="text-xs text-ink-muted tabular-nums">
                {blockedIds.length} blocked
              </span>
            </div>
            <p className="text-sm text-ink-muted">
              Anyone you block or report is skipped automatically in future random matches.
            </p>
            {blockedIds.length > 0 && (
              <button
                type="button"
                onClick={onClearBlocked}
                className="min-h-[40px] px-4 py-2 text-sm font-medium text-ink bg-surface-muted hover:bg-line/70 rounded-lg transition-colors cursor-pointer"
              >
                Clear Blocked List
              </button>
            )}
            <div className="pt-4 border-t border-line">
              <button
                type="button"
                onClick={onResetAccount}
                className="inline-flex items-center gap-2 min-h-[40px] text-sm font-medium text-berry hover:text-berry-dark cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Sign out and reset local profile
              </button>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
