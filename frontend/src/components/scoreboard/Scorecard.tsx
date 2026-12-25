import { formatOvers, getTeam, runRate, strikeRate, type InningsState } from '@krikbuzz/shared';
import type { CSSProperties, ReactNode } from 'react';
import { TeamCrest } from '@/components/ui/TeamCrest';

const number = 'px-2 py-2.5 text-right tabular-nums';

function Table({ caption, columns, children }: { caption: string; columns: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-md text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-stand text-muted">
          <tr>{columns.map((column, index) => <th key={column} scope="col" className={index === 0 ? 'px-4 py-2.5 text-left font-medium sm:px-5' : 'px-2 py-2.5 text-right font-medium last:pr-4 sm:last:pr-5'}>{column}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line/50">{children}</tbody>
      </table>
    </div>
  );
}

/** Full scorecard for one innings, live or archived. */
export function Scorecard({ innings }: { innings: InningsState }) {
  const team = getTeam(innings.battingTeam);
  const { extras } = innings;
  const yetToBat = team.squad.slice(innings.batting.length).map((player) => player.name);
  return (
    <section aria-label={`${team.name} scorecard`} className="overflow-hidden rounded-card border border-line/70 bg-card shadow-card">
      <header className="outfield flex items-center gap-3 px-4 py-4 sm:px-5" style={{ '--team': team.color } as CSSProperties}>
        <TeamCrest teamId={team.id} className="size-13" />
        <h2 className="min-w-0 flex-1 truncate text-lg font-semibold">{team.name}</h2>
        <p className="score-type text-3xl font-extrabold">{innings.runs}/{innings.wickets} <span className="text-lg font-medium text-muted">({formatOvers(innings.legalBalls)})</span></p>
      </header>

      <Table caption={`${team.name} batting`} columns={['Batter', 'R', 'B', '4s', '6s', 'SR']}>
        {innings.batting.map((line) => (
          <tr key={line.name}>
            <th scope="row" className="px-4 py-2.5 text-left font-semibold sm:px-5">
              {line.name}
              <span className={`block text-xs font-normal ${line.isOut ? 'text-muted' : 'text-pitch'}`}>{line.dismissal ?? 'not out'}</span>
            </th>
            <td className={`${number} score-type text-xl leading-none font-bold`}>{line.runs}</td>
            <td className={number}>{line.balls}</td>
            <td className={number}>{line.fours}</td>
            <td className={number}>{line.sixes}</td>
            <td className={`${number} pr-4 text-muted sm:pr-5`}>{strikeRate(line.runs, line.balls).toFixed(1)}</td>
          </tr>
        ))}
      </Table>
      <div className="space-y-1.5 border-t border-line/50 px-4 py-3 text-sm sm:px-5">
        <p><span className="font-semibold">Extras {extras.total}</span> <span className="text-muted">(wd {extras.wides}, nb {extras.noBalls}, b {extras.byes}, lb {extras.legByes})</span></p>
        {yetToBat.length > 0 && <p className="text-muted"><span className="font-semibold text-ink">{innings.isComplete ? 'Did not bat' : 'Yet to bat'}</span> {yetToBat.join(', ')}</p>}
      </div>

      <Table caption={`${getTeam(innings.bowlingTeam).name} bowling`} columns={['Bowler', 'O', 'M', 'R', 'W', 'Dots', 'Econ']}>
        {innings.bowling.map((line) => (
          <tr key={line.name}>
            <th scope="row" className="px-4 py-2.5 text-left font-semibold sm:px-5">{line.name}</th>
            <td className={number}>{formatOvers(line.legalBalls)}</td>
            <td className={number}>{line.maidens}</td>
            <td className={number}>{line.runs}</td>
            <td className={`${number} score-type text-xl leading-none font-bold`}>{line.wickets}</td>
            <td className={number}>{line.dots}</td>
            <td className={`${number} pr-4 text-muted sm:pr-5`}>{runRate(line.runs, line.legalBalls).toFixed(1)}</td>
          </tr>
        ))}
      </Table>

      <div className="border-t border-line/50 px-4 py-4 text-sm sm:px-5">
        <h3 className="mb-2 font-semibold">Fall of wickets</h3>
        {innings.fallOfWickets.length === 0 ? <p className="text-muted">No wickets have fallen.</p> : (
          <ol className="flex flex-wrap gap-x-5 gap-y-1.5 text-muted">
            {innings.fallOfWickets.map((fall) => (
              <li key={fall.wicket}><span className="font-semibold text-ink tabular-nums">{fall.runs}/{fall.wicket}</span> {fall.batter} ({formatOvers(fall.legalBalls)})</li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
