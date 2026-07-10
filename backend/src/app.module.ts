import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ThrottlerGuard } from '@nestjs/throttler';
import { CommonModule } from './common/common.module';
import { SessionModule } from './session/session.module';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { ConnectedAccountsModule } from './connected-accounts/connected-accounts.module';
import { ProvidersModule } from './providers/providers.module';
import { PlaylistsModule } from './playlists/playlists.module';
import { MatchingModule } from './matching/matching.module';
import { TransfersModule } from './transfers/transfers.module';
import { QueueModule } from './queue/queue.module';
import { WebsocketsModule } from './websockets/websockets.module';
import { HistoryModule } from './history/history.module';
import { DashboardModule } from './dashboard/dashboard.module';

@Module({
  imports: [
    CommonModule,
    SessionModule,
    UsersModule,
    EventEmitterModule.forRoot(),
    AuthModule,
    ConnectedAccountsModule,
    ProvidersModule,
    PlaylistsModule,
    MatchingModule,
    TransfersModule,
    QueueModule,
    WebsocketsModule,
    HistoryModule,
    DashboardModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
