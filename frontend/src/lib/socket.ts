'use client';

import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { TransferProgressEvent } from './types';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? 'http://localhost:4000';

interface SyncUpdatedEvent {
  transferId: string;
  added: number;
  removed: number;
  skippedRemovals: boolean;
}

export function useTransferSocket(transferId: string | undefined) {
  const socketRef = useRef<Socket | null>(null);
  const [progress, setProgress] = useState<TransferProgressEvent | null>(null);
  const [completed, setCompleted] = useState<{ status: string } | null>(null);
  const [syncEvent, setSyncEvent] = useState<SyncUpdatedEvent | null>(null);

  useEffect(() => {
    if (!transferId) return;

    const socket = io(WS_URL, { withCredentials: true, transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.emit('subscribe:transfer', transferId);

    socket.on('transfer:progress', (event: TransferProgressEvent) => {
      if (event.transferId === transferId) setProgress(event);
    });
    socket.on('transfer:completed', (event: { transferId: string; status: string }) => {
      if (event.transferId === transferId) setCompleted(event);
    });
    socket.on('sync:updated', (event: SyncUpdatedEvent) => {
      if (event.transferId === transferId) setSyncEvent(event);
    });

    return () => {
      socket.emit('unsubscribe:transfer', transferId);
      socket.disconnect();
    };
  }, [transferId]);

  return { progress, completed, syncEvent };
}
