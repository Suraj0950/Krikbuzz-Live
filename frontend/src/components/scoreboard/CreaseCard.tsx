import { formatOvers, runRate, strikeRate, type InningsState } from '@krikbuzz/shared';

const head = 'pb-2 text-right font-medium first:text-left';
const cell = 'py-1.5 text-right tabular-nums first:text-left';

/** The two batters at the crease and the bowler in action. */
export function CreaseCard({ innings }: { innings: InningsState }) {
  const batters = innings.batting.filter((line) => line.name === innings.striker || line.name === innings.nonStriker);
  const bowler = innings.bowling.find((line) => line.name === innings.bowler);
  return (
    <div className="grid gap-x-10 gap-y-5 text-sm lg:grid-cols-2">
      <table className="w-full">
        <caption className="sr-only">Batters at the crease</caption>
        <thead className="text-muted">
          <tr>{['Batter', 'R', 'B', '4s', '6s', 'SR'].map((label) => <th key={label} scope="col" className={head}>{label}</th>)}</tr>
        </thead>
        <tbody>
          {batters.map((line) => {
            const isOnStrike = line.name === innings.striker;
            return (
              <tr key={line.name}>
                <th scope="row" className={`${cell} font-semibold`}>
                  {line.name}
                  {isOnStrike && <span className="ml-1.5 inline-block size-1.5 rounded-full bg-lime align-middle"><span className="sr-only"> (on strike)</span></span>}
                </th>
                <td className={`${cell} font-display text-base font-bold`}>{line.runs}</td>
                <td className={cell}>{line.balls}</td>
                <td className={cell}>{line.fours}</td>
                <td className={cell}>{line.sixes}</td>
                <td className={`${cell} text-muted`}>{strikeRate(line.runs, line.balls).toFixed(1)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <table className="h-fit w-full">
        <caption className="sr-only">Current bowler</caption>
        <thead className="text-muted">
          <tr>{['Bowler', 'O', 'M', 'R', 'W', 'Econ'].map((label) => <th key={label} scope="col" className={head}>{label}</th>)}</tr>
        </thead>
        <tbody>
          {bowler ? (
            <tr>
              <th scope="row" className={`${cell} font-semibold`}>{bowler.name}</th>
              <td className={cell}>{formatOvers(bowler.legalBalls)}</td>
              <td className={cell}>{bowler.maidens}</td>
              <td className={cell}>{bowler.runs}</td>
              <td className={`${cell} font-display text-base font-bold`}>{bowler.wickets}</td>
              <td className={`${cell} text-muted`}>{runRate(bowler.runs, bowler.legalBalls).toFixed(1)}</td>
            </tr>
          ) : (
            <tr><td colSpan={6} className="py-1.5 text-muted">Waiting for the first ball</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
