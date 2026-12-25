import { OVERS_PER_INNINGS, type InningsState } from '@krikbuzz/shared';
import { plural } from '@/utils/format';

/** The innings at a glance: one column per over, a dot for each wicket, and the overs still to come. */
export function InningsTrack({ innings }: { innings: InningsState }) {
  const { currentOver } = innings;
  const isLive = !innings.isComplete && currentOver.deliveries > 0;
  const bowled = [...innings.overs, ...(isLive ? [currentOver] : [])];
  const tallest = Math.max(12, ...bowled.map((over) => over.runs));
  return (
    <div className="min-w-0 flex-1">
      <h3 className="mb-2.5 font-sans text-sm font-medium text-muted">Runs by over</h3>
      <div role="img" aria-label={`Runs by over: ${bowled.map((over) => over.runs).join(', ') || 'none yet'}`} className="flex h-20 items-end gap-1 sm:gap-1.5">
        {Array.from({ length: OVERS_PER_INNINGS }, (_, index) => {
          const over = bowled[index];
          if (!over) return <span key={index} className="h-1 flex-1 rounded-full bg-white/12" />;
          return (
            <span key={index} title={`Over ${index + 1}: ${plural(over.runs, 'run')}, ${plural(over.wickets, 'wicket')}`} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              {Array.from({ length: Math.min(over.wickets, 3) }, (_, wicket) => <span key={wicket} className="size-1.5 shrink-0 rounded-full bg-danger" />)}
              <span className={`min-h-1 w-full rounded-md transition-[height] duration-300 ${isLive && index === bowled.length - 1 ? 'bg-lime' : 'bg-linear-to-t from-(--team)/55 to-(--team)'}`} style={{ height: `${(over.runs / tallest) * 78}%` }} />
            </span>
          );
        })}
      </div>
    </div>
  );
}
