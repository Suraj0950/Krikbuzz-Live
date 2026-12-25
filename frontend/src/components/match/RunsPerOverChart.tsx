import { isFirstInnings, type InningsState, type OverSummary } from '@krikbuzz/shared';
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts';
import { plural } from '@/utils/format';
import { AXIS, ChartTable, INNINGS_COLORS, TooltipBox } from './chartTheme';

type Row = OverSummary & { label: number; wicketMark: string };

/** Runs in each over; a W above the bar marks each wicket. */
export function RunsPerOverChart({ innings }: { innings: InningsState }) {
  const { currentOver, bowler } = innings;
  const live = !innings.isComplete && currentOver.deliveries > 0 && bowler ? [{ ...currentOver, bowler }] : [];
  const rows: Row[] = [...innings.overs, ...live].map((over) => ({
    over: over.over, runs: over.runs, wickets: over.wickets, bowler: over.bowler, label: over.over + 1, wicketMark: 'W'.repeat(over.wickets),
  }));
  const best = Math.max(10, ...rows.map((row) => row.runs));
  const step = best > 20 ? 10 : 5;
  const runTicks = Array.from({ length: Math.ceil(best / step) + 1 }, (_, index) => index * step);
  const renderTooltip = ({ active, payload }: TooltipContentProps) => {
    const row = payload[0]?.payload as Row | undefined;
    return active && row ? (
      <TooltipBox title={`Over ${row.label}`}><p className="tabular-nums">{plural(row.runs, 'run')}, {plural(row.wickets, 'wicket')}</p><p className="text-muted">{row.bowler}</p></TooltipBox>
    ) : null;
  };

  return (
    <figure>
      <div className="h-60" role="img" aria-label={`Runs per over: ${rows.map((row) => row.runs).join(', ')}`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 18, right: 4, bottom: 0, left: -18 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="var(--color-line)" strokeOpacity={0.6} />
            <XAxis dataKey="label" interval="preserveStartEnd" {...AXIS} />
            <YAxis ticks={runTicks} domain={[0, runTicks.at(-1)!]} {...AXIS} axisLine={false} />
            <Tooltip content={renderTooltip} cursor={{ fill: 'var(--color-raised)', opacity: 0.6 }} />
            <Bar dataKey="runs" fill={INNINGS_COLORS[isFirstInnings(innings.innings) ? 0 : 1]} radius={[4, 4, 0, 0]} maxBarSize={20} isAnimationActive={false}>
              <LabelList dataKey="wicketMark" position="top" fill="var(--color-danger)" fontSize={12} fontWeight={700} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartTable columns={['Over', 'Runs', 'Wickets', 'Bowler']} rows={rows.map((row) => [row.label, row.runs, row.wickets, row.bowler])} />
    </figure>
  );
}
