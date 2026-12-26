import { ballLabel, formatOvers, getChase, getFixture, getTeam, projectedTotal, runRate, strikeRate, type InningsState } from '@krikbuzz/shared';
import type { VerifiedMatchData } from './matchQuestions';

const team = (id: string): string => getTeam(id).name;

function describeInnings(innings: InningsState) {
  return {
    battingTeam: team(innings.battingTeam),
    bowlingTeam: team(innings.bowlingTeam),
    score: `${innings.runs}/${innings.wickets}`,
    overs: formatOvers(innings.legalBalls),
    isComplete: innings.isComplete,
    runRate: runRate(innings.runs, innings.legalBalls),
    chase: getChase(innings),
    projectedTotal: innings.isComplete || innings.target !== null ? null : projectedTotal(innings),
    extras: innings.extras,
    batting: innings.batting.map(({ name, runs, balls, fours, sixes, isOut, dismissal }) => ({
      name, runs, balls, fours, sixes, strikeRate: strikeRate(runs, balls), status: isOut ? dismissal : 'not out',
    })),
    bowling: innings.bowling.map(({ name, legalBalls, runs, wickets, maidens, dots }) => ({
      name, overs: formatOvers(legalBalls), runs, wickets, maidens, dots, economy: runRate(runs, legalBalls),
    })),
    fallOfWickets: innings.fallOfWickets.map(({ wicket, runs, legalBalls, batter }) => ({ batter, score: `${runs}/${wicket}`, overs: formatOvers(legalBalls) })),
    runsPerOver: innings.overs.map(({ over, runs, wickets, bowler }) => ({ over: over + 1, runs, wickets, bowler })),
    ...(!innings.isComplete && { onStrike: innings.striker, nonStriker: innings.nonStriker, bowler: innings.bowler, partnership: innings.partnership }),
  };
}

export type MatchDescription = ReturnType<typeof describeMatch>;

/** The whole scorecard as an LLM reads it, with rates worked out so that it need not do the arithmetic. */
export function describeMatch({ state, previousResult }: VerifiedMatchData) {
  const { first, second, venue, tossWinner, tossDecision } = getFixture(state.fixture || 1);
  return {
    format: 'T20, 20 overs a side',
    teams: [first, second].map(({ name, squad }) => ({ name, squad: squad.map((player) => `${player.name} (${player.role})`) })),
    venue,
    toss: `${tossWinner.name} chose to ${tossDecision}`,
    innings: state.innings.map(describeInnings),
    recentBalls: state.recentBalls.map((ball) => `${ball.over + 1}.${ball.ball} ${ball.bowler} to ${ball.batsman}: ${ballLabel(ball)}`),
    result: state.result,
    previousMatch: previousResult?.result ?? null,
  };
}
