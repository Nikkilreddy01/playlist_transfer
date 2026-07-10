import { Injectable } from '@nestjs/common';
import { ConnectedAccount, Playlist } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { ProviderRegistry } from '../providers/provider-registry.service';
import { ConnectedAccountsService } from '../connected-accounts/connected-accounts.service';
import { ProviderTrack } from '../providers/interfaces/provider-types';

@Injectable()
export class PlaylistsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly providerRegistry: ProviderRegistry,
    private readonly connectedAccountsService: ConnectedAccountsService,
  ) {}

  /** Fetches live playlists from the provider and refreshes the local cache. */
  async refresh(account: ConnectedAccount): Promise<Playlist[]> {
    const tokens = await this.connectedAccountsService.getValidTokens(account);
    const adapter = this.providerRegistry.get(account.provider);
    const providerPlaylists = await adapter.fetchPlaylists(tokens);

    const results: Playlist[] = [];
    for (const p of providerPlaylists) {
      const saved = await this.prisma.playlist.upsert({
        where: {
          connectedAccountId_providerPlaylistId: {
            connectedAccountId: account.id,
            providerPlaylistId: p.providerPlaylistId,
          },
        },
        create: {
          connectedAccountId: account.id,
          providerPlaylistId: p.providerPlaylistId,
          name: p.name,
          description: p.description,
          coverImageUrl: p.coverImageUrl,
          ownerName: p.ownerName,
          trackCount: p.trackCount,
          totalDurationMs: p.totalDurationMs,
        },
        update: {
          name: p.name,
          description: p.description,
          coverImageUrl: p.coverImageUrl,
          ownerName: p.ownerName,
          trackCount: p.trackCount,
          totalDurationMs: p.totalDurationMs,
        },
      });
      results.push(saved);
    }

    return results;
  }

  listCached(accountId: string): Promise<Playlist[]> {
    return this.prisma.playlist.findMany({ where: { connectedAccountId: accountId } });
  }

  async findById(id: string): Promise<Playlist | null> {
    return this.prisma.playlist.findUnique({ where: { id } });
  }

  async fetchTracks(
    account: ConnectedAccount,
    providerPlaylistId: string,
  ): Promise<ProviderTrack[]> {
    const tokens = await this.connectedAccountsService.getValidTokens(account);
    const adapter = this.providerRegistry.get(account.provider);
    return adapter.fetchPlaylistTracks(tokens, providerPlaylistId);
  }
}
