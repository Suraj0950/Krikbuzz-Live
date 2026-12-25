import { formatOvers, getTeam, strikeRate, type InningsRecord, type InningsState, type InningsSummary, type MatchState } from '@krikbuzz/shared';
import { z } from 'zod';
import type { AiClient } from '../ai/aiClient';
import { isGrounded } from '../ai/grounding';
import type { EventBus } from '../events/eventBus';
import { statisticsRepository } from '../repositories/statistics.repository';

const SYSTEM_PROMPT = `Rewrite a cricket innings summary to be vivid but accurate. Use only the supplied facts; keep every number and name unchanged; add nothing.
Reply with JSON only: {"headline": string, "highlights": [string, string, string]}. Each highlight is one sentence.`;

const aiSummarySchema = z.object({ headline: z.string().min(5).max(160), highlights: z.array(z.string().min(5).max(220)).length(3) });

/** Three highlights computed from the scorecard: best batter, best bowler, biggest over. */
export function summariseInnings(innings: InningsState): Omit<InningsSummary, 'source'> {
  const batter = [...innings.batting].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0]!;
  const bowler = [...innings.bowling].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0]!;
  const over = [...innings.overs].sort((a, b) => b.runs - a.runs)[0]!;
  const batting = getTeam(innings.battingTeam).name;
  return {
    headline: `${batting} finish on ${innings.runs}/${innings.wickets} from ${formatOvers(innings.legalBalls)} overs`,
    highlights: [
      `${batter.name} top-scored with ${batter.runs} off ${batter.balls} balls (strike rate ${strikeRate(batter.runs, batter.balls)}).`,
      `${bowler.name} led the bowling with figures of ${bowler.wickets}/${bowler.runs} in ${formatOvers(bowler.legalBalls)} overs.`,
      `The biggest over was number ${over.over + 1}, bowled by ${over.bowler}, which went for ${over.runs} runs.`,
    ],
  };
}

export class InningsArchiveService {
  constructor(
    private readonly ai: AiClient,
    private readonly bus: EventBus,
  ) {}

  /** Stores every completed innings in the state. Idempotent; returns the newly archived ones. */
  async archiveCompleted(state: MatchState): Promise<number[]> {
    const archived: number[] = [];
    for (const innings of state.innings.filter((candidate) => candidate.isComplete)) {
      const isNew = await statisticsRepository.archive({
        matchId: state.matchId,
        fixture: state.fixture,
        innings: innings.innings,
        scorecard: innings,
        result: innings === state.innings[1] ? state.result : null,
        summary: null,
        completedAt: new Date().toISOString(),
      });
      if (isNew) archived.push(innings.innings);
    }
    return archived;
  }

  async summarise(record: InningsRecord): Promise<void> {
    const { matchId, innings, fixture } = record;
    await statisticsRepository.saveSummary(matchId, innings, await this.write(record.scorecard));
    await this.bus.publish({ type: 'innings_summary', matchId, data: { innings, fixture } });
  }

  private async write(scorecard: InningsState): Promise<InningsSummary> {
    const facts = summariseInnings(scorecard);
    const reply = await this.ai.complete({ purpose: 'summary', system: SYSTEM_PROMPT, user: JSON.stringify(facts), json: true });
    if (reply) {
      try {
        const candidate = aiSummarySchema.parse(JSON.parse(reply));
        const text = [candidate.headline, ...candidate.highlights].join(' ');
        if (isGrounded(text, [facts.headline, ...facts.highlights].join(' '))) return { ...candidate, source: 'ai' };
      } catch {
        // Malformed output falls through to the computed summary.
      }
    }
    return { ...facts, source: 'template' };
  }
}
