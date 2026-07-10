import { Injectable } from '@nestjs/common';
import { TransferStatus } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getStats(userId: string) {
    const [connectedAccounts, transfers] = await Promise.all([
      this.prisma.connectedAccount.findMany({ where: { userId } }),
      this.prisma.transfer.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        include: { sourceAccount: true, destinationAccount: true },
      }),
    ]);

    const totalTransfers = transfers.length;
    const totalSongsTransferred = transfers.reduce((sum, t) => sum + t.transferredSongs, 0);
    const totalSongsAttempted = transfers.reduce((sum, t) => sum + t.totalSongs, 0);
    const successRate =
      totalSongsAttempted === 0
        ? 0
        : Math.round((totalSongsTransferred / totalSongsAttempted) * 1000) / 10;

    const since = new Date(Date.now() - THIRTY_DAYS_MS);
    const recentTransfers = transfers.filter((t) => t.createdAt >= since);
    const byDay = new Map<string, { date: string; transfers: number; songs: number }>();
    for (const t of recentTransfers) {
      const day = t.createdAt.toISOString().slice(0, 10);
      const bucket = byDay.get(day) ?? { date: day, transfers: 0, songs: 0 };
      bucket.transfers += 1;
      bucket.songs += t.transferredSongs;
      byDay.set(day, bucket);
    }
    const chartData = Array.from(byDay.values()).sort((a, b) => a.date.localeCompare(b.date));

    return {
      connectedAccounts: connectedAccounts.map((a) => ({
        id: a.id,
        provider: a.provider,
        profileName: a.profileName,
        profileImageUrl: a.profileImageUrl,
      })),
      totalTransfers,
      totalSongsTransferred,
      successRate,
      activeTransfers: transfers.filter((t) =>
        (
          [
            TransferStatus.PENDING,
            TransferStatus.MATCHING,
            TransferStatus.TRANSFERRING,
          ] as TransferStatus[]
        ).includes(t.status),
      ).length,
      recentActivity: transfers.slice(0, 10).map((t) => ({
        id: t.id,
        sourceProvider: t.sourceAccount.provider,
        destinationProvider: t.destinationAccount.provider,
        playlistName: t.sourcePlaylistName,
        status: t.status,
        totalSongs: t.totalSongs,
        transferredSongs: t.transferredSongs,
        failedSongs: t.failedSongs,
        createdAt: t.createdAt,
      })),
      chartData,
    };
  }
}
