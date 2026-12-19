import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  RefreshCw,
  Send,
  ShieldAlert,
  SkipForward,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import type { CallMode, ChatMessage, PeerSummary, ServerStats, UserProfile } from '../types/sakhi';
import type { CallState, MediaState } from '../hooks/useSakhiSession';
import { TOPIC_ROOMS, buildInviteUrl, formatCallDuration } from '../utils/matching';

interface VideoCallViewProps {
  profile: UserProfile;
  callState: CallState;
  callMode: CallMode;
  activeRoomId: string | null;
  peers: PeerSummary[];
  messages: ChatMessage[];
  localStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  media: MediaState;
  callDurationSec: number;
  stats: ServerStats;
  onToggleVideo: () => void;
  onToggleAudio: () => void;
  onToggleBlur: () => void;
  onFlipCamera: () => void;
  onStartRandom: () => void;
  onCreatePrivate: () => void;
  onLeave: () => void;
  onSendMessage: (text: string) => void;
  onOpenReport: (peer: PeerSummary | null) => void;
}

function StreamVideo({
  stream,
  muted,
  mirrored,
  blurred,
  label,
}: {
  stream: MediaStream | null;
  muted?: boolean;
  mirrored?: boolean;
  blurred?: boolean;
  label: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (el && stream) {
      el.srcObject = stream;
    }
  }, [stream]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted={muted}
      aria-label={label}
      className={`w-full h-full object-cover ${mirrored ? '-scale-x-100' : ''} ${
        blurred ? 'blur-xl scale-105' : ''
      } transition-[filter] duration-200`}
    />
  );
}

function InitialAvatar({ name }: { name: string }) {
  const initial = (name.trim().charAt(0) || 'S').toUpperCase();
  return (
    <div className="w-20 h-20 rounded-full bg-berry/25 border border-berry/40 text-berry-soft flex items-center justify-center font-display text-3xl font-semibold">
      {initial}
    </div>
  );
}

