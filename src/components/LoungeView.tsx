import { useState, type FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff, Link2, Mic, MicOff, Video, VideoOff } from 'lucide-react';
import type { RoomDefinition, ServerStats, UserProfile } from '../types/sakhi';
import { TOPIC_ROOMS, isValidRoomCode, normalizeRoomCode } from '../utils/matching';
import type { ConnectionStatus, MediaState } from '../hooks/useSakhiSession';

interface LoungeViewProps {
  profile: UserProfile;
  stats: ServerStats;
  wsStatus: ConnectionStatus;
  media: MediaState;
  onStartRandomCall: () => void;
  onCreatePrivateRoom: () => void;
  onJoinPrivateRoom: (code: string) => void;
  onJoinTopicRoom: (roomId: string) => void;
  onViewAllRooms: () => void;
  onToggleVideo: () => void;
  onToggleAudio: () => void;
  onToggleBlur: () => void;
}

const ROOM_IMAGES: Record<string, string> = {
  'chai-and-chill': '/src/assets/images/room_chai_chill_1797720799413.jpg',
  'study-and-career': '/src/assets/images/room_study_career_1797720799641.jpg',
  'wellness-and-calm': '/src/assets/images/room_wellness_calm_1797720799917.jpg',
};

function RoomCardImage({ room }: { room: RoomDefinition }) {
  const [failed, setFailed] = useState(false);
  const src = ROOM_IMAGES[room.id];

  if (!src || failed) {
    return (
      <div className="aspect-[4/3] w-full bg-surface-muted flex flex-col items-center justify-center p-6 text-center">
        <span className="font-display text-xl text-ink">{room.title}</span>
        <span className="text-xs text-ink-muted mt-1">{room.category}</span>
      </div>
    );
  }

  return (
    <div className="aspect-[4/3] w-full overflow-hidden bg-surface-muted">
      <img
        src={src}
        alt={room.title}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
      />
    </div>
  );
}

