import { useState, type FormEvent } from 'react';
import { Lock, ShieldCheck, Video } from 'lucide-react';
import type { InterestTag, LanguagePreference, UserProfile } from '../types/sakhi';
import {
  INTEREST_OPTIONS,
  LANGUAGE_OPTIONS,
  createDefaultProfile,
  sanitizeText,
  validateProfileInput,
} from '../utils/matching';

interface OnboardingGateProps {
  onComplete: (profile: UserProfile) => void;
  initialRoomCode?: string | null;
}

const HERO_IMAGE = '/src/assets/images/hero_sakhi_call_1797720799512.jpg';

export function OnboardingGate({ onComplete, initialRoomCode }: OnboardingGateProps) {
  const [displayName, setDisplayName] = useState('');
  const [city, setCity] = useState('');
  const [language, setLanguage] = useState<LanguagePreference>('Hinglish');
  const [interests, setInterests] = useState<InterestTag[]>(['Chai & Chill']);
  const [blurCameraDefault, setBlurCameraDefault] = useState(false);
  const [pledgeAccepted, setPledgeAccepted] = useState(false);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [errors, setErrors] = useState<{ displayName?: string; pledge?: string; age?: string }>({});
  const [imgFailed, setImgFailed] = useState(false);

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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const validation = validateProfileInput({
      displayName,
      city,
      pledgeAccepted,
      ageConfirmed,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    onComplete(
      createDefaultProfile({
        displayName: sanitizeText(displayName, 32),
        city: sanitizeText(city, 40),
        language,
        interests,
        blurCameraDefault,
        pledgeAccepted: true,
        ageConfirmed: true,
      }),
    );
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <header className="h-16 border-b border-line bg-canvas">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          <span className="font-display text-2xl font-semibold tracking-tight text-ink whitespace-nowrap shrink-0">
            Sakhi
          </span>
          <div className="hidden sm:flex items-center gap-6 text-xs text-ink-muted">
            <span className="whitespace-nowrap">Women-only space</span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">18+ verified pledge</span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">Peer-to-peer WebRTC</span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-14 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <section className="lg:col-span-6 flex flex-col justify-between gap-6">
            <div>
              <p className="text-sm font-medium text-berry mb-3">
                {initialRoomCode
                  ? `You have an invite to room ${initialRoomCode}`
                  : 'Private & calm video calls for women'}
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-ink leading-[1.1] text-balance">
                A safe space to talk face to face.
              </h1>
              <p className="mt-4 text-base text-ink-muted max-w-xl leading-relaxed">
                Start instant 1-on-1 video calls, share a private room link with friends, or unwind
                in topic lounges — designed exclusively for women with built-in privacy controls.
              </p>
            </div>

            <div className="relative rounded-2xl overflow-hidden bg-surface-muted border border-line aspect-[4/3] lg:flex-1 lg:min-h-[340px]">
              {!imgFailed ? (
                <img
                  src={HERO_IMAGE}
                  alt="A smiling woman on a relaxed sunlit video call on her laptop"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-surface-muted via-canvas to-berry-soft/40">
                  <Video className="w-10 h-10 text-berry mb-3" />
                  <p className="font-display text-xl text-ink">Sakhi Live Video Lounge</p>
                  <p className="text-sm text-ink-muted mt-1">Safe, respectful conversations</p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-5 text-white">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" />
                    Instant report & block
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="w-4 h-4" />
                    Optional camera blur
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section className="lg:col-span-6 flex items-stretch">
            <div className="w-full bg-surface rounded-2xl border border-line p-6 sm:p-8 flex flex-col justify-center">
              <div>
                <h2 className="font-display text-2xl font-semibold text-ink">
                  Set up your Sakhi profile
                </h2>
                <p className="text-sm text-ink-muted mt-1">
                  Pick a first name or nickname. You never need to share your phone number or email.
                </p>

                <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="sakhi-name" className="block text-sm font-medium text-ink mb-1.5">
                        Display name
                      </label>
                      <input
                        id="sakhi-name"
                        type="text"
                        value={displayName}
                        onChange={(e) => {
                          setDisplayName(e.target.value);
                          if (errors.displayName) setErrors((p) => ({ ...p, displayName: undefined }));
                        }}
                        placeholder="e.g. Ananya, Riya"
                        maxLength={32}
                        className="w-full min-h-[44px] px-3.5 rounded-lg border border-line bg-canvas text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none focus:ring-2 focus:ring-berry/25 focus:border-berry"
                      />
                      {errors.displayName && (
                        <p className="mt-1.5 text-xs text-berry" role="alert">
                          {errors.displayName}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="sakhi-city" className="block text-sm font-medium text-ink mb-1.5">
                        City (optional)
                      </label>
                      <input
                        id="sakhi-city"
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="e.g. Jaipur, Delhi"
                        maxLength={40}
                        className="w-full min-h-[44px] px-3.5 rounded-lg border border-line bg-canvas text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none focus:ring-2 focus:ring-berry/25 focus:border-berry"
                      />
                    </div>
                  </div>

                  <div>
                    <span className="block text-sm font-medium text-ink mb-2">
                      Preferred language
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {LANGUAGE_OPTIONS.map((lang) => {
                        const selected = language === lang;
                        return (
                          <button
                            key={lang}
                            type="button"
                            onClick={() => setLanguage(lang)}
                            className={`min-h-[42px] px-3 py-2 text-sm font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                              selected
                                ? 'bg-berry text-white border-berry'
                                : 'bg-canvas text-ink border-line hover:border-ink-muted'
                            }`}
                          >
                            {lang}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between mb-2">
                      <span className="text-sm font-medium text-ink">Topics you enjoy</span>
                      <span className="text-xs text-ink-muted">Choose up to 4</span>
                    </div>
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
                                : 'bg-canvas text-ink-muted border-line hover:text-ink hover:border-ink-muted/60'
                            }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-2 space-y-3 border-t border-line">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={blurCameraDefault}
                        onChange={(e) => setBlurCameraDefault(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-line accent-berry shrink-0"
                      />
                      <span className="text-sm text-ink">
                        Start with my camera softly blurred until I tap reveal
                      </span>
                    </label>

                    <div>
                      <label className="flex items-start gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={pledgeAccepted}
                          onChange={(e) => {
                            setPledgeAccepted(e.target.checked);
                            if (errors.pledge) setErrors((p) => ({ ...p, pledge: undefined }));
                          }}
                          className="mt-0.5 h-4 w-4 rounded border-line accent-berry shrink-0"
                        />
                        <span className="text-sm text-ink">
                          I confirm I identify as a woman and agree to keep Sakhi respectful,
                          private, and free from recording or harassment.
                        </span>
                      </label>
                      {errors.pledge && (
                        <p className="mt-1 ml-7 text-xs text-berry" role="alert">
                          {errors.pledge}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="flex items-start gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={ageConfirmed}
                          onChange={(e) => {
                            setAgeConfirmed(e.target.checked);
                            if (errors.age) setErrors((p) => ({ ...p, age: undefined }));
                          }}
                          className="mt-0.5 h-4 w-4 rounded border-line accent-berry shrink-0"
                        />
                        <span className="text-sm text-ink">I am 18 years of age or older.</span>
                      </label>
                      {errors.age && (
                        <p className="mt-1 ml-7 text-xs text-berry" role="alert">
                          {errors.age}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[48px] px-5 py-3 text-sm font-semibold text-white bg-berry hover:bg-berry-dark rounded-lg transition-colors cursor-pointer"
                  >
                    {initialRoomCode ? `Join Room ${initialRoomCode}` : 'Enter Sakhi Lounge'}
                  </button>
                </form>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
