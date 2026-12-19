import type {
  InterestTag,
  LanguagePreference,
  ReportReason,
  RoomDefinition,
  UserProfile,
} from '../types/sakhi';

export const INTEREST_OPTIONS: InterestTag[] = [
  'Chai & Chill',
  'Study & Career',
  'Wellness & Fitness',
  'Music & Movies',
  'Travel & Stories',
  'Creative Corner',
];

export const LANGUAGE_OPTIONS: LanguagePreference[] = [
  'Any',
  'Hinglish',
  'Hindi',
  'English',
];

export const REPORT_REASONS: ReportReason[] = [
  'Not a woman / Fake profile',
  'Harassment or rude behavior',
  'Inappropriate video or audio',
  'Spam or promotion',
  'Other safety concern',
];

export const TOPIC_ROOMS: RoomDefinition[] = [
  {
    id: 'chai-and-chill',
    title: 'Chai & Chill',
    subtitle: 'Easy evening catch-ups, daily wins, and friendly laughs over a warm cup.',
    category: 'Social',
    language: 'Hinglish',
    hostNote: 'Cameras optional for your first 5 minutes.',
  },
  {
    id: 'study-and-career',
    title: 'Study & Career Desk',
    subtitle: 'Quiet co-working, interview prep, college planning, and career advice.',
    category: 'Focus',
    language: 'English',
    hostNote: 'Keep mics muted while focusing; use chat anytime.',
  },
  {
    id: 'wellness-and-calm',
    title: 'Wellness & Calm',
    subtitle: 'Morning stretches, skincare chats, sleep routines, and honest check-ins.',
    category: 'Wellness',
    language: 'Any',
    hostNote: 'Supportive, judgment-free space.',
  },
  {
    id: 'music-and-movies',
    title: 'Music & Movies Circle',
    subtitle: 'Playlist swaps, comfort films, Bollywood throwbacks, and weekend picks.',
    category: 'Social',
    language: 'Hinglish',
    hostNote: 'Drop your current favourite song in chat.',
  },
  {
    id: 'travel-and-stories',
    title: 'Solo Travel & Stories',
    subtitle: 'Safe trip itineraries, hostel tips, packing lists, and city guides.',
    category: 'Social',
    language: 'English',
    hostNote: 'Share verified stays and practical tips.',
  },
  {
    id: 'creative-corner',
    title: 'Creative Corner',
    subtitle: 'Sketching, journaling, photography, fashion ideas, and small business chats.',
    category: 'Creative',
    language: 'Any',
    hostNote: 'Bring whatever project you are working on.',
  },
];

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateClientId(): string {
  const random = Math.random().toString(36).slice(2, 10);
  return `sk_${Date.now().toString(36)}_${random}`;
}

export function generateRoomCode(length = 6): string {
  let code = '';
  for (let i = 0; i < length; i += 1) {
    const idx = Math.floor(Math.random() * ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET[idx];
  }
  return code;
}

export function normalizeRoomCode(input: string): string {
  return input.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
}

export function isValidRoomCode(input: string): boolean {
  const code = normalizeRoomCode(input);
  return /^[A-Z0-9]{4,12}$/.test(code);
}

export function sanitizeText(input: string, maxLength = 400): string {
  return input.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLength);
}

export function validateProfileInput(input: {
  displayName: string;
  city?: string;
  pledgeAccepted: boolean;
  ageConfirmed: boolean;
}): { valid: boolean; errors: { displayName?: string; pledge?: string; age?: string } } {
  const errors: { displayName?: string; pledge?: string; age?: string } = {};
  const cleanedName = sanitizeText(input.displayName, 32);

  if (cleanedName.length < 2) {
    errors.displayName = 'Please enter a display name (at least 2 characters).';
  } else if (cleanedName.length > 32) {
    errors.displayName = 'Display name must be 32 characters or fewer.';
  }

  if (!input.pledgeAccepted) {
    errors.pledge = 'Please confirm the women-only safe space pledge to continue.';
  }

  if (!input.ageConfirmed) {
    errors.age = 'Please confirm that you are 18 years or older.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export interface MatchCandidate {
  id: string;
  language: LanguagePreference;
  interests: InterestTag[];
  blockedIds: string[];
  joinedAt: number;
}

export function computeMatchScore(a: MatchCandidate, b: MatchCandidate): number {
  let score = 0;

  if (a.language === 'Any' || b.language === 'Any') {
    score += 2;
  } else if (a.language === b.language) {
    score += 5;
  } else if (
    (a.language === 'Hinglish' && (b.language === 'Hindi' || b.language === 'English')) ||
    (b.language === 'Hinglish' && (a.language === 'Hindi' || a.language === 'English'))
  ) {
    score += 3;
  }

  const interestSet = new Set(a.interests);
  for (const tag of b.interests) {
    if (interestSet.has(tag)) {
      score += 2;
    }
  }

  return score;
}

export function findBestMatch(
  seeker: MatchCandidate,
  queue: MatchCandidate[],
): MatchCandidate | null {
  let best: MatchCandidate | null = null;
  let bestScore = -1;

  for (const candidate of queue) {
    if (candidate.id === seeker.id) continue;
    if (seeker.blockedIds.includes(candidate.id)) continue;
    if (candidate.blockedIds.includes(seeker.id)) continue;

    const score = computeMatchScore(seeker, candidate);
    if (
      score > bestScore ||
      (score === bestScore && best !== null && candidate.joinedAt < best.joinedAt)
    ) {
      best = candidate;
      bestScore = score;
    }
  }

  return best;
}

export function formatCallDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function buildInviteUrl(baseUrl: string, roomCode: string): string {
  const cleanCode = normalizeRoomCode(roomCode);
  try {
    const url = new URL(baseUrl);
    url.searchParams.set('room', cleanCode);
    return url.toString();
  } catch {
    return `?room=${encodeURIComponent(cleanCode)}`;
  }
}

export function createDefaultProfile(overrides?: Partial<UserProfile>): UserProfile {
  return {
    id: generateClientId(),
    displayName: '',
    city: '',
    language: 'Hinglish',
    interests: ['Chai & Chill'],
    pledgeAccepted: false,
    ageConfirmed: false,
    blurCameraDefault: false,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}
