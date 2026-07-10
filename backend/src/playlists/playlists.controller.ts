import {
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { SessionAuthGuard } from '../session/guards/session-auth.guard';
import { CurrentUser } from '../session/decorators/current-user.decorator';
import { SessionPayload } from '../session/types';
import { ConnectedAccountsService } from '../connected-accounts/connected-accounts.service';
import { PlaylistsService } from './playlists.service';

@Controller('connected-accounts/:accountId/playlists')
@UseGuards(SessionAuthGuard)
export class PlaylistsController {
  constructor(
    private readonly playlistsService: PlaylistsService,
    private readonly connectedAccountsService: ConnectedAccountsService,
  ) {}

  private async ownedAccount(userId: string, accountId: string) {
    const account = await this.connectedAccountsService.findById(accountId);
    if (account.userId !== userId) throw new ForbiddenException();
    return account;
  }

  @Get()
  async list(
    @CurrentUser() user: SessionPayload,
    @Param('accountId') accountId: string,
    @Query('search') search?: string,
    @Query('refresh') refresh?: string,
  ) {
    const account = await this.ownedAccount(user.userId, accountId);

    let playlists =
      refresh === 'true'
        ? await this.playlistsService.refresh(account)
        : await this.playlistsService.listCached(accountId);

    if (playlists.length === 0 && refresh !== 'true') {
      playlists = await this.playlistsService.refresh(account);
    }

    if (search) {
      const needle = search.toLowerCase();
      playlists = playlists.filter((p) => p.name.toLowerCase().includes(needle));
    }

    return playlists;
  }

  @Get(':playlistId/tracks')
  async tracks(
    @CurrentUser() user: SessionPayload,
    @Param('accountId') accountId: string,
    @Param('playlistId') playlistId: string,
  ) {
    const account = await this.ownedAccount(user.userId, accountId);
    const playlist = await this.playlistsService.findById(playlistId);
    if (!playlist || playlist.connectedAccountId !== accountId) {
      throw new NotFoundException('Playlist not found');
    }
    return this.playlistsService.fetchTracks(account, playlist.providerPlaylistId);
  }
}
