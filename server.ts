import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { WebSocketServer, WebSocket } from 'ws';
import {
  TOPIC_ROOMS,
  findBestMatch,
  generateRoomCode,
  normalizeRoomCode,
  sanitizeText,
} from './src/utils/matching.ts';
import type {
  ChatMessage,
  InterestTag,
  LanguagePreference,
  PeerSummary,
  SafetyReportPayload,
  ServerStats,
} from './src/types/sakhi.ts';

interface ConnectedClient {
  id: string;
  ws: WebSocket;
  displayName: string;
  city: string;
  language: LanguagePreference;
  interests: InterestTag[];
  isVideoOn: boolean;
  isAudioOn: boolean;
  isBlurred: boolean;
  blockedIds: Set<string>;
  currentRoomId: string | null;
  inQueue: boolean;
  queueJoinedAt: number;
}

interface StoredReport extends SafetyReportPayload {
  id: string;
  createdAt: string;
}

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const REPORTS_FILE = path.join(DATA_DIR, 'reports.json');

const clients = new Map<string, ConnectedClient>();
const rooms = new Map<string, Set<string>>();
const roomMessages = new Map<string, ChatMessage[]>();
const randomRooms = new Set<string>();

// Initialize topic rooms
for (const room of TOPIC_ROOMS) {
  rooms.set(room.id, new Set());
  roomMessages.set(room.id, []);
}

