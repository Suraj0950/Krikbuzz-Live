import type { Ball } from '@krikbuzz/shared';
import { Zap } from 'lucide-react';
import { BallChip } from '@/components/scoreboard/BallChip';
import { EmptyState } from '@/components/ui/states';
import { useMatchStore } from '@/store/matchStore';
import { ballPosition, ballTone } from '@/utils/ball';

const MAX_EVENTS = 8;

const headline = (ball: Ball): string =>
  ball.isWicket ? `${ball.dismissedPlayer} out, ${ball.dismissalType}` : `${ball.batsman} hits ${ball.batRuns === 6 ? 'a six' : 'a four'}`;

/** Wickets and boundaries of the current innings, newest first. */
export function MatchTimeline() {
  const feed = useMatchStore((store) => store.feed);
  const innings = feed[0]?.ball.innings;
  const events = feed.map(({ ball }) => ball).filter((ball) => ball.innings === innings && ['wicket', 'six', 'four'].includes(ballTone(ball))).slice(0, MAX_EVENTS);
  if (events.length === 0) return <EmptyState icon={Zap} title="Waiting for the first big moment">Wickets and boundaries appear here.</EmptyState>;
  return (
    <ol className="relative space-y-4 before:absolute before:inset-y-4 before:left-[1.0625rem] before:w-px before:bg-line">
      {events.map((ball) => (
        <li key={ball.seq} className="relative flex items-center gap-3">
          <BallChip ball={ball} className="size-9" />
          <div className="min-w-0 text-sm">
            <p className="truncate font-semibold">{headline(ball)}</p>
            <p className="text-muted">{ballPosition(ball)} overs, {ball.bowler} bowling</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
