import type { Ball, ServerFrame } from '@krikbuzz/shared';
import WebSocket from 'ws';
import type { Application } from '../../src/application';

/** Records everything a fan receives, exactly as it arrived. */
export class TestFan {
  readonly frames: ServerFrame[] = [];
  closeCode: number | null = null;
  private readonly socket: WebSocket;

  constructor(app: Application, query: string) {
    this.socket = new WebSocket(`ws://127.0.0.1:${app.port}/ws?${query}`);
    this.socket.on('message', (data: Buffer) => this.frames.push(JSON.parse(data.toString()) as ServerFrame));
    this.socket.on('close', (code) => (this.closeCode = code));
    this.socket.on('error', () => undefined);
  }

  get balls(): Ball[] {
    return this.frames.flatMap((frame) => (frame.type === 'ball' ? [frame.data] : []));
  }

  get seqs(): number[] {
    return this.frames.flatMap((frame) => (frame.type === 'ball' ? [frame.seq] : []));
  }

  has(type: ServerFrame['type']): boolean {
    return this.frames.some((frame) => frame.type === type);
  }

  async synced(): Promise<this> {
    await until(() => this.has('synced'));
    return this;
  }

  /** Drops the connection abruptly, like a phone losing signal. */
  drop(): void {
    this.socket.terminate();
  }
}

export async function until(condition: () => boolean, timeoutMs = 8000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!condition()) {
    if (Date.now() > deadline) throw new Error('Timed out waiting for condition');
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

export const range = (from: number, to: number): number[] => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