function loadReports(): StoredReport[] {
  try {
    if (!fs.existsSync(REPORTS_FILE)) return [];
    const raw = fs.readFileSync(REPORTS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveReport(report: StoredReport): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const existing = loadReports();
    existing.unshift(report);
    fs.writeFileSync(REPORTS_FILE, JSON.stringify(existing.slice(0, 200), null, 2));
  } catch (err) {
    console.error('Failed to persist report:', err);
  }
}

function toPeerSummary(client: ConnectedClient): PeerSummary {
  return {
    id: client.id,
    displayName: client.displayName,
    city: client.city,
    language: client.language,
    interests: client.interests,
    isVideoOn: client.isVideoOn,
    isAudioOn: client.isAudioOn,
    isBlurred: client.isBlurred,
  };
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function getStats(): ServerStats {
  const roomCounts: Record<string, number> = {};
  for (const room of TOPIC_ROOMS) {
    roomCounts[room.id] = rooms.get(room.id)?.size ?? 0;
  }

  let queueCount = 0;
  for (const c of clients.values()) {
    if (c.inQueue) queueCount += 1;
  }

  let activeCallRooms = 0;
  for (const [roomId, members] of rooms.entries()) {
    if (members.size > 0 && !TOPIC_ROOMS.some((t) => t.id === roomId)) {
      activeCallRooms += 1;
    }
  }

  return {
    onlineCount: clients.size,
    queueCount,
    activeCallRooms,
    roomCounts,
  };
}

function broadcastStats(): void {
  const stats = getStats();
  const payload = JSON.stringify({ type: 'stats:update', stats });
  for (const client of clients.values()) {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(payload);
    }
  }
}

function broadcastToRoom(roomId: string, payload: unknown, excludeId?: string): void {
  const memberIds = rooms.get(roomId);
  if (!memberIds) return;
  const serialized = JSON.stringify(payload);
  for (const id of memberIds) {
    if (excludeId && id === excludeId) continue;
    const member = clients.get(id);
    if (member && member.ws.readyState === WebSocket.OPEN) {
      member.ws.send(serialized);
    }
  }
}

function appendRoomMessage(roomId: string, message: ChatMessage): void {
  const list = roomMessages.get(roomId) ?? [];
  if (list.some((m) => m.id === message.id)) return;
  list.push(message);
  if (list.length > 60) {
    list.splice(0, list.length - 60);
  }
  roomMessages.set(roomId, list);
}

function leaveCurrentRoom(client: ConnectedClient): void {
  const roomId = client.currentRoomId;
  if (!roomId) return;

  const members = rooms.get(roomId);
  if (members) {
    members.delete(client.id);
    broadcastToRoom(roomId, {
      type: 'room:peer_left',
      roomId,
      peerId: client.id,
      displayName: client.displayName,
    });

    // Clean up empty non-topic rooms
    const isTopic = TOPIC_ROOMS.some((t) => t.id === roomId);
    if (!isTopic && members.size === 0) {
      rooms.delete(roomId);
      roomMessages.delete(roomId);
      randomRooms.delete(roomId);
    }
  }

  client.currentRoomId = null;
}

function joinRoom(client: ConnectedClient, roomId: string, mode: 'random' | 'private' | 'topic'): void {
  client.inQueue = false;
  if (client.currentRoomId && client.currentRoomId !== roomId) {
    leaveCurrentRoom(client);
  }

  if (!rooms.has(roomId)) {
    rooms.set(roomId, new Set());
    roomMessages.set(roomId, []);
  }

  const members = rooms.get(roomId)!;
  const existingPeers: PeerSummary[] = [];
  for (const id of members) {
    if (id === client.id) continue;
    const peer = clients.get(id);
    if (peer) existingPeers.push(toPeerSummary(peer));
  }

  members.add(client.id);
  client.currentRoomId = roomId;

  sendJson(client.ws, {
    type: 'room:joined',
    roomId,
    mode,
    peers: existingPeers,
    messages: roomMessages.get(roomId) ?? [],
  });

  broadcastToRoom(
    roomId,
    {
      type: 'room:peer_joined',
      roomId,
      peer: toPeerSummary(client),
    },
    client.id,
  );

  broadcastStats();
}

function tryMatchQueue(): void {
  const queued = Array.from(clients.values()).filter((c) => c.inQueue);
  if (queued.length < 2) return;

  const matchedIds = new Set<string>();

  for (const seeker of queued) {
    if (matchedIds.has(seeker.id) || !seeker.inQueue) continue;

    const candidates = queued
      .filter((c) => c.id !== seeker.id && !matchedIds.has(c.id) && c.inQueue)
      .map((c) => ({
        id: c.id,
        language: c.language,
        interests: c.interests,
        blockedIds: Array.from(c.blockedIds),
        joinedAt: c.queueJoinedAt,
      }));

    const best = findBestMatch(
      {
        id: seeker.id,
        language: seeker.language,
        interests: seeker.interests,
        blockedIds: Array.from(seeker.blockedIds),
        joinedAt: seeker.queueJoinedAt,
      },
      candidates,
    );

    if (best) {
      const partner = clients.get(best.id);
      if (!partner) continue;

      matchedIds.add(seeker.id);
      matchedIds.add(partner.id);

      const roomId = `R-${generateRoomCode(6)}`;
      randomRooms.add(roomId);
      rooms.set(roomId, new Set());
      roomMessages.set(roomId, [
        {
          id: `sys_${Date.now()}_${roomId}`,
          roomId,
          senderId: 'system',
          senderName: 'Sakhi',
          text: 'You are now connected with another member. Keep it warm and respectful.',
          createdAt: new Date().toISOString(),
          system: true,
        },
      ]);

      joinRoom(seeker, roomId, 'random');
      joinRoom(partner, roomId, 'random');

      sendJson(seeker.ws, {
        type: 'match:found',
        roomId,
        initiator: true,
        partner: toPeerSummary(partner),
      });
      sendJson(partner.ws, {
        type: 'match:found',
        roomId,
        initiator: false,
        partner: toPeerSummary(seeker),
      });
    }
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/stats', (_req, res) => {
    res.json(getStats());
  });

  app.get('/api/rooms', (_req, res) => {
    const stats = getStats();
    res.json({
      rooms: TOPIC_ROOMS.map((room) => ({
        id: room.id,
        title: room.title,
        subtitle: room.subtitle,
        category: room.category,
        language: room.language,
        hostNote: room.hostNote,
        memberCount: stats.roomCounts[room.id] ?? 0,
      })),
    });
  });

  app.post('/api/reports', (req, res) => {
    const body = req.body as Partial<SafetyReportPayload>;
    const reason = sanitizeText(String(body.reason ?? ''), 120);
    const reporterId = sanitizeText(String(body.reporterId ?? ''), 80);
    const reportedPeerId = sanitizeText(String(body.reportedPeerId ?? ''), 80);
    const reportedPeerName = sanitizeText(String(body.reportedPeerName ?? 'Member'), 40);
    const roomId = sanitizeText(String(body.roomId ?? ''), 40);
    const details = sanitizeText(String(body.details ?? ''), 500);

    if (!reason || !reporterId) {
      res.status(400).json({ error: 'Report reason and reporter ID are required.' });
      return;
    }

    const report: StoredReport = {
      id: `rep_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      reportedPeerId,
      reportedPeerName,
      roomId,
      reason: reason as SafetyReportPayload['reason'],
      details,
      reporterId,
      createdAt: new Date().toISOString(),
    };

    saveReport(report);

    // Block peer on reporter's active session immediately
    const reporter = clients.get(reporterId);
    if (reporter && reportedPeerId) {
      reporter.blockedIds.add(reportedPeerId);
    }

    res.status(201).json({
      ok: true,
      reportId: report.id,
      message: 'Thank you. Your report has been recorded and this member is blocked for your session.',
    });
  });

  app.get('/api/reports/count', (_req, res) => {
    const reports = loadReports();
    res.json({ count: reports.length });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let activeClientId: string | null = null;

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      const type = String(msg.type ?? '');

      if (type === 'hello') {
        const id = sanitizeText(String(msg.clientId ?? ''), 80);
        if (!id) return;
        activeClientId = id;

        const existing = clients.get(id);
        const blocked = new Set<string>(existing?.blockedIds ?? []);
        if (Array.isArray(msg.blockedIds)) {
          for (const b of msg.blockedIds) {
            if (typeof b === 'string') blocked.add(sanitizeText(b, 80));
          }
        }

        const client: ConnectedClient = {
          id,
          ws,
          displayName: sanitizeText(String(msg.displayName ?? 'Sakhi Member'), 32) || 'Sakhi Member',
          city: sanitizeText(String(msg.city ?? ''), 40),
          language: (sanitizeText(String(msg.language ?? 'Hinglish'), 20) as LanguagePreference) || 'Hinglish',
          interests: Array.isArray(msg.interests)
            ? (msg.interests.slice(0, 6).map((x) => sanitizeText(String(x), 30)) as InterestTag[])
            : [],
          isVideoOn: Boolean(msg.isVideoOn),
          isAudioOn: Boolean(msg.isAudioOn),
          isBlurred: Boolean(msg.isBlurred),
          blockedIds: blocked,
          currentRoomId: null,
          inQueue: false,
          queueJoinedAt: 0,
        };

        clients.set(id, client);
        sendJson(ws, { type: 'welcome', clientId: id, stats: getStats() });
        broadcastStats();
        return;
      }

      if (!activeClientId) return;
      const client = clients.get(activeClientId);
      if (!client) return;

      switch (type) {
        case 'profile:update': {
          if (typeof msg.displayName === 'string') {
            client.displayName = sanitizeText(msg.displayName, 32) || client.displayName;
          }
          if (typeof msg.city === 'string') {
            client.city = sanitizeText(msg.city, 40);
          }
          if (typeof msg.language === 'string') {
            client.language = sanitizeText(msg.language, 20) as LanguagePreference;
          }
          if (Array.isArray(msg.interests)) {
            client.interests = msg.interests.slice(0, 6).map((x) => sanitizeText(String(x), 30)) as InterestTag[];
          }
          break;
        }

        case 'media:state': {
          if (typeof msg.isVideoOn === 'boolean') client.isVideoOn = msg.isVideoOn;
          if (typeof msg.isAudioOn === 'boolean') client.isAudioOn = msg.isAudioOn;
          if (typeof msg.isBlurred === 'boolean') client.isBlurred = msg.isBlurred;
          if (client.currentRoomId) {
            broadcastToRoom(
              client.currentRoomId,
              {
                type: 'room:peer_updated',
                roomId: client.currentRoomId,
                peer: toPeerSummary(client),
              },
              client.id,
            );
          }
          break;
        }

        case 'queue:join': {
          leaveCurrentRoom(client);
          client.inQueue = true;
          client.queueJoinedAt = Date.now();
          sendJson(ws, { type: 'queue:waiting', stats: getStats() });
          broadcastStats();
          tryMatchQueue();
          break;
        }

        case 'queue:leave': {
          client.inQueue = false;
          broadcastStats();
          break;
        }

        case 'room:join': {
          const rawRoom = String(msg.roomId ?? '');
          const mode = (msg.mode === 'private' || msg.mode === 'random' ? msg.mode : 'topic') as
            | 'random'
            | 'private'
            | 'topic';
          const roomId = mode === 'private' ? normalizeRoomCode(rawRoom) : sanitizeText(rawRoom, 48);
          if (!roomId) return;
          joinRoom(client, roomId, mode);
          break;
        }

        case 'room:leave': {
          client.inQueue = false;
          leaveCurrentRoom(client);
          broadcastStats();
          break;
        }

        case 'peer:block': {
          const targetId = sanitizeText(String(msg.peerId ?? ''), 80);
          if (targetId) client.blockedIds.add(targetId);
          break;
        }

        case 'chat:send': {
          const roomId = client.currentRoomId;
          const text = sanitizeText(String(msg.text ?? ''), 400);
          if (!roomId || !text) return;

          const message: ChatMessage = {
            id: sanitizeText(String(msg.id ?? ''), 64) || `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            roomId,
            senderId: client.id,
            senderName: client.displayName,
            text,
            createdAt: new Date().toISOString(),
          };
          appendRoomMessage(roomId, message);
          broadcastToRoom(roomId, { type: 'chat:message', roomId, message });
          break;
        }

        case 'webrtc:signal': {
          const targetId = sanitizeText(String(msg.targetId ?? ''), 80);
          const target = clients.get(targetId);
          if (!target || !client.currentRoomId || target.currentRoomId !== client.currentRoomId) return;
          sendJson(target.ws, {
            type: 'webrtc:signal',
            fromId: client.id,
            roomId: client.currentRoomId,
            signal: msg.signal,
          });
          break;
        }

        default:
          break;
      }
    });

    ws.on('close', () => {
      if (!activeClientId) return;
      const client = clients.get(activeClientId);
      if (client && client.ws === ws) {
        client.inQueue = false;
        leaveCurrentRoom(client);
        clients.delete(activeClientId);
        broadcastStats();
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Sakhi server running on http://localhost:${PORT}`);
  });
}

startServer();
