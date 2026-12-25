import { formatOvers, runRate, strikeRate, type InningsState } from '@krikbuzz/shared';
import type { ReactNode } from 'react';
import { Jersey } from '@/components/ui/Jersey';
import { cn } from '@/utils/cn';

interface PlayerPanelProps {
  teamId: string;
  name: string;
  role: string;
  isActive: boolean;
  figure: ReactNode;
  figureNote: string;
  stats: [label: string, value: string | number][];
}

function PlayerPanel({ teamId, name, role, isActive, figure, figureNote, stats }: PlayerPanelProps) {
  return (
    <li className={cn('min-w-0 rounded-2xl p-4', isActive ? 'bg-[linear-gradient(150deg,color-mix(in_oklab,var(--team)_34%,transparent),rgb(255_255_255/0.04)_70%)] ring-1 ring-white/12 ring-inset' : 'bg-white/4')}>
      <div className="flex items-center gap-3">
        <Jersey teamId={teamId} name={name} className="size-15 drop-shadow-lg" />
        <div className="min-w-0">
          <p className="truncate font-display font-semibold">{name}</p>
          <p className={cn('flex items-center gap-1.5 text-sm', isActive ? 'text-lime' : 'text-muted')}>
            {isActive && <span aria-hidden className="size-1.5 rounded-full bg-lime" />}{role}
          </p>
        </div>
      </div>
      <div className="mt-4 flex items-end justify-between gap-3">
        <p className="score-type whitespace-nowrap"><span className="text-5xl leading-none font-extrabold">{figure}</span> <span className="text-lg text-muted">{figureNote}</span></p>
        <dl className="flex gap-3.5 text-right">
          {stats.map(([label, value]) => (
            <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className="score-type text-lg leading-tight font-semibold">{value}</dd></div>
          ))}
        </dl>
      </div>
    </li>
  );
}

/** The two batters at the crease and the bowler in action. */
export function CreaseCard({ innings }: { innings: InningsState }) {
  const batters = innings.batting.filter((line) => line.name === innings.striker || line.name === innings.nonStriker);
  const bowler = innings.bowling.find((line) => line.name === innings.bowler);
  return (
    <ul className="grid gap-3 md:grid-cols-3">
      {batters.map((line) => (
        <PlayerPanel key={line.name} teamId={innings.battingTeam} name={line.name} isActive={line.name === innings.striker} role={line.name === innings.striker ? 'On strike' : 'Non-striker'}
          figure={line.runs} figureNote={`(${line.balls})`} stats={[['4s', line.fours], ['6s', line.sixes], ['SR', strikeRate(line.runs, line.balls).toFixed(1)]]} />
      ))}
      {bowler ? (
        <PlayerPanel teamId={innings.bowlingTeam} name={bowler.name} isActive={false} role="Bowling"
          figure={`${bowler.wickets}/${bowler.runs}`} figureNote={`(${formatOvers(bowler.legalBalls)})`} stats={[['Dots', bowler.dots], ['Econ', runRate(bowler.runs, bowler.legalBalls).toFixed(1)]]} />
      ) : <li className="grid place-items-center p-5 text-sm text-muted">Waiting for the first ball</li>}
    </ul>
  );
}