export function VideoCallView({
  profile,
  callState,
  callMode,
  activeRoomId,
  peers,
  messages,
  localStream,
  remoteStreams,
  media,
  callDurationSec,
  stats,
  onToggleVideo,
  onToggleAudio,
  onToggleBlur,
  onFlipCamera,
  onStartRandom,
  onCreatePrivate,
  onLeave,
  onSendMessage,
  onOpenReport,
}: VideoCallViewProps) {
  const [chatOpen, setChatOpen] = useState(true);
  const [draft, setDraft] = useState('');
  const [copied, setCopied] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const inviteLink =
    activeRoomId && callMode === 'private'
      ? buildInviteUrl(window.location.origin + window.location.pathname, activeRoomId)
      : '';

  const topicInfo = TOPIC_ROOMS.find((room) => room.id === activeRoomId);
  const roomTitle =
    callMode === 'topic' && topicInfo
      ? topicInfo.title
      : callMode === 'private' && activeRoomId
        ? `Private Room ${activeRoomId}`
        : callState === 'searching'
          ? 'Finding a match...'
          : '1-on-1 Video Call';

  const handleCopyInvite = async () => {
    if (!inviteLink) return;
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleSend = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onSendMessage(draft);
    setDraft('');
  };

  if (callState === 'idle') {
    return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16 pb-24 md:pb-16">
        <div className="max-w-2xl mx-auto bg-stage text-white rounded-2xl overflow-hidden border border-stage-line">
          <div className="relative aspect-[16/9] bg-stage-surface flex items-center justify-center overflow-hidden">
            {localStream && media.isVideoOn ? (
              <StreamVideo
                stream={localStream}
                muted
                mirrored={media.facingMode === 'user'}
                blurred={media.isBlurred}
                label="Your camera preview"
              />
            ) : (
              <div className="flex flex-col items-center gap-3 p-6 text-center">
                <InitialAvatar name={profile.displayName} />
                <p className="text-sm text-white/75">
                  Camera preview is off. Turn it on to check your frame before joining.
                </p>
              </div>
            )}

            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-black/60 backdrop-blur-md p-1.5 rounded-xl">
              <button
                type="button"
                onClick={onToggleVideo}
                aria-label={media.isVideoOn ? 'Turn camera off' : 'Turn camera on'}
                className={`min-h-[42px] px-3.5 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  media.isVideoOn ? 'bg-white/15 text-white' : 'bg-berry text-white'
                }`}
              >
                {media.isVideoOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                <span>{media.isVideoOn ? 'Cam On' : 'Start Cam'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleAudio}
                aria-label={media.isAudioOn ? 'Mute microphone' : 'Unmute microphone'}
                className={`min-h-[42px] px-3.5 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  media.isAudioOn ? 'bg-white/15 text-white' : 'bg-white/10 text-white/80'
                }`}
              >
                {media.isAudioOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                <span>{media.isAudioOn ? 'Mic On' : 'Muted'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleBlur}
                aria-label={media.isBlurred ? 'Disable camera blur' : 'Enable camera blur'}
                className={`min-h-[42px] px-3.5 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  media.isBlurred ? 'bg-berry text-white' : 'bg-white/10 text-white/80'
                }`}
              >
                {media.isBlurred ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                <span>{media.isBlurred ? 'Blur On' : 'Blur'}</span>
              </button>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-5">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white">
                Start your video call
              </h1>
              <p className="text-sm text-white/70 mt-1.5">
                {stats.onlineCount} {stats.onlineCount === 1 ? 'member' : 'members'} connected right
                now · {stats.queueCount} waiting for a match.
              </p>
              {media.error && (
                <p className="mt-3 text-xs text-berry-soft bg-berry/20 px-3 py-2 rounded-lg">
                  {media.error}
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={onStartRandom}
                className="flex-1 min-h-[48px] px-5 py-3 text-sm font-semibold text-white bg-berry hover:bg-berry-dark rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                Match 1-on-1 Now
              </button>
              <button
                type="button"
                onClick={onCreatePrivate}
                className="flex-1 min-h-[48px] px-5 py-3 text-sm font-medium text-white bg-white/10 hover:bg-white/15 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                Create Private Invite Room
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="bg-stage text-white min-h-[calc(100vh-4rem)] flex flex-col">
      <div className="border-b border-stage-line px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="font-display text-lg font-semibold text-white truncate">{roomTitle}</h1>
          <span className="text-white/30" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-xs text-white/75 tabular-nums whitespace-nowrap">
            {callState === 'searching' ? 'Searching' : formatCallDuration(callDurationSec)}
          </span>
          <span className="hidden sm:inline text-white/30" aria-hidden="true">
            ·
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 text-xs text-white/70 tabular-nums whitespace-nowrap">
            <Users className="w-3.5 h-3.5" />
            {peers.length + 1} in room
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {inviteLink && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="min-h-[38px] px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium bg-white/10 hover:bg-white/15 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-berry-soft" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Link Copied' : 'Copy Invite'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setChatOpen((prev) => !prev)}
            aria-label={chatOpen ? 'Hide room chat' : 'Show room chat'}
            className={`min-h-[38px] px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              chatOpen ? 'bg-berry text-white' : 'bg-white/10 text-white hover:bg-white/15'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Chat</span>
          </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        <div className="flex-1 p-4 sm:p-6 flex flex-col justify-between gap-4 min-h-[380px]">
          {callState === 'searching' ? (
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-stage-surface border border-stage-line p-8 flex flex-col items-center justify-center text-center">
                <div className="w-16 h-16 rounded-full border-2 border-berry/40 border-t-berry animate-spin mb-5" />
                <h2 className="font-display text-2xl font-semibold text-white">
                  Waiting for another woman to join
                </h2>
                <p className="text-sm text-white/70 max-w-sm mt-2 leading-relaxed">
                  You are live in the real matching queue ({stats.queueCount} waiting). To test or
                  call a friend immediately, start a private invite room and share the link.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={onCreatePrivate}
                    className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-berry hover:bg-berry-dark rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Switch to Private Room
                  </button>
                  <button
                    type="button"
                    onClick={onLeave}
                    className="min-h-[44px] px-4 py-2 text-sm font-medium text-white/80 bg-white/10 hover:bg-white/15 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Cancel Search
                  </button>
                </div>
              </div>

              <div className="relative rounded-2xl bg-stage-surface border border-stage-line overflow-hidden min-h-[240px] flex items-center justify-center">
                {localStream && media.isVideoOn ? (
                  <StreamVideo
                    stream={localStream}
                    muted
                    mirrored={media.facingMode === 'user'}
                    blurred={media.isBlurred}
                    label="Your local video"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-center p-4">
                    <InitialAvatar name={profile.displayName} />
                    <span className="text-sm text-white/75">Camera off</span>
                  </div>
                )}
                <div className="absolute bottom-3 left-3 bg-black/60 backdrop-blur-sm px-3 py-1 rounded-md text-xs text-white">
                  You · {profile.displayName}
                  {media.isBlurred ? ' · Blurred' : ''}
                </div>
              </div>
            </div>
          ) : (
            <div
              className={`flex-1 grid gap-4 ${
                peers.length === 0
                  ? 'grid-cols-1 lg:grid-cols-2'
                  : peers.length === 1
                    ? 'grid-cols-1 md:grid-cols-2'
                    : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
              }`}
            >
              {peers.length === 0 && (
                <div className="rounded-2xl bg-stage-surface border border-stage-line p-8 flex flex-col items-center justify-center text-center">
                  <InitialAvatar name={callMode === 'private' ? activeRoomId || 'S' : 'S'} />
                  <h2 className="font-display text-2xl font-semibold text-white mt-4">
                    {callMode === 'private'
                      ? `Share code ${activeRoomId}`
                      : 'Waiting for friends to join this room'}
                  </h2>
                  <p className="text-sm text-white/70 max-w-sm mt-2 leading-relaxed">
                    {callMode === 'private'
                      ? 'Send the invite link to a friend or open it in another browser tab to start your live peer-to-peer video call.'
                      : 'You can send messages in the live chat panel while others arrive.'}
                  </p>
                  {inviteLink && (
                    <div className="mt-5 w-full max-w-sm flex items-center gap-2 bg-black/35 border border-stage-line rounded-lg p-2">
                      <span className="flex-1 text-left font-mono text-xs text-white/85 truncate pl-2">
                        {inviteLink}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyInvite}
                        className="min-h-[36px] px-3 py-1.5 text-xs font-medium bg-berry hover:bg-berry-dark rounded-md text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {copied ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {peers.map((peer) => {
                const remoteStream = remoteStreams[peer.id] ?? null;
                return (
                  <div
                    key={peer.id}
                    className="relative rounded-2xl bg-stage-surface border border-stage-line overflow-hidden min-h-[260px] flex items-center justify-center"
                  >
                    {remoteStream && peer.isVideoOn ? (
                      <StreamVideo
                        stream={remoteStream}
                        blurred={peer.isBlurred}
                        label={`Video feed from ${peer.displayName}`}
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-2 text-center p-4">
                        <InitialAvatar name={peer.displayName} />
                        <span className="text-sm text-white/80 font-medium">{peer.displayName}</span>
                        <span className="text-xs text-white/55">
                          {peer.isVideoOn ? 'Connecting video stream...' : 'Camera turned off'}
                        </span>
                      </div>
                    )}

                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-3 flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-white truncate">
                        {peer.displayName}
                        {peer.city ? ` · ${peer.city}` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenReport(peer)}
                        aria-label={`Report ${peer.displayName}`}
                        className="min-h-[32px] px-2.5 rounded-md bg-black/50 hover:bg-berry text-white/90 text-xs inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>Report</span>
                      </button>
                    </div>
                  </div>
                );
              })}

              <div className="relative rounded-2xl bg-stage-surface border border-stage-line overflow-hidden min-h-[240px] flex items-center justify-center">
                {localStream && media.isVideoOn ? (
                  <StreamVideo
                    stream={localStream}
                    muted
                    mirrored={media.facingMode === 'user'}
                    blurred={media.isBlurred}
                    label="Your local video"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-center p-4">
                    <InitialAvatar name={profile.displayName} />
                    <span className="text-sm text-white/75">Camera off</span>
                  </div>
                )}

                <div className="absolute bottom-3 left-3 bg-black/60 backdrop-blur-sm px-3 py-1 rounded-md text-xs text-white">
                  You · {profile.displayName}
                  {media.isBlurred ? ' · Blurred' : ''}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 pt-2 pb-16 md:pb-2">
            <button
              type="button"
              onClick={onToggleAudio}
              aria-label={media.isAudioOn ? 'Mute microphone' : 'Unmute microphone'}
              className={`min-h-[48px] px-4 rounded-xl inline-flex items-center gap-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                media.isAudioOn
                  ? 'bg-stage-surface hover:bg-white/15 text-white border border-stage-line'
                  : 'bg-berry text-white'
              }`}
            >
              {media.isAudioOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              <span className="hidden sm:inline">{media.isAudioOn ? 'Mute' : 'Unmute'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleVideo}
              aria-label={media.isVideoOn ? 'Turn camera off' : 'Turn camera on'}
              className={`min-h-[48px] px-4 rounded-xl inline-flex items-center gap-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                media.isVideoOn
                  ? 'bg-stage-surface hover:bg-white/15 text-white border border-stage-line'
                  : 'bg-berry text-white'
              }`}
            >
              {media.isVideoOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
              <span className="hidden sm:inline">{media.isVideoOn ? 'Stop Video' : 'Start Video'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleBlur}
              aria-label={media.isBlurred ? 'Remove camera blur' : 'Blur my camera'}
              className={`min-h-[48px] px-4 rounded-xl inline-flex items-center gap-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                media.isBlurred
                  ? 'bg-berry-soft text-berry'
                  : 'bg-stage-surface hover:bg-white/15 text-white border border-stage-line'
              }`}
            >
              {media.isBlurred ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              <span className="hidden sm:inline">{media.isBlurred ? 'Unblur' : 'Blur'}</span>
            </button>

            <button
              type="button"
              onClick={onFlipCamera}
              aria-label="Switch camera"
              className="min-h-[48px] px-3.5 rounded-xl bg-stage-surface hover:bg-white/15 text-white border border-stage-line inline-flex items-center gap-2 text-sm font-medium transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            {callMode === 'random' && (
              <button
                type="button"
                onClick={onStartRandom}
                className="min-h-[48px] px-4 rounded-xl bg-stage-surface hover:bg-white/15 text-white border border-stage-line inline-flex items-center gap-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <SkipForward className="w-4 h-4" />
                <span>Next</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenReport(peers[0] ?? null)}
              className="min-h-[48px] px-4 rounded-xl bg-stage-surface hover:bg-white/15 text-white border border-stage-line inline-flex items-center gap-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShieldAlert className="w-4 h-4" />
              <span className="hidden sm:inline">Report</span>
            </button>

            <button
              type="button"
              onClick={onLeave}
              className="min-h-[48px] px-5 rounded-xl bg-red-700 hover:bg-red-800 text-white inline-flex items-center gap-2 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <PhoneOff className="w-4 h-4" />
              <span>Leave</span>
            </button>
          </div>
        </div>

        {chatOpen && (
          <aside
            aria-label="Room chat"
            className="w-full lg:w-80 xl:w-96 border-t lg:border-t-0 lg:border-l border-stage-line bg-stage-surface flex flex-col max-h-[340px] lg:max-h-none pb-[60px] lg:pb-0"
          >
            <div className="px-4 py-3 border-b border-stage-line flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Live Room Chat</h2>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                aria-label="Close chat panel"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.length === 0 ? (
                <p className="text-xs text-white/55 leading-relaxed">
                  {activeRoomId
                    ? 'Say hello in the chat. Messages are synced live with everyone in this room.'
                    : 'Join a room or wait for a match to start chatting.'}
                </p>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={
                      msg.system
                        ? 'text-xs text-white/60 italic py-1'
                        : msg.senderId === profile.id
                          ? 'bg-berry/25 border border-berry/35 rounded-xl px-3 py-2 ml-6'
                          : 'bg-white/5 border border-stage-line rounded-xl px-3 py-2 mr-6'
                    }
                  >
                    {!msg.system && (
                      <div className="flex items-baseline justify-between gap-2 mb-0.5">
                        <span className="text-xs font-semibold text-berry-soft">
                          {msg.senderId === profile.id ? 'You' : msg.senderName}
                        </span>
                        <span className="text-[10px] text-white/45 font-mono tabular-nums">
                          {new Date(msg.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    )}
                    <p className="text-sm text-white/95 break-words">{msg.text}</p>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            <form
              onSubmit={handleSend}
              className="p-3 border-t border-stage-line flex items-center gap-2"
            >
              <label htmlFor="call-chat-input" className="sr-only">
                Send a message
              </label>
              <input
                id="call-chat-input"
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                disabled={!activeRoomId}
                placeholder={activeRoomId ? 'Write a message...' : 'Connect to chat'}
                maxLength={400}
                className="flex-1 min-w-0 min-h-[42px] px-3 rounded-lg bg-stage border border-stage-line text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-berry disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!activeRoomId || !draft.trim()}
                aria-label="Send message"
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-lg bg-berry hover:bg-berry-dark disabled:opacity-40 text-white transition-colors cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </aside>
        )}
      </div>
    </main>
  );
}
