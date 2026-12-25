import { getChase, getFixture, getTeam, type MatchState } from '@krikbuzz/shared';
import { plural } from './format';

/** The one sentence a fan wants first: the result, the chase, or how the match began. */
export function matchSituation(state: MatchState): string {
  if (state.result) return state.result.summary;
  const innings = state.innings.at(-1);
  if (!innings) return 'The first ball is moments away';
  if (innings.isComplete) return `Innings complete. ${getTeam(innings.bowlingTeam).name} need ${innings.runs + 1} to win`;
  const chase = getChase(innings);
  if (chase) return `${getTeam(innings.battingTeam).name} need ${plural(chase.runsRequired, 'run')} from ${plural(chase.ballsRemaining, 'ball')}`;
  const { tossWinner, tossDecision } = getFixture(state.fixture);
  return `${tossWinner.name} won the toss and chose to ${tossDecision}`;
}
