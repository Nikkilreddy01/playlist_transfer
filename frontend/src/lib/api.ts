import {
  ConnectedAccount,
  DashboardStats,
  Playlist,
  Track,
  Transfer,
  User,
} from './types';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ message: res.statusText }));
    throw new ApiError(res.status, body.message ?? 'Request failed');
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  me: () => request<{ user: User; connectedAccounts: ConnectedAccount[] }>('/auth/me'),
  logout: () => request<{ success: true }>('/auth/logout', { method: 'POST' }),

  connectUrl: (slug: string) => `${API_URL}/auth/${slug}/connect`,
  appleDeveloperToken: () => request<{ token: string }>('/auth/apple-music/developer-token'),
  connectAppleMusic: (musicUserToken: string) =>
    request<{ success: true }>('/auth/apple-music/connect', {
      method: 'POST',
      body: JSON.stringify({ musicUserToken }),
    }),

  connectedAccounts: () => request<ConnectedAccount[]>('/connected-accounts'),
  disconnectAccount: (id: string) => request<{ success: true }>(`/connected-accounts/${id}`, { method: 'DELETE' }),

  playlists: (accountId: string, search?: string) =>
    request<Playlist[]>(`/connected-accounts/${accountId}/playlists${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  playlistTracks: (accountId: string, playlistId: string) =>
    request<Track[]>(`/connected-accounts/${accountId}/playlists/${playlistId}/tracks`),

  dashboard: () => request<DashboardStats>('/dashboard'),

  createTransfer: (input: {
    sourceAccountId: string;
    sourcePlaylistId: string;
    destinationAccountId: string;
    syncEnabled?: boolean;
    syncIntervalMinutes?: number;
  }) => request<Transfer>('/transfers', { method: 'POST', body: JSON.stringify(input) }),
  listTransfers: () => request<Transfer[]>('/transfers'),
  getTransfer: (id: string) => request<Transfer>(`/transfers/${id}`),
  cancelTransfer: (id: string) => request<Transfer>(`/transfers/${id}/cancel`, { method: 'POST' }),
  retryItem: (transferId: string, itemId: string) =>
    request(`/transfers/${transferId}/items/${itemId}/retry`, { method: 'POST' }),
  skipItem: (transferId: string, itemId: string) =>
    request(`/transfers/${transferId}/items/${itemId}/skip`, { method: 'POST' }),
  searchForItem: (transferId: string, query: string) =>
    request<Track[]>(`/transfers/${transferId}/search?q=${encodeURIComponent(query)}`),
  manualMatch: (transferId: string, itemId: string, track: Track) =>
    request(`/transfers/${transferId}/items/${itemId}/manual-match`, {
      method: 'POST',
      body: JSON.stringify(track),
    }),
  setSync: (transferId: string, enabled: boolean, intervalMinutes?: number) =>
    request<Transfer>(`/transfers/${transferId}/sync`, {
      method: 'POST',
      body: JSON.stringify({ enabled, intervalMinutes }),
    }),

  history: () => request<Transfer[]>('/history'),
  historyExportUrl: (id: string, format: 'csv' | 'json') => `${API_URL}/history/${id}/export?format=${format}`,
};
