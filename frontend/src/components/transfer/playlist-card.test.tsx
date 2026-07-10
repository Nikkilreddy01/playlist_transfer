import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { PlaylistCard } from './playlist-card';
import { Playlist } from '@/lib/types';

const playlist: Playlist = {
  id: 'p1',
  connectedAccountId: 'acct-1',
  providerPlaylistId: 'provider-p1',
  name: 'Road Trip Mix',
  description: null,
  coverImageUrl: null,
  ownerName: 'Jamie',
  trackCount: 42,
  totalDurationMs: 3_600_000,
};

describe('PlaylistCard', () => {
  it('renders playlist name, owner, and track count', () => {
    render(<PlaylistCard playlist={playlist} onSelect={() => {}} />);
    expect(screen.getByText('Road Trip Mix')).toBeInTheDocument();
    expect(screen.getByText('Jamie')).toBeInTheDocument();
    expect(screen.getByText(/42 songs/)).toBeInTheDocument();
  });

  it('calls onSelect when clicked', () => {
    const onSelect = vi.fn();
    render(<PlaylistCard playlist={playlist} onSelect={onSelect} />);
    fireEvent.click(screen.getByText('Road Trip Mix'));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('calls onSelect on Enter key for accessibility', () => {
    const onSelect = vi.fn();
    render(<PlaylistCard playlist={playlist} onSelect={onSelect} />);
    fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});
