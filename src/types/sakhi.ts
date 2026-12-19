export type LanguagePreference = 'English' | 'Hindi' | 'Hinglish' | 'Any';

export type InterestTag =
  | 'Chai & Chill'
  | 'Study & Career'
  | 'Wellness & Fitness'
  | 'Music & Movies'
  | 'Travel & Stories'
  | 'Creative Corner';

export type RoomCategory = 'All' | 'Social' | 'Focus' | 'Wellness' | 'Creative';

export interface UserProfile {
  id: string;
  displayName: string;
  city: string;
  language: LanguagePreference;
  interests: InterestTag[];
  pledgeAccepted: boolean;
  ageConfirmed: boolean;
  blurCameraDefault: boolean;
  createdAt: string;
}

export interface RoomDefinition {
  id: string;
  title: string;
  subtitle: string;
  category: Exclude<RoomCategory, 'All'>;
  language: LanguagePreference;
  imageUrl?: string;
  memberCount?: number;
  hostNote: string;
}

export interface PeerSummary {
  id: string;
  displayName: string;
  city: string;
  language: LanguagePreference;
  interests: InterestTag[];
  isVideoOn: boolean;
  isAudioOn: boolean;
  isBlurred: boolean;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: string;
  system?: boolean;
}

export interface ServerStats {
  onlineCount: number;
  queueCount: number;
  activeCallRooms: number;
  roomCounts: Record<string, number>;
}

export type ReportReason =
  | 'Not a woman / Fake profile'
  | 'Harassment or rude behavior'
  | 'Inappropriate video or audio'
  | 'Spam or promotion'
  | 'Other safety concern';

export interface SafetyReportPayload {
  reportedPeerId: string;
  reportedPeerName: string;
  roomId: string;
  reason: ReportReason;
  details: string;
  reporterId: string;
}

export type ActiveView = 'lounge' | 'call' | 'rooms' | 'safety';

export type CallMode = 'random' | 'private' | 'topic';
