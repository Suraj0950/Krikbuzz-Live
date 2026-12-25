import { getTeam, type InningsState } from '@krikbuzz/shared';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts';
import { AXIS, ChartTable, INNINGS_COLORS, LegendItem, TooltipBox } from './chartTheme';

interface Point {
  over: number;
  first?: number;
  second?: number;
}
const KEYS = ['first', 'second'] as const;

/** Cumulative score at the end of each over, plus the live position within the current one. */
function toPoints(innings: InningsState[]): Point[] {
  const points = new Map<number, Point>([[0, { over: 0 }]]);
  innings.forEach((state, index) => {
    const key = KEYS[index]!;
    points.get(0)![key] = 0;
    let total = 0;
    const put = (over: number) => points.set(over, { ...(points.get(over) ?? { over }), [key]: total });
    for (const over of state.overs) {
      total += over.runs;
      put(over.over + 1);
    }
    if (!state.isComplete && state.currentOver.deliveries > 0) {
      total += state.currentOver.runs;
      put(Number((state.legalBalls / 6).toFixed(2)));
    }
  });
  return [...points.values()].sort((a, b) => a.over - b.over);
}

export function RunWormChart({ innings }: { innings: InningsState[] }) {
  const data = toPoints(innings);
  const best = Math.max(50, ...innings.map((state) => state.runs));
  const runTicks = Array.from({ length: Math.ceil(best / 50) + 1 }, (_, index) => index * 50);
  const names = innings.map((state) => getTeam(state.battingTeam).name);
  const renderTooltip = ({ active, payload, label }: TooltipContentProps) =>
    active && payload.length > 0 ? (
      <TooltipBox title={`After ${Number.isInteger(Number(label)) ? `${label} overs` : 'the latest ball'}`}>
        {payload.map((entry) => <p key={String(entry.dataKey)} className="tabular-nums">{names[KEYS.indexOf(entry.dataKey as 'first')]}: {String(entry.value)}</p>)}
      </TooltipBox>
    ) : null;

  return (
    <figure>
      {names.length > 1 && <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1">{names.map((name, index) => <LegendItem key={name} color={INNINGS_COLORS[index]!} label={name} />)}</div>}
      <div className="h-60" role="img" aria-label={`Runs by over. ${innings.map((state, index) => `${names[index]} ${state.runs}`).join(', ')}.`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -18 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="var(--color-line)" strokeOpacity={0.6} />
            <XAxis dataKey="over" type="number" domain={[0, 20]} ticks={[0, 5, 10, 15, 20]} {...AXIS} />
            <YAxis ticks={runTicks} domain={[0, runTicks.at(-1)!]} {...AXIS} axisLine={false} />
            <Tooltip content={renderTooltip} cursor={{ stroke: 'var(--color-muted)', strokeWidth: 1 }} />
            {innings.map((state, index) => (
              <Line key={state.innings} dataKey={KEYS[index]} stroke={INNINGS_COLORS[index]} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
                dot={false} connectNulls isAnimationActive={false} activeDot={{ r: 5, stroke: 'var(--color-card)', strokeWidth: 2 }} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ChartTable columns={['Over', ...names]} rows={data.map((point) => [point.over, ...names.map((_, index) => point[KEYS[index]!] ?? '–')])} />
    </figure>
  );
}
