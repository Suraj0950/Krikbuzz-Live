import type { Logger } from '../config/logger';
import { matchRepository } from '../repositories/match.repository';
import { statisticsRepository } from '../repositories/statistics.repository';
import type { CommentaryService } from '../services/commentary.service';
import type { InningsArchiveService } from '../services/inningsArchive.service';

/**
 * Periodic repair of background work: missing commentary lines and innings summaries.
 * Every step is idempotent, so several workers may run it at once.
 */
export function startMaintenanceJob(
  intervalMs: number,
  commentary: CommentaryService,
  archive: InningsArchiveService,
  logger: Logger,
): { stop(): Promise<void> } {
  let running: Promise<void> = Promise.resolve();
  let busy = false;

  const run = async () => {
    for (const { id } of await matchRepository.list()) {
      const repaired = await commentary.sweep(id);
      if (repaired > 0) logger.info({ matchId: id, repaired }, 'Repaired missing commentary');
      for (const record of await statisticsRepository.findWithoutSummary(id, 5)) await archive.summarise(record);
    }
  };

  const tick = () => {
    if (busy) return;
    busy = true;
    running = run()
      .catch((error: unknown) => logger.warn({ err: error }, 'Maintenance pass failed'))
      .finally(() => {
        busy = false;
      });
  };
  const timer = setInterval(tick, intervalMs);
  tick();

  return {
    async stop() {
      clearInterval(timer);
      await running;
    },
  };
}
