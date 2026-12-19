/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import type { ActiveView, PeerSummary, UserProfile } from './types/sakhi';
import { createDefaultProfile, generateRoomCode, isValidRoomCode, normalizeRoomCode } from './utils/matching';
import { useSakhiSession } from './hooks/useSakhiSession';
import { TopBar } from './components/TopBar';
import { OnboardingGate } from './components/OnboardingGate';
import { LoungeView } from './components/LoungeView';
import { RoomsView } from './components/RoomsView';
import { VideoCallView } from './components/VideoCallView';
import { SafetyView } from './components/SafetyView';
import { ReportModal } from './components/ReportModal';

const STORAGE_PROFILE_KEY = 'sakhi_profile_v1';
const STORAGE_BLOCKED_KEY = 'sakhi_blocked_v1';

function readInitialProfile(): UserProfile | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const saved = window.localStorage.getItem(STORAGE_PROFILE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as UserProfile;
      if (parsed?.id && parsed?.displayName && parsed?.pledgeAccepted) {
        return parsed;
      }
    }
    if (params.get('autostart') === '1') {
      return createDefaultProfile({
        displayName: 'Meera',
        city: 'Jaipur',
        language: 'Hinglish',
        interests: ['Chai & Chill', 'Study & Career'],
        pledgeAccepted: true,
        ageConfirmed: true,
      });
    }
  } catch {
    // Ignore storage failures
  }
  return null;
}

