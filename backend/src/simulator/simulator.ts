import type { Logger } from '../config/logger';
import type { DeliveryService } from '../services/delivery.service';
import type { LeaderLock } from './leaderLock';

/** How often a standby checks whether the leader is gone; bounds the pause after a crash. */
const STANDBY_POLL_MS = 500;

/** Bowls one delivery per interval, forever, while this instance holds the leader lock. */
export class Simulator {
  private timer: NodeJS.Timeout | null = null;
  private inFlight: Promise<void> = Promise.resolve();
  private stopped = true;
  private wasLeader = false;
  private nextAt = 0;

  constructor(
    private readonly matchId: string,
    private readonly intervalMs: number,
    private readonly deliveries: DeliveryService,
    private readonly lock: LeaderLock,
    private readonly logger: Logger,
  ) {}

  start(): void {
    if (!this.stopped) return;
    this.stopped = false;
    this.nextAt = Date.now();
    this.schedule();
  }

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    await this.inFlight;
    await this.lock.release();
  }

  /** Schedules against an absolute timeline so processing time does not stretch the interval. */
  private schedule(): void {
    if (this.stopped) return;
    const now = Date.now();
    this.nextAt = Math.max(now, this.nextAt);
    this.timer = setTimeout(() => {
      this.inFlight = this.tick().finally(() => {
        this.nextAt += this.wasLeader ? this.intervalMs : Math.min(this.intervalMs, STANDBY_POLL_MS);
        this.schedule();
      });
    }, this.nextAt - now);
  }

  private async tick(): Promise<void> {
    try {
      const isLeader = await this.lock.hold();
      if (isLeader !== this.wasLeader) {
        this.wasLeader = isLeader;
        this.logger.info({ matchId: this.matchId, isLeader }, 'Simulator leadership changed');
      }
      if (isLeader) await this.deliveries.bowl(this.matchId);
    } catch (error) {
      this.logger.error({ err: error, matchId: this.matchId }, 'Delivery failed; retrying on the next tick');
    }
  }
}
