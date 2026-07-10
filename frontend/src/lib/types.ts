export type Provider = 'SPOTIFY' | 'APPLE_MUSIC' | 'YOUTUBE_MUSIC' | 'DEEZER' | 'TIDAL' | 'AMAZON_MUSIC';

export type TransferStatus =
  | 'PENDING'
  | 'MATCHING'
  | 'TRANSFERRING'
  | 'COMPLETED'
  | 'COMPLETED_WITH_ERRORS'
  | 'FAILED'
  | 'CANCELLED';

export type TransferItemStatus = 'PENDING' | 'MATCHED' | 'NEEDS_REVIEW' | 'ADDED' | 'FAILED' | 'SKIPPED';

export interface User {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
}

export interface ConnectedAccount {
  id: string;
  provider: Provider;
  profileName: string | null;
  profileImageUrl: string | null;
  createdAt: string;
}

export interface Playlist {
  id: string;
  connectedAccountId: string;
  providerPlaylistId: string;
  name: string;
  description: string | null;
  coverImageUrl: string | null;
  ownerName: string | null;
  trackCount: number;
  totalDurationMs: number;
}

export interface Track {
  providerTrackId: string;
  title: string;
  artist: string;
  album?: string;
  durationMs?: number;
}

export interface TransferItem {
  id: string;
  transferId: string;
  position: number;
  sourceTrack: Track;
  matchedTrack: Track | null;
  confidenceScore: number | null;
  status: TransferItemStatus;
  errorMessage: string | null;
}

export interface SyncConfig {
  id: string;
  transferId: string;
  intervalMinutes: number;
  active: boolean;
  lastSyncAt: string | null;
}

export interface Transfer {
  id: string;
  userId: string;
  sourceAccountId: string;
  destinationAccountId: string;
  sourcePlaylistId: string;
  sourcePlaylistName: string;
  destinationPlaylistId: string | null;
  status: TransferStatus;
  totalSongs: number;
  transferredSongs: number;
  failedSongs: number;
  syncEnabled: boolean;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  sourceAccount?: ConnectedAccount;
  destinationAccount?: ConnectedAccount;
  items?: TransferItem[];
  syncConfig?: SyncConfig | null;
}

export interface DashboardStats {
  connectedAccounts: ConnectedAccount[];
  totalTransfers: number;
  totalSongsTransferred: number;
  successRate: number;
  activeTransfers: number;
  recentActivity: {
    id: string;
    sourceProvider: Provider;
    destinationProvider: Provider;
    playlistName: string;
    status: TransferStatus;
    totalSongs: number;
    transferredSongs: number;
    failedSongs: number;
    createdAt: string;
  }[];
  chartData: { date: string; transfers: number; songs: number }[];
}

export interface TransferProgressEvent {
  transferId: string;
  status: TransferStatus;
  totalSongs: number;
  transferredSongs: number;
  failedSongs: number;
  percent: number;
  currentSong: { title: string; artist: string } | null;
}