function readBlockedIds(): string[] {
  try {
    const saved = window.localStorage.getItem(STORAGE_BLOCKED_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [profile, setProfile] = useState<UserProfile | null>(() => readInitialProfile());
  const [blockedIds, setBlockedIds] = useState<string[]>(() => readBlockedIds());
  const [activeView, setActiveView] = useState<ActiveView>('lounge');
  const [pendingRoomCode, setPendingRoomCode] = useState<string | null>(() => {
    const code = new URLSearchParams(window.location.search).get('room');
    if (!code) return null;
    const normalized = normalizeRoomCode(code);
    return isValidRoomCode(normalized) ? normalized : null;
  });
  const [reportTarget, setReportTarget] = useState<PeerSummary | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const session = useSakhiSession(profile, blockedIds);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast((prev) => (prev === message ? null : prev)), 3200);
  };

  useEffect(() => {
    if (profile && pendingRoomCode && session.wsStatus === 'connected') {
      const code = pendingRoomCode;
      setPendingRoomCode(null);
      session.joinRoom(code, 'private');
      setActiveView('call');
    }
  }, [pendingRoomCode, profile, session]);

  const handleCompleteOnboarding = (nextProfile: UserProfile) => {
    setProfile(nextProfile);
    try {
      window.localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(nextProfile));
    } catch {
      // Ignore storage failures
    }
    if (pendingRoomCode) {
      setActiveView('call');
    } else {
      setActiveView('lounge');
    }
  };

  const handleUpdateProfile = (nextProfile: UserProfile) => {
    setProfile(nextProfile);
    try {
      window.localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(nextProfile));
    } catch {
      // Ignore storage failures
    }
  };

  const handleStartRandomCall = () => {
    session.joinRandomQueue();
    setActiveView('call');
  };

  const handleCreatePrivateRoom = () => {
    const code = generateRoomCode(6);
    session.joinRoom(code, 'private');
    setActiveView('call');
    showToast(`Private room ${code} created. Share the invite link to connect.`);
  };

  const handleJoinPrivateRoom = (code: string) => {
    session.joinRoom(code, 'private');
    setActiveView('call');
  };

  const handleJoinTopicRoom = (roomId: string) => {
    session.joinRoom(roomId, 'topic');
    setActiveView('call');
  };

  const handleLeaveCall = () => {
    session.leaveCall();
    setActiveView('lounge');
  };

  const handleReportSubmitted = (reportedPeerId: string, message: string) => {
    setReportOpen(false);
    setReportTarget(null);
    if (reportedPeerId) {
      const updated = Array.from(new Set([...blockedIds, reportedPeerId]));
      setBlockedIds(updated);
      try {
        window.localStorage.setItem(STORAGE_BLOCKED_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage failures
      }
      session.blockPeer(reportedPeerId);
    }
    session.leaveCall();
    setActiveView('lounge');
    showToast(message);
  };

  const handleClearBlocked = () => {
    setBlockedIds([]);
    try {
      window.localStorage.removeItem(STORAGE_BLOCKED_KEY);
    } catch {
      // Ignore storage failures
    }
    showToast('Blocked list cleared.');
  };

  const handleResetAccount = () => {
    session.leaveCall();
    session.stopLocalMedia();
    setProfile(null);
    setActiveView('lounge');
    try {
      window.localStorage.removeItem(STORAGE_PROFILE_KEY);
    } catch {
      // Ignore storage failures
    }
  };

  if (!profile) {
    return (
      <OnboardingGate
        onComplete={handleCompleteOnboarding}
        initialRoomCode={pendingRoomCode}
      />
    );
  }

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <TopBar
        activeView={activeView}
        onNavigate={setActiveView}
        onStartCall={() => {
          if (session.callState !== 'idle') {
            setActiveView('call');
          } else {
            handleStartRandomCall();
          }
        }}
        inCall={session.callState !== 'idle'}
      />

      {activeView === 'lounge' && (
        <LoungeView
          profile={profile}
          stats={session.stats}
          wsStatus={session.wsStatus}
          media={session.media}
          onStartRandomCall={handleStartRandomCall}
          onCreatePrivateRoom={handleCreatePrivateRoom}
          onJoinPrivateRoom={handleJoinPrivateRoom}
          onJoinTopicRoom={handleJoinTopicRoom}
          onViewAllRooms={() => setActiveView('rooms')}
          onToggleVideo={() => void session.toggleVideo()}
          onToggleAudio={() => void session.toggleAudio()}
          onToggleBlur={session.toggleBlur}
        />
      )}

      {activeView === 'rooms' && (
        <RoomsView
          stats={session.stats}
          onJoinTopicRoom={handleJoinTopicRoom}
          onCreatePrivateRoom={handleCreatePrivateRoom}
        />
      )}

      {activeView === 'call' && (
        <VideoCallView
          profile={profile}
          callState={session.callState}
          callMode={session.callMode}
          activeRoomId={session.activeRoomId}
          peers={session.peers}
          messages={session.messages}
          localStream={session.localStream}
          remoteStreams={session.remoteStreams}
          media={session.media}
          callDurationSec={session.callDurationSec}
          stats={session.stats}
          onToggleVideo={() => void session.toggleVideo()}
          onToggleAudio={() => void session.toggleAudio()}
          onToggleBlur={session.toggleBlur}
          onFlipCamera={() => void session.flipCamera()}
          onStartRandom={handleStartRandomCall}
          onCreatePrivate={handleCreatePrivateRoom}
          onLeave={handleLeaveCall}
          onSendMessage={session.sendMessage}
          onOpenReport={(peer) => {
            setReportTarget(peer);
            setReportOpen(true);
          }}
        />
      )}

      {activeView === 'safety' && (
        <SafetyView
          profile={profile}
          blockedIds={blockedIds}
          onUpdateProfile={handleUpdateProfile}
          onClearBlocked={handleClearBlocked}
          onResetAccount={handleResetAccount}
        />
      )}

      <ReportModal
        open={reportOpen}
        peer={reportTarget}
        roomId={session.activeRoomId ?? 'lounge'}
        reporterId={profile.id}
        onClose={() => {
          setReportOpen(false);
          setReportTarget(null);
        }}
        onSubmitted={handleReportSubmitted}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-ink text-white text-sm px-4 py-2.5 rounded-lg shadow-lg max-w-[calc(100vw-2rem)] text-center"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
