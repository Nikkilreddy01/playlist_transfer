import { Module } from '@nestjs/common';
import { ConnectedAccountsModule } from '../connected-accounts/connected-accounts.module';
import { PlaylistsModule } from '../playlists/playlists.module';
import { ProvidersModule } from '../providers/providers.module';
import { MatchingModule } from '../matching/matching.module';
import { QueueModule } from '../queue/queue.module';
import { TransfersService } from './transfers.service';
import { TransfersController } from './transfers.controller';

@Module({
  imports: [ConnectedAccountsModule, PlaylistsModule, ProvidersModule, MatchingModule, QueueModule],
  controllers: [TransfersController],
  providers: [TransfersService],
  exports: [TransfersService],
})
export class TransfersModule {}