export function LoungeView({
  profile,
  stats,
  wsStatus,
  media,
  onStartRandomCall,
  onCreatePrivateRoom,
  onJoinPrivateRoom,
  onJoinTopicRoom,
  onViewAllRooms,
  onToggleVideo,
  onToggleAudio,
  onToggleBlur,
}: LoungeViewProps) {
  const [joinCode, setJoinCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);

  const handleJoinSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeRoomCode(joinCode);
    if (!isValidRoomCode(cleaned)) {
      setCodeError('Enter a valid room code (4 to 12 letters or numbers).');
      return;
    }
    setCodeError(null);
    onJoinPrivateRoom(cleaned);
  };

  const featuredRooms = TOPIC_ROOMS.slice(0, 3);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 pb-24 md:pb-14 space-y-12">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between bg-surface border border-line rounded-2xl p-6 sm:p-8">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted mb-3">
              <span>Welcome back, {profile.displayName}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {wsStatus === 'connected'
                  ? `${stats.onlineCount} online now`
                  : 'Connecting to lounge...'}
              </span>
              <span className="hidden sm:inline" aria-hidden="true">·</span>
              <span className="hidden sm:inline">{profile.language} preference</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-ink leading-[1.12] text-balance">
              Ready for a warm, real conversation?
            </h1>
            <p className="mt-4 text-base text-ink-muted max-w-xl leading-relaxed">
              Match 1-on-1 with another woman in real time, or create a private invite link to talk
              only with friends you trust.
            </p>
          </div>

          <div className="mt-8 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
            <button
              type="button"
              onClick={onStartRandomCall}
              className="w-full sm:w-auto min-h-[48px] px-6 py-3 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-berry hover:bg-berry-dark rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Video className="w-4 h-4" />
              Start 1-on-1 Video Call
            </button>

            <button
              type="button"
              onClick={onCreatePrivateRoom}
              className="w-full sm:w-auto min-h-[48px] px-5 py-3 inline-flex items-center justify-center gap-2 text-sm font-medium text-ink bg-surface-muted hover:bg-line/70 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Link2 className="w-4 h-4" />
              Create Private Room
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col justify-center bg-surface border border-line rounded-2xl p-6 sm:p-8 gap-6">
          <div>
            <h2 className="font-display text-xl font-semibold text-ink">Join with a room code</h2>
            <p className="text-sm text-ink-muted mt-1">
              Have an invite link or 6-letter code from a friend? Enter it here.
            </p>

            <form onSubmit={handleJoinSubmit} className="mt-4 space-y-2.5" noValidate>
              <label htmlFor="join-room-code" className="sr-only">
                Room code
              </label>
              <div className="flex gap-2">
                <input
                  id="join-room-code"
                  type="text"
                  value={joinCode}
                  onChange={(e) => {
                    setJoinCode(e.target.value.toUpperCase());
                    if (codeError) setCodeError(null);
                  }}
                  placeholder="e.g. SKH482"
                  maxLength={12}
                  className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-lg border border-line bg-canvas font-mono text-sm tracking-wider text-ink placeholder:text-ink-muted/60 focus:outline-none focus:ring-2 focus:ring-berry/25 focus:border-berry"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-ink hover:bg-ink/90 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Join Room
                </button>
              </div>
              {codeError && (
                <p className="text-xs text-berry" role="alert">
                  {codeError}
                </p>
              )}
            </form>
          </div>

          <div className="pt-5 border-t border-line">
            <p className="text-xs font-medium text-ink-muted mb-3">
              Before you enter a call
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={onToggleVideo}
                className={`min-h-[44px] px-2 sm:px-3 py-2 flex items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  media.isVideoOn
                    ? 'bg-berry-soft text-berry border-berry/40'
                    : 'bg-canvas text-ink-muted border-line hover:text-ink'
                }`}
              >
                {media.isVideoOn ? <Video className="w-4 h-4 shrink-0" /> : <VideoOff className="w-4 h-4 shrink-0" />}
                <span>{media.isVideoOn ? 'Cam On' : 'Cam Off'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleAudio}
                className={`min-h-[44px] px-2 sm:px-3 py-2 flex items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  media.isAudioOn
                    ? 'bg-berry-soft text-berry border-berry/40'
                    : 'bg-canvas text-ink-muted border-line hover:text-ink'
                }`}
              >
                {media.isAudioOn ? <Mic className="w-4 h-4 shrink-0" /> : <MicOff className="w-4 h-4 shrink-0" />}
                <span>{media.isAudioOn ? 'Mic On' : 'Muted'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleBlur}
                className={`min-h-[44px] px-2 sm:px-3 py-2 flex items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  media.isBlurred
                    ? 'bg-berry-soft text-berry border-berry/40'
                    : 'bg-canvas text-ink-muted border-line hover:text-ink'
                }`}
              >
                {media.isBlurred ? <EyeOff className="w-4 h-4 shrink-0" /> : <Eye className="w-4 h-4 shrink-0" />}
                <span>{media.isBlurred ? 'Blurred' : 'Clear'}</span>
              </button>
            </div>
            {media.error && (
              <p className="mt-2.5 text-xs text-ink-muted leading-relaxed">{media.error}</p>
            )}
          </div>
        </div>
      </section>

      <section aria-label="Live lounge summary" className="grid grid-cols-2 lg:grid-cols-4 gap-4 border-y border-line py-6">
        <div>
          <p className="text-xs text-ink-muted">Online right now</p>
          <p className="mt-1 font-display text-2xl font-semibold text-ink tabular-nums">
            {stats.onlineCount}
          </p>
        </div>
        <div>
          <p className="text-xs text-ink-muted">Waiting for match</p>
          <p className="mt-1 font-display text-2xl font-semibold text-ink tabular-nums">
            {stats.queueCount}
          </p>
        </div>
        <div>
          <p className="text-xs text-ink-muted">Active private calls</p>
          <p className="mt-1 font-display text-2xl font-semibold text-ink tabular-nums">
            {stats.activeCallRooms}
          </p>
        </div>
        <div>
          <p className="text-xs text-ink-muted">Topic lounges open</p>
          <p className="mt-1 font-display text-2xl font-semibold text-ink tabular-nums">
            {TOPIC_ROOMS.length}
          </p>
        </div>
      </section>

      <section>
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-ink">
              Topic lounges
            </h2>
            <p className="text-sm text-ink-muted mt-1">
              Drop into a calm themed room for video, voice, or chat.
            </p>
          </div>
          <button
            type="button"
            onClick={onViewAllRooms}
            className="min-h-[40px] inline-flex items-center gap-1.5 text-sm font-medium text-berry hover:text-berry-dark transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            View all rooms
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {featuredRooms.map((room) => {
            const count = stats.roomCounts[room.id] ?? 0;
            return (
              <article
                key={room.id}
                className="group bg-surface border border-line rounded-2xl overflow-hidden flex flex-col"
              >
                <RoomCardImage room={room} />
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-ink-muted mb-1.5">
                      <span>{room.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{room.language}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{count} inside</span>
                    </div>
                    <h3 className="font-display text-xl font-semibold text-ink">{room.title}</h3>
                    <p className="mt-1.5 text-sm text-ink-muted leading-relaxed">{room.subtitle}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onJoinTopicRoom(room.id)}
                    className="w-full min-h-[44px] px-4 py-2 text-sm font-medium text-ink bg-surface-muted hover:bg-berry hover:text-white rounded-lg transition-colors cursor-pointer"
                  >
                    Join {room.title}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
