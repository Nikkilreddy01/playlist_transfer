import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { OnEvent } from '@nestjs/event-emitter';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { TransferProgressEvent } from '../queue/processors/transfer-processing.processor';
import { SyncResultEvent } from '../queue/processors/sync-check.processor';

function roomFor(transferId: string) {
  return `transfer:${transferId}`;
}

@WebSocketGateway({
  cors: {
    origin: process.env.FRONTEND_URL ?? 'http://localhost:3000',
    credentials: true,
  },
})
export class TransfersGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(TransfersGateway.name);

  handleConnection(client: Socket) {
    this.logger.debug(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.debug(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('subscribe:transfer')
  onSubscribe(client: Socket, transferId: string) {
    client.join(roomFor(transferId));
  }

  @SubscribeMessage('unsubscribe:transfer')
  onUnsubscribe(client: Socket, transferId: string) {
    client.leave(roomFor(transferId));
  }

  @OnEvent('transfer.progress')
  handleProgress(event: TransferProgressEvent) {
    this.server.to(roomFor(event.transferId)).emit('transfer:progress', event);
  }

  @OnEvent('transfer.completed')
  handleCompleted(event: { transferId: string; status: string }) {
    this.server.to(roomFor(event.transferId)).emit('transfer:completed', event);
  }

  @OnEvent('sync.updated')
  handleSyncUpdated(event: SyncResultEvent) {
    this.server.to(roomFor(event.transferId)).emit('sync:updated', event);
  }
}
