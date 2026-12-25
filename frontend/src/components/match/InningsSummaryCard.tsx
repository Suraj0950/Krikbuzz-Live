import { getTeam, type InningsRecord } from '@krikbuzz/shared';
import { Card } from '@/components/ui/Card';

export function InningsSummaryCard({ record }: { record: InningsRecord }) {
  if (!record.summary) return null;
  const { headline, highlights } = record.summary;
  return (
    <Card title={`${getTeam(record.scorecard.battingTeam).name} innings in three moments`}>
      <p className="font-display text-lg font-semibold">{headline}</p>
      <ol className="mt-4 space-y-3 text-sm">
        {highlights.map((highlight, index) => (
          <li key={highlight} className="flex gap-3">
            <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-pitch/15 text-xs font-bold text-pitch">{index + 1}</span>
            <span className="pt-0.5 text-ink/90">{highlight}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
