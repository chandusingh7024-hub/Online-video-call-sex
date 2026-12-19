import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInviteUrl,
  computeMatchScore,
  findBestMatch,
  formatCallDuration,
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
  sanitizeText,
  validateProfileInput,
} from './matching';

test('generateRoomCode returns valid 6-char uppercase code without ambiguous chars', () => {
  const code = generateRoomCode();
  assert.equal(code.length, 6);
  assert.equal(isValidRoomCode(code), true);
  assert.equal(/[01IO]/.test(code), false);
});

test('normalizeRoomCode and isValidRoomCode handle messy user input', () => {
  assert.equal(normalizeRoomCode('  ab-12c  '), 'AB-12C');
  assert.equal(isValidRoomCode('skh482'), true);
  assert.equal(isValidRoomCode('a!b'), false);
  assert.equal(isValidRoomCode(''), false);
});

test('validateProfileInput enforces display name, age, and women-only pledge', () => {
  const invalid = validateProfileInput({
    displayName: 'A',
    pledgeAccepted: false,
    ageConfirmed: false,
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.displayName);
  assert.ok(invalid.errors.pledge);
  assert.ok(invalid.errors.age);

  const valid = validateProfileInput({
    displayName: 'Ananya',
    pledgeAccepted: true,
    ageConfirmed: true,
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('findBestMatch respects mutual blocklists and favors language + interest overlap', () => {
  const seeker = {
    id: 'u1',
    language: 'Hinglish' as const,
    interests: ['Chai & Chill' as const, 'Music & Movies' as const],
    blockedIds: ['u2'],
    joinedAt: 100,
  };

  const blocked = {
    id: 'u2',
    language: 'Hinglish' as const,
    interests: ['Chai & Chill' as const, 'Music & Movies' as const],
    blockedIds: [],
    joinedAt: 50,
  };

  const reverseBlocked = {
    id: 'u3',
    language: 'Hinglish' as const,
    interests: ['Chai & Chill' as const],
    blockedIds: ['u1'],
    joinedAt: 60,
  };

  const weakMatch = {
    id: 'u4',
    language: 'English' as const,
    interests: ['Study & Career' as const],
    blockedIds: [],
    joinedAt: 40,
  };

  const strongMatch = {
    id: 'u5',
    language: 'Hindi' as const,
    interests: ['Chai & Chill' as const],
    blockedIds: [],
    joinedAt: 90,
  };

  assert.equal(findBestMatch(seeker, [blocked, reverseBlocked]), null);
  assert.equal(findBestMatch(seeker, [blocked, reverseBlocked, weakMatch, strongMatch])?.id, 'u5');
  assert.ok(computeMatchScore(seeker, strongMatch) > computeMatchScore(seeker, weakMatch));
});

test('formatCallDuration formats mm:ss and hh:mm:ss with tabular zero padding', () => {
  assert.equal(formatCallDuration(0), '00:00');
  assert.equal(formatCallDuration(65), '01:05');
  assert.equal(formatCallDuration(3661), '01:01:01');
  assert.equal(formatCallDuration(-10), '00:00');
});

test('sanitizeText strips control characters and clamps length', () => {
  assert.equal(sanitizeText('  Hello\u0000 World  ', 10), 'Hello Worl');
});

test('buildInviteUrl attaches normalized room query param', () => {
  const url = buildInviteUrl('https://sakhi.example.com/', '  skh92p ');
  assert.equal(url, 'https://sakhi.example.com/?room=SKH92P');
});
