import { ForbiddenException } from '@nestjs/common';
import { TransfersService } from './transfers.service';
import { MatchingService } from '../matching/matching.service';

describe('TransfersService', () => {
  const userId = 'user-1';
  const sourceAccount = { id: 'acct-source', userId, provider: 'SPOTIFY' };
  const destinationAccount = { id: 'acct-dest', userId, provider: 'YOUTUBE_MUSIC' };
  const playlist = {
    id: 'playlist-1',
    connectedAccountId: 'acct-source',
    providerPlaylistId: 'p1',
    name: 'My Mix',
  };
  const tracks = [
    { providerTrackId: 't1', title: 'Believer', artist: 'Imagine Dragons', durationMs: 200000 },
  ];

  function buildService(overrides: Partial<Record<string, any>> = {}) {
    const prisma = {
      transfer: {
        create: jest.fn().mockResolvedValue({ id: 'transfer-1' }),
        update: jest.fn(),
        findUnique: jest.fn(),
      },
      transferItem: {
        update: jest
          .fn()
          .mockImplementation((args) => Promise.resolve({ id: args.where.id, ...args.data })),
      },
      syncConfig: { create: jest.fn(), upsert: jest.fn() },
    };
    const connectedAccountsService = {
      findById: jest.fn(async (id: string) =>
        id === sourceAccount.id ? sourceAccount : destinationAccount,
      ),
      getValidTokens: jest.fn().mockResolvedValue({ accessToken: 'token' }),
    };
    const playlistsService = {
      findById: jest.fn().mockResolvedValue(playlist),
      fetchTracks: jest.fn().mockResolvedValue(tracks),
    };
    const destAdapter = {
      searchTrack: jest.fn().mockResolvedValue([
        {
          providerTrackId: 'yt1',
          title: 'Believer',
          artist: 'Imagine Dragons',
          durationMs: 200000,
        },
      ]),
      addTracks: jest.fn().mockResolvedValue(undefined),
    };
    const providerRegistry = { get: jest.fn().mockReturnValue(destAdapter) };
    const queueService = {
      enqueueTransfer: jest.fn(),
      scheduleSync: jest.fn(),
      unscheduleSync: jest.fn(),
    };

    const service = new TransfersService(
      prisma as any,
      connectedAccountsService as any,
      playlistsService as any,
      providerRegistry as any,
      new MatchingService(),
      queueService as any,
    );

    return {
      service,
      prisma,
      connectedAccountsService,
      playlistsService,
      providerRegistry,
      queueService,
      destAdapter,
      ...overrides,
    };
  }

  it('creates a transfer with items for every source track and enqueues processing', async () => {
    const { service, prisma, queueService } = buildService();

    await service.create(userId, {
      sourceAccountId: sourceAccount.id,
      sourcePlaylistId: playlist.id,
      destinationAccountId: destinationAccount.id,
    });

    expect(prisma.transfer.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId,
          totalSongs: tracks.length,
          items: { create: expect.arrayContaining([expect.objectContaining({ position: 0 })]) },
        }),
      }),
    );
    expect(queueService.enqueueTransfer).toHaveBeenCalledWith('transfer-1');
  });

  it('rejects creating a transfer for accounts the user does not own', async () => {
    const { service, connectedAccountsService } = buildService();
    connectedAccountsService.findById.mockResolvedValueOnce({
      ...sourceAccount,
      userId: 'someone-else',
    });

    await expect(
      service.create(userId, {
        sourceAccountId: sourceAccount.id,
        sourcePlaylistId: playlist.id,
        destinationAccountId: destinationAccount.id,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('schedules sync when syncEnabled is requested', async () => {
    const { service, prisma, queueService } = buildService();

    await service.create(userId, {
      sourceAccountId: sourceAccount.id,
      sourcePlaylistId: playlist.id,
      destinationAccountId: destinationAccount.id,
      syncEnabled: true,
      syncIntervalMinutes: 30,
    });

    expect(prisma.syncConfig.create).toHaveBeenCalledWith({
      data: { transferId: 'transfer-1', intervalMinutes: 30 },
    });
    expect(queueService.scheduleSync).toHaveBeenCalledWith('transfer-1', 30);
  });

  it('retryItem finds a high-confidence match and adds it to the destination playlist', async () => {
    const { service, prisma, destAdapter } = buildService();
    jest.spyOn(service, 'findOwned').mockResolvedValue({
      id: 'transfer-1',
      destinationAccount,
      destinationPlaylistId: 'dest-playlist',
      items: [{ id: 'item-1', sourceTrack: tracks[0] }],
    } as any);

    await service.retryItem(userId, 'transfer-1', 'item-1');

    expect(destAdapter.searchTrack).toHaveBeenCalled();
    expect(destAdapter.addTracks).toHaveBeenCalledWith({ accessToken: 'token' }, 'dest-playlist', [
      'yt1',
    ]);
    expect(prisma.transferItem.update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { id: 'item-1' },
        data: expect.objectContaining({ status: 'ADDED' }),
      }),
    );
  });
});
