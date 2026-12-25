import type { ReactNode } from 'react';

export const INNINGS_COLORS = ['var(--color-innings-1)', 'var(--color-innings-2)'] as const;
export const AXIS = { stroke: 'var(--color-line)', tick: { fill: 'var(--color-muted)', fontSize: 12 }, tickLine: false } as const;

export const TooltipBox = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="rounded-lg border border-line bg-raised px-3 py-2 text-sm shadow-card">
    <p className="mb-1 font-semibold">{title}</p>
    {children}
  </div>
);

export const LegendItem = ({ color, label }: { color: string; label: string }) => (
  <span className="inline-flex items-center gap-2 text-sm text-muted"><span aria-hidden className="h-0.5 w-4 rounded" style={{ background: color }} />{label}</span>
);

/** The same numbers as text, for screen readers and anyone who prefers a table. */
export function ChartTable({ columns, rows }: { columns: string[]; rows: (string | number)[][] }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="w-fit cursor-pointer text-muted hover:text-ink">View as table</summary>
      <div className="mt-2 max-h-56 overflow-auto rounded-lg border border-line/60">
        <table className="w-full tabular-nums">
          <thead className="sticky top-0 bg-stand text-muted"><tr>{columns.map((column) => <th key={column} scope="col" className="px-3 py-1.5 text-left font-medium">{column}</th>)}</tr></thead>
          <tbody>{rows.map((row) => <tr key={String(row[0])} className="border-t border-line/40">{row.map((value, index) => <td key={columns[index]} className="px-3 py-1.5">{value}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </details>
  );
}
