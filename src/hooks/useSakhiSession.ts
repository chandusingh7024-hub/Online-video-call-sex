import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CallMode,
  ChatMessage,
  PeerSummary,
  ServerStats,
  UserProfile,
} from '../types/sakhi';
import { normalizeRoomCode } from '../utils/matching';

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'offline';
export type CallState = 'idle' | 'searching' | 'waiting-room' | 'in-room';

export interface MediaState {
  isVideoOn: boolean;
  isAudioOn: boolean;
  isBlurred: boolean;
  facingMode: 'user' | 'environment';
  error: string | null;
  permissionState: 'idle' | 'granted' | 'denied' | 'unavailable';
}

export function useSakhiSession(profile: UserProfile | null, blockedIds: string[]) {
  const [wsStatus, setWsStatus] = useState<ConnectionStatus>('connecting');
  const [stats, setStats] = useState<ServerStats>({
    onlineCount: 0,
    queueCount: 0,
    activeCallRooms: 0,
    roomCounts: {},
  });
  const [callState, setCallState] = useState<CallState>('idle');
  const [callMode, setCallMode] = useState<CallMode>('random');
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [peers, setPeers] = useState<PeerSummary[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [media, setMedia] = useState<MediaState>({
    isVideoOn: false,
    isAudioOn: false,
    isBlurred: profile?.blurCameraDefault ?? false,
    facingMode: 'user',
    error: null,
    permissionState: 'idle',
  });
  const [callDurationSec, setCallDurationSec] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const mediaRef = useRef<MediaState>(media);
  const profileRef = useRef<UserProfile | null>(profile);
  const blockedRef = useRef<string[]>(blockedIds);
  const activeRoomRef = useRef<string | null>(activeRoomId);

  useEffect(() => {
    mediaRef.current = media;
  }, [media]);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    blockedRef.current = blockedIds;
  }, [blockedIds]);

  useEffect(() => {
    activeRoomRef.current = activeRoomId;
  }, [activeRoomId]);

  const sendWs = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  const closePeerConnection = useCallback((peerId: string) => {
    const pc = peerConnectionsRef.current.get(peerId);
    if (pc) {
      try {
        pc.onicecandidate = null;
        pc.ontrack = null;
        pc.onconnectionstatechange = null;
        pc.close();
      } catch {
        // Ignore close errors
      }
      peerConnectionsRef.current.delete(peerId);
    }
    setRemoteStreams((prev) => {
      if (!prev[peerId]) return prev;
      const next = { ...prev };
      delete next[peerId];
      return next;
    });
  }, []);

  const closeAllPeerConnections = useCallback(() => {
    for (const peerId of Array.from(peerConnectionsRef.current.keys())) {
      closePeerConnection(peerId);
    }
  }, [closePeerConnection]);

  const getOrCreatePeerConnection = useCallback(
    (peerId: string): RTCPeerConnection => {
      const existing = peerConnectionsRef.current.get(peerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });

      const stream = localStreamRef.current;
      if (stream) {
        for (const track of stream.getTracks()) {
          pc.addTrack(track, stream);
        }
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendWs({
            type: 'webrtc:signal',
            targetId: peerId,
            signal: { type: 'candidate', candidate: event.candidate },
          });
        }
      };

      pc.ontrack = (event) => {
        const [streamObj] = event.streams;
        if (streamObj) {
          setRemoteStreams((prev) => ({ ...prev, [peerId]: streamObj }));
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          closePeerConnection(peerId);
        }
      };

      peerConnectionsRef.current.set(peerId, pc);
      return pc;
    },
    [closePeerConnection, sendWs],
  );

  const createAndSendOffer = useCallback(
    async (peerId: string) => {
      try {
        const pc = getOrCreatePeerConnection(peerId);
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        });
        await pc.setLocalDescription(offer);
        sendWs({
          type: 'webrtc:signal',
          targetId: peerId,
          signal: { type: 'offer', sdp: offer },
        });
      } catch (err) {
        console.warn('WebRTC offer error:', err);
      }
    },
    [getOrCreatePeerConnection, sendWs],
  );

  const attachLocalTracksToPeers = useCallback((stream: MediaStream) => {
    for (const pc of peerConnectionsRef.current.values()) {
      const senders = pc.getSenders();
      for (const track of stream.getTracks()) {
        const existingSender = senders.find((s) => s.track?.kind === track.kind);
        if (existingSender) {
          void existingSender.replaceTrack(track);
        } else {
          pc.addTrack(track, stream);
        }
      }
    }
  }, []);

  const stopLocalMedia = useCallback(() => {
    const stream = localStreamRef.current;
    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
      setLocalStream(null);
    }
    setMedia((prev) => ({ ...prev, isVideoOn: false, isAudioOn: false }));
    sendWs({
      type: 'media:state',
      isVideoOn: false,
      isAudioOn: false,
      isBlurred: mediaRef.current.isBlurred,
    });
  }, [sendWs]);

  const startLocalMedia = useCallback(
    async (options?: { video?: boolean; audio?: boolean; facingMode?: 'user' | 'environment' }) => {
      const wantVideo = options?.video ?? true;
      const wantAudio = options?.audio ?? true;
      const facing = options?.facingMode ?? mediaRef.current.facingMode;

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setMedia((prev) => ({
          ...prev,
          permissionState: 'unavailable',
          error: 'Camera and microphone access are not supported in this browser. You can still use text chat.',
        }));
        return null;
      }

      try {
        const oldStream = localStreamRef.current;
        if (oldStream) {
          for (const track of oldStream.getTracks()) track.stop();
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: wantVideo ? { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } } : false,
          audio: wantAudio ? { echoCancellation: true, noiseSuppression: true } : false,
        });

        localStreamRef.current = stream;
        setLocalStream(stream);
        attachLocalTracksToPeers(stream);

        const nextMedia: MediaState = {
          isVideoOn: stream.getVideoTracks().some((t) => t.enabled),
          isAudioOn: stream.getAudioTracks().some((t) => t.enabled),
          isBlurred: mediaRef.current.isBlurred,
          facingMode: facing,
          error: null,
          permissionState: 'granted',
        };
        setMedia(nextMedia);
        sendWs({
          type: 'media:state',
          isVideoOn: nextMedia.isVideoOn,
          isAudioOn: nextMedia.isAudioOn,
          isBlurred: nextMedia.isBlurred,
        });
        return stream;
      } catch (err) {
        const message =
          err instanceof DOMException && err.name === 'NotAllowedError'
            ? 'Camera or microphone permission was denied. Allow access in browser settings or continue in chat mode.'
            : 'No camera detected right now. You can still join rooms with live text chat.';
        setMedia((prev) => ({
          ...prev,
          isVideoOn: false,
          isAudioOn: false,
          permissionState: err instanceof DOMException && err.name === 'NotAllowedError' ? 'denied' : 'unavailable',
          error: message,
        }));
        return null;
      }
    },
    [attachLocalTracksToPeers, sendWs],
  );

  const toggleVideo = useCallback(async () => {
    const stream = localStreamRef.current;
    if (!stream || stream.getVideoTracks().length === 0) {
      await startLocalMedia({ video: true, audio: mediaRef.current.isAudioOn || true });
      return;
    }
    const nextEnabled = !mediaRef.current.isVideoOn;
    for (const track of stream.getVideoTracks()) {
      track.enabled = nextEnabled;
    }
    setMedia((prev) => ({ ...prev, isVideoOn: nextEnabled }));
    sendWs({
      type: 'media:state',
      isVideoOn: nextEnabled,
      isAudioOn: mediaRef.current.isAudioOn,
      isBlurred: mediaRef.current.isBlurred,
    });
  }, [sendWs, startLocalMedia]);

  const toggleAudio = useCallback(async () => {
    const stream = localStreamRef.current;
    if (!stream || stream.getAudioTracks().length === 0) {
      await startLocalMedia({ video: mediaRef.current.isVideoOn, audio: true });
      return;
    }
    const nextEnabled = !mediaRef.current.isAudioOn;
    for (const track of stream.getAudioTracks()) {
      track.enabled = nextEnabled;
    }
    setMedia((prev) => ({ ...prev, isAudioOn: nextEnabled }));
    sendWs({
      type: 'media:state',
      isVideoOn: mediaRef.current.isVideoOn,
      isAudioOn: nextEnabled,
      isBlurred: mediaRef.current.isBlurred,
    });
  }, [sendWs, startLocalMedia]);

  const toggleBlur = useCallback(() => {
    setMedia((prev) => {
      const next = !prev.isBlurred;
      sendWs({
        type: 'media:state',
        isVideoOn: prev.isVideoOn,
        isAudioOn: prev.isAudioOn,
        isBlurred: next,
      });
      return { ...prev, isBlurred: next };
    });
  }, [sendWs]);

  const flipCamera = useCallback(async () => {
    const nextFacing = mediaRef.current.facingMode === 'user' ? 'environment' : 'user';
    await startLocalMedia({
      video: true,
      audio: mediaRef.current.isAudioOn,
      facingMode: nextFacing,
    });
  }, [startLocalMedia]);

  // Connect WebSocket when profile exists
  useEffect(() => {
    if (!profile) return;

    let cancelled = false;

    const connect = () => {
      if (cancelled) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) return;
        setWsStatus('connected');
        const p = profileRef.current;
        if (p) {
          ws.send(
            JSON.stringify({
              type: 'hello',
              clientId: p.id,
              displayName: p.displayName,
              city: p.city,
              language: p.language,
              interests: p.interests,
              blockedIds: blockedRef.current,
              isVideoOn: mediaRef.current.isVideoOn,
              isAudioOn: mediaRef.current.isAudioOn,
              isBlurred: mediaRef.current.isBlurred,
            }),
          );
        }
      };

      ws.onmessage = async (event) => {
        let data: Record<string, unknown>;
        try {
          data = JSON.parse(String(event.data));
        } catch {
          return;
        }

        const type = String(data.type ?? '');

        if (type === 'welcome' || type === 'stats:update') {
          if (data.stats) setStats(data.stats as ServerStats);
          return;
        }

        if (type === 'queue:waiting') {
          setCallState('searching');
          setCallMode('random');
          setActiveRoomId(null);
          setPeers([]);
          setMessages([]);
          return;
        }

        if (type === 'room:joined') {
          const roomId = String(data.roomId ?? '');
          const mode = (data.mode as CallMode) ?? 'topic';
          const existingPeers = (data.peers as PeerSummary[]) ?? [];
          const history = (data.messages as ChatMessage[]) ?? [];

          setActiveRoomId(roomId);
          setCallMode(mode);
          setCallState(mode === 'private' && existingPeers.length === 0 ? 'waiting-room' : 'in-room');
          setPeers(existingPeers);
          setMessages(history);
          setCallDurationSec(0);
          return;
        }

        if (type === 'match:found') {
          const initiator = Boolean(data.initiator);
          const partner = data.partner as PeerSummary | undefined;
          setCallState('in-room');
          setCallMode('random');
          if (initiator && partner) {
            void createAndSendOffer(partner.id);
          }
          return;
        }

        if (type === 'room:peer_joined') {
          const peer = data.peer as PeerSummary | undefined;
          if (!peer) return;
          setPeers((prev) => {
            if (prev.some((p) => p.id === peer.id)) return prev;
            return [...prev, peer];
          });
          setCallState('in-room');
          // In topic or private rooms, existing members initiate WebRTC offer to newcomer
          if (data.roomId === activeRoomRef.current) {
            void createAndSendOffer(peer.id);
          }
          return;
        }

        if (type === 'room:peer_updated') {
          const peer = data.peer as PeerSummary | undefined;
          if (!peer) return;
          setPeers((prev) => prev.map((p) => (p.id === peer.id ? peer : p)));
          return;
        }

        if (type === 'room:peer_left') {
          const peerId = String(data.peerId ?? '');
          setPeers((prev) => prev.filter((p) => p.id !== peerId));
          closePeerConnection(peerId);
          return;
        }

        if (type === 'chat:message') {
          const message = data.message as ChatMessage | undefined;
          if (!message) return;
          setMessages((prev) => {
            if (prev.some((m) => m.id === message.id)) return prev;
            return [...prev, message];
          });
          return;
        }

        if (type === 'webrtc:signal') {
          const fromId = String(data.fromId ?? '');
          const signal = data.signal as Record<string, unknown> | undefined;
          if (!fromId || !signal) return;

          try {
            const pc = getOrCreatePeerConnection(fromId);
            if (signal.type === 'offer' && signal.sdp) {
              await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp as RTCSessionDescriptionInit));
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              sendWs({
                type: 'webrtc:signal',
                targetId: fromId,
                signal: { type: 'answer', sdp: answer },
              });
            } else if (signal.type === 'answer' && signal.sdp) {
              await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp as RTCSessionDescriptionInit));
            } else if (signal.type === 'candidate' && signal.candidate) {
              await pc.addIceCandidate(new RTCIceCandidate(signal.candidate as RTCIceCandidateInit));
            }
          } catch (err) {
            console.warn('WebRTC signaling handling failed:', err);
          }
        }
      };

      ws.onclose = () => {
        if (cancelled) return;
        setWsStatus('reconnecting');
        reconnectTimerRef.current = window.setTimeout(connect, 2200);
      };

      ws.onerror = () => {
        if (!cancelled) setWsStatus('reconnecting');
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      closeAllPeerConnections();
    };
  }, [closeAllPeerConnections, closePeerConnection, createAndSendOffer, getOrCreatePeerConnection, profile?.id, sendWs]);

  // Keep profile synced to server when edited
  useEffect(() => {
    if (!profile || wsStatus !== 'connected') return;
    sendWs({
      type: 'profile:update',
      displayName: profile.displayName,
      city: profile.city,
      language: profile.language,
      interests: profile.interests,
    });
  }, [profile, sendWs, wsStatus]);

  // Active room timer
  useEffect(() => {
    if (callState !== 'in-room' && callState !== 'waiting-room') {
      setCallDurationSec(0);
      return;
    }
    const id = window.setInterval(() => {
      setCallDurationSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [callState, activeRoomId]);

  // Cleanup camera stream on unmount
  useEffect(() => {
    return () => {
      if (localStreamRef.current) {
        for (const t of localStreamRef.current.getTracks()) t.stop();
      }
    };
  }, []);

  const joinRandomQueue = useCallback(() => {
    closeAllPeerConnections();
    setCallMode('random');
    setCallState('searching');
    setActiveRoomId(null);
    setPeers([]);
    setMessages([]);
    sendWs({ type: 'queue:join' });
  }, [closeAllPeerConnections, sendWs]);

  const joinRoom = useCallback(
    (roomId: string, mode: CallMode) => {
      closeAllPeerConnections();
      const targetId = mode === 'private' ? normalizeRoomCode(roomId) : roomId;
      setCallMode(mode);
      setActiveRoomId(targetId);
      setPeers([]);
      setMessages([]);
      setCallState(mode === 'private' ? 'waiting-room' : 'in-room');
      sendWs({ type: 'room:join', roomId: targetId, mode });
    },
    [closeAllPeerConnections, sendWs],
  );

  const leaveCall = useCallback(() => {
    closeAllPeerConnections();
    sendWs({ type: 'room:leave' });
    sendWs({ type: 'queue:leave' });
    setCallState('idle');
    setActiveRoomId(null);
    setPeers([]);
    setMessages([]);
    setCallDurationSec(0);
  }, [closeAllPeerConnections, sendWs]);

  const sendMessage = useCallback(
    (text: string) => {
      const cleaned = text.trim();
      if (!cleaned || !activeRoomRef.current) return;
      const id = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      sendWs({ type: 'chat:send', id, text: cleaned });
    },
    [sendWs],
  );

  const blockPeer = useCallback(
    (peerId: string) => {
      sendWs({ type: 'peer:block', peerId });
    },
    [sendWs],
  );

  return {
    wsStatus,
    stats,
    callState,
    callMode,
    activeRoomId,
    peers,
    messages,
    localStream,
    remoteStreams,
    media,
    callDurationSec,
    startLocalMedia,
    stopLocalMedia,
    toggleVideo,
    toggleAudio,
    toggleBlur,
    flipCamera,
    joinRandomQueue,
    joinRoom,
    leaveCall,
    sendMessage,
    blockPeer,
  };
}
