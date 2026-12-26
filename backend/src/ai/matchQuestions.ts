import {
  BALLS_PER_INNINGS,
  TEAMS,
  formatOvers,
  getChase,
  getFixture,
  getTeam,
  isFirstInnings,
  runRate,
  strikeRate,
  type Ball,
  type BatterLine,
  type BowlerLine,
  type FixtureHistoryItem,
  type InningsState,
  type MatchState,
} from '@krikbuzz/shared';

/** Everything an answer may be based on. All of it comes from MongoDB. */
export interface VerifiedMatchData {
  state: MatchState;
  previousResult: FixtureHistoryItem | null;
}

interface QuestionContext extends VerifiedMatchData {
  question: string;
  innings: InningsState;
}

interface Intent {
  id: string;
  pattern: RegExp;
  /** A verified sentence, or null when the data cannot answer the question. */
  answer(context: QuestionContext): string | null;
}

const plural = (count: number, noun: string): string => `${count} ${noun}${count === 1 ? '' : 's'}`;
const team = (id: string): string => getTeam(id).name;
const scoreOf = (innings: InningsState): string =>
  `${team(innings.battingTeam)} are ${innings.runs}/${innings.wickets} after ${formatOvers(innings.legalBalls)} overs`;

const batters = (state: MatchState): BatterLine[] => state.innings.flatMap((innings) => innings.batting);
const bowlers = (state: MatchState): BowlerLine[] => state.innings.flatMap((innings) => innings.bowling);

const batterText = (line: BatterLine): string => `${line.name} with ${plural(line.runs, 'run')} off ${plural(line.balls, 'ball')}`;
const bowlerText = (line: BowlerLine): string =>
  `${line.name} with ${plural(line.wickets, 'wicket')} for ${plural(line.runs, 'run')} in ${formatOvers(line.legalBalls)} overs`;

function leaders<T>(items: T[], compare: (a: T, b: T) => number): T[] {
  const sorted = [...items].sort(compare);
  return sorted.filter((item) => compare(sorted[0]!, item) === 0);
}

function teamInQuestion(question: string): string | null {
  const lower = question.toLowerCase();
  const found = TEAMS.find(
    ({ name, city, short }) =>
      [name, city, name.split(' ')[1]!].some((label) => lower.includes(label.toLowerCase())) ||
      new RegExp(`\\b${short}\\b`, 'i').test(question),
  );
  return found?.id ?? null;
}

/** Matches a full name, or a first name or surname when it is unambiguous among those playing. */
export function playerInQuestion(question: string, state: MatchState): string | null {
  const fixture = getFixture(state.fixture || 1);
  const names = [...fixture.first.squad, ...fixture.second.squad].map((player) => player.name);
  const lower = question.toLowerCase();
  const full = names.find((name) => lower.includes(name.toLowerCase()));
  if (full) return full;
  const words = new Set(lower.match(/[a-z]+/g) ?? []);
  const partial = names.filter((name) => name.toLowerCase().split(' ').some((part) => part.length > 2 && words.has(part)));
  return partial.length === 1 ? partial[0]! : null;
}

function playerAnswer({ question, state }: QuestionContext): string | null {
  const name = playerInQuestion(question, state);
  if (!name) return null;
  const batting = batters(state).find((line) => line.name === name);
  const bowling = bowlers(state).find((line) => line.name === name);
  const parts: string[] = [];
  if (batting) {
    const status = batting.isOut ? `out (${batting.dismissal})` : 'not out';
    parts.push(
      `has scored ${plural(batting.runs, 'run')} off ${plural(batting.balls, 'ball')} with ${plural(batting.fours, 'four')} and ${batting.sixes} ${batting.sixes === 1 ? 'six' : 'sixes'}, strike rate ${strikeRate(batting.runs, batting.balls)}, ${status}`,
    );
  }
  if (bowling) {
    parts.push(`has taken ${plural(bowling.wickets, 'wicket')} for ${plural(bowling.runs, 'run')} in ${formatOvers(bowling.legalBalls)} overs`);
  }
  return parts.length > 0 ? `${name} ${parts.join(' and ')}.` : `${name} is in the playing squad but has not batted or bowled in this match yet.`;
}

function describeBall(ball: Ball): string {
  const label = `Over ${ball.over + 1}, ball ${ball.ball}: ${ball.bowler} to ${ball.batsman}`;
  if (ball.isWicket) return `${label}, wicket! ${ball.dismissedPlayer} was out (${ball.dismissalType}).`;
  const extra = { wide: ' (wide)', noball: ' (no-ball)', bye: ' (byes)', legbye: ' (leg-byes)' };
  return `${label}, ${plural(ball.runs, 'run')}${ball.extraType ? extra[ball.extraType] : ''}.`;
}

/** Ordered from most to least specific; the first match wins. */
const INTENTS: Intent[] = [
  {
    id: 'previous_result',
    pattern: /\b(?:last|previous) (?:match|game|fixture)\b/i,
    answer: ({ previousResult }) =>
      previousResult && `In the previous match, ${previousResult.result.summary}. ${previousResult.result.playerOfTheMatch} was player of the match.`,
  },
  {
    id: 'required_run_rate',
    pattern: /\brequired (?:run ?)?rate\b|\brrr\b|\basking rate\b/i,
    answer: ({ innings }) => {
      const chase = getChase(innings);
      if (!chase) return `${team(innings.battingTeam)} are batting first, so there is no required run rate yet.`;
      return `The required run rate is ${chase.requiredRunRate}: ${plural(chase.runsRequired, 'run')} needed from ${plural(chase.ballsRemaining, 'ball')}.`;
    },
  },
  {
    id: 'runs_required',
    pattern: /\b(?:runs?|how (?:many|much)(?! (?:overs?|balls?|wickets?)\b)).*\b(?:requir|need|to win|remaining|left)|\bneed(?:ed|s)?\b.*\b(?:runs?|win)\b|\btarget\b|\bchasing\b|\bequation\b/i,
    answer: ({ innings }) => {
      const chase = getChase(innings);
      if (!chase) return `${team(innings.battingTeam)} are batting first, so no target has been set yet. ${scoreOf(innings)}.`;
      if (chase.runsRequired === 0) return `${team(innings.battingTeam)} have already reached the target of ${chase.target}.`;
      return `${team(innings.battingTeam)} need ${plural(chase.runsRequired, 'more run')} from ${plural(chase.ballsRemaining, 'ball')} to reach the target of ${chase.target}.`;
    },
  },
  {
    id: 'last_wicket',
    pattern: /\b(?:last|latest|recent|previous) (?:wicket|dismissal|(?:batter|batsman|player) (?:out|dismissed))\b|\bwho (?:just )?got out\b/i,
    answer: ({ innings }) => {
      const fall = innings.fallOfWickets.at(-1);
      if (!fall) return `No wickets have fallen in this innings yet.`;
      const line = innings.batting.find((batter) => batter.name === fall.batter)!;
      return `The last wicket to fall was ${fall.batter} for ${line.runs} (${line.dismissal}), at ${fall.runs}/${fall.wicket} after ${formatOvers(fall.legalBalls)} overs.`;
    },
  },
  {
    id: 'last_ball',
    pattern: /\b(?:last|latest|previous) (?:ball|delivery)\b/i,
    answer: ({ state }) => {
      const ball = state.recentBalls.at(-1);
      return ball ? describeBall(ball) : null;
    },
  },
  {
    id: 'last_over',
    pattern: /\b(?:last|previous) over\b/i,
    answer: ({ innings }) => {
      const over = innings.overs.at(-1);
      return over
        ? `Over ${over.over + 1}, bowled by ${over.bowler}, went for ${plural(over.runs, 'run')} with ${plural(over.wickets, 'wicket')}.`
        : 'The first over of this innings is still in progress.';
    },
  },
  {
    id: 'most_expensive_over',
    pattern: /\b(?:expensive|costl(?:y|iest)|biggest|highest[- ]scoring|most runs)\b.*\bover\b|\bover\b.*\b(?:expensive|costl(?:y|iest)|biggest|most runs)\b/i,
    answer: ({ state }) => {
      const overs = state.innings.flatMap((innings) => innings.overs.map((over) => ({ ...over, battingTeam: innings.battingTeam })));
      const best = leaders(overs, (a, b) => b.runs - a.runs);
      if (!best[0]) return 'No over has been completed in this match yet.';
      const text = best.map(({ over, bowler, battingTeam }) => `over ${over + 1} of ${team(battingTeam)}'s innings, bowled by ${bowler}`).join('; ');
      return `The most expensive ${best.length === 1 ? 'over' : 'overs'} so far, for ${plural(best[0].runs, 'run')}${best.length === 1 ? '' : ' each'}: ${text}.`;
    },
  },
  {
    id: 'most_wickets',
    pattern: /\b(?:most|highest|leading|top|best) (?:\w+ )?(?:wickets?|bowl\w*)\b|\bwicket[- ]taker\b/i,
    answer: ({ state }) => {
      const best = leaders(bowlers(state), (a, b) => b.wickets - a.wickets || a.runs - b.runs);
      if (!best[0]?.wickets) return 'No bowler has taken a wicket in this match yet.';
      return best.length === 1
        ? `The leading wicket-taker in this match is ${bowlerText(best[0])}.`
        : `${best.map((line) => line.name).join(' and ')} lead the way with ${plural(best[0].wickets, 'wicket')} each for ${plural(best[0].runs, 'run')}.`;
    },
  },
  {
    id: 'best_economy',
    pattern: /\beconom/i,
    answer: ({ question, state }) => {
      const asked = playerInQuestion(question, state);
      const eligible = bowlers(state).filter((line) => (asked ? line.name === asked : line.legalBalls >= 6));
      const best = leaders(eligible, (a, b) => runRate(a.runs, a.legalBalls) - runRate(b.runs, b.legalBalls))[0];
      if (!best || best.legalBalls === 0) return asked ? null : 'No bowler has completed an over yet.';
      const rate = runRate(best.runs, best.legalBalls);
      return asked
        ? `${best.name} has an economy rate of ${rate} from ${formatOvers(best.legalBalls)} overs.`
        : `${best.name} has the best economy rate in this match: ${rate} from ${formatOvers(best.legalBalls)} overs (minimum one over).`;
    },
  },
  {
    id: 'top_scorer',
    pattern: /\b(?:top|highest|leading|best|most) (?:run[- ]?)?(?:scor\w*|runs?|batter|batsman|batting)\b/i,
    answer: ({ state }) => {
      const best = leaders(batters(state), (a, b) => b.runs - a.runs);
      if (!best[0]?.runs) return 'Nobody has scored a run off the bat yet.';
      return best.length === 1
        ? `The top scorer in this match is ${batterText(best[0])}.`
        : `${best.map((line) => line.name).join(' and ')} are the joint top scorers with ${plural(best[0].runs, 'run')} each.`;
    },
  },
  {
    id: 'strike_rate',
    pattern: /\bstrike rate\b/i,
    answer: (context) => {
      if (playerInQuestion(context.question, context.state)) return playerAnswer(context);
      const best = leaders(
        batters(context.state).filter((line) => line.balls >= 10),
        (a, b) => strikeRate(b.runs, b.balls) - strikeRate(a.runs, a.balls),
      )[0];
      return best ? `${best.name} has the best strike rate in this match: ${strikeRate(best.runs, best.balls)} (minimum 10 balls faced).` : 'No batter has faced 10 balls yet.';
    },
  },
  { id: 'player', pattern: /(?:)/, answer: playerAnswer },
  {
    id: 'sixes_and_fours',
    pattern: /\b(?:six(?:es)?|fours?|boundar(?:y|ies))\b/i,
    answer: ({ question, state }) => {
      const sum = (pick: (line: BatterLine) => number) => batters(state).reduce((total, line) => total + pick(line), 0);
      const sixes = `${sum((line) => line.sixes)} ${sum((line) => line.sixes) === 1 ? 'six' : 'sixes'}`;
      const fours = plural(sum((line) => line.fours), 'four');
      if (/\bboundar/i.test(question)) return `There have been ${fours} and ${sixes} in this match.`;
      const isSix = /\bsix/i.test(question);
      if (/\b(?:who|most)\b/i.test(question)) {
        const count = (line: BatterLine) => (isSix ? line.sixes : line.fours);
        const best = leaders(batters(state), (a, b) => count(b) - count(a));
        if (!best[0] || count(best[0]) === 0) return `Nobody has hit a ${isSix ? 'six' : 'four'} yet.`;
        return `${best.map((line) => line.name).join(' and ')} ${best.length === 1 ? 'has' : 'have'} hit the most: ${count(best[0])}${best.length === 1 ? '' : ' each'}.`;
      }
      return `There have been ${isSix ? sixes : fours} in this match.`;
    },
  },
  {
    id: 'extras',
    pattern: /\b(?:extras?|wides?|no[- ]?balls?|byes?)\b/i,
    answer: ({ innings: { extras, battingTeam } }) =>
      `${team(battingTeam)} have received ${plural(extras.total, 'extra')}: ${plural(extras.wides, 'wide')}, ${plural(extras.noBalls, 'no-ball')}, ${plural(extras.byes, 'bye')} and ${plural(extras.legByes, 'leg-bye')}.`,
  },
  {
    id: 'partnership',
    pattern: /\bpartnership\b/i,
    answer: ({ innings }) =>
      innings.isComplete
        ? 'The innings is over, so there is no current partnership.'
        : `${innings.striker} and ${innings.nonStriker} have added ${plural(innings.partnership.runs, 'run')} from ${plural(innings.partnership.balls, 'ball')}.`,
  },
  {
    id: 'current_bowler',
    pattern: /\b(?:who|which|current|name).*\bbowl(?:er|ing)\b|\bbowler\b/i,
    answer: ({ innings }) => {
      const line = innings.bowling.find((bowler) => bowler.name === innings.bowler);
      return line ? `The current bowler is ${bowlerText(line)}.` : null;
    },
  },
  {
    id: 'current_batters',
    pattern: /\b(?:who|which|current|name).*\b(?:batt?ers?|bats(?:man|men)|batting|crease|strike)\b/i,
    answer: ({ innings, question }) => {
      if (innings.isComplete) return `The innings is complete. ${scoreOf(innings)}.`;
      if (/\bteam\b/i.test(question)) return `${team(innings.battingTeam)} are batting.`;
      const line = (name: string | null) => innings.batting.find((batter) => batter.name === name)!;
      return `${batterText(line(innings.striker))} is on strike, and ${batterText(line(innings.nonStriker))} is at the other end.`;
    },
  },
  {
    id: 'first_innings_score',
    pattern: /\bfirst innings\b/i,
    answer: ({ state }) => {
      const first = state.innings.find((innings) => isFirstInnings(innings.innings));
      if (!first) return null;
      return `${team(first.battingTeam)} ${first.isComplete ? 'made' : 'are'} ${first.runs}/${first.wickets} in ${formatOvers(first.legalBalls)} overs in the first innings.`;
    },
  },
  {
    id: 'wickets_fallen',
    pattern: /\bwickets?\b|\bhow many.*\bout\b/i,
    answer: ({ state, innings, question }) => {
      const asked = teamInQuestion(question);
      const chosen = state.innings.find((candidate) => candidate.battingTeam === asked) ?? innings;
      const { wickets } = chosen;
      return `${plural(wickets, 'wicket')} ${wickets === 1 ? 'has' : 'have'} fallen in ${team(chosen.battingTeam)}'s innings, with the score on ${chosen.runs}.`;
    },
  },
  {
    id: 'run_rate',
    pattern: /\brun ?rate\b|\bcrr\b|\bscoring rate\b/i,
    answer: ({ innings }) => `The current run rate is ${runRate(innings.runs, innings.legalBalls)}. ${scoreOf(innings)}.`,
  },
  {
    id: 'overs',
    pattern: /\bovers?\b|\bballs?\b.*\b(?:left|remaining)\b/i,
    answer: ({ innings }) =>
      `${formatOvers(innings.legalBalls)} overs have been bowled in this innings, leaving ${plural(BALLS_PER_INNINGS - innings.legalBalls, 'legal ball')}.`,
  },
  {
    id: 'toss',
    pattern: /\btoss\b/i,
    answer: ({ state }) => {
      const { tossWinner, tossDecision } = getFixture(state.fixture);
      return `${tossWinner.name} won the toss and chose to ${tossDecision}.`;
    },
  },
  {
    id: 'venue',
    pattern: /\b(?:venue|stadium|ground|where)\b/i,
    answer: ({ state }) => `The match is being played at ${getFixture(state.fixture).venue}.`,
  },
  {
    id: 'result',
    pattern: /\bwho (?:won|is winning|has won)\b|\bresult\b|\bplayer of the match\b/i,
    answer: ({ state, innings }) =>
      state.result
        ? `${state.result.summary}. Player of the match: ${state.result.playerOfTheMatch}.`
        : `The match is still in progress. ${scoreOf(innings)}.`,
  },
  {
    id: 'teams',
    pattern: /\b(?:which|what|who).*\b(?:teams?|playing)\b/i,
    answer: ({ state }) => {
      const { first, second } = getFixture(state.fixture);
      return `${first.name} are playing ${second.name}.`;
    },
  },
  { id: 'score', pattern: /\bscore\b|\bhow many runs\b|\btotal\b|\bwhat'?s happening\b/i, answer: ({ innings }) => `${scoreOf(innings)}.` },
];

/** Topics this system holds no data about, even if the wording resembles a known question. */
const NO_DATA =
  /\b(?:19|20)\d\d\b|\b(?:ipl|world cup|test match|odi|career|all[- ]time|ever|season|tournament|yesterday|tomorrow|weather|pitch report|age|salary|net worth|married|height)\b/i;
/** No stored fact answers these, though Krik AI may give a view in conversation. */
const FORECAST = /\b(?:will|going to|gonna|predict|chances?|probability|likely)\b/i;

export const INTENT_IDS = INTENTS.map((intent) => intent.id).filter((id) => id !== 'player');

export interface ResolvedAnswer {
  intent: string;
  answer: string;
}

export const hasNoData = (question: string): boolean => NO_DATA.test(question);
export const isOutOfScope = (question: string): boolean => hasNoData(question) || FORECAST.test(question);

/** Classifies by rules (or uses `forcedIntent`) and computes the answer from verified data. */
export function resolveQuestion(question: string, data: VerifiedMatchData, forcedIntent?: string): ResolvedAnswer | null {
  const innings = data.state.innings.at(-1);
  if (!innings || isOutOfScope(question)) return null;
  const context: QuestionContext = { ...data, question, innings };
  for (const intent of INTENTS) {
    if (forcedIntent ? intent.id !== forcedIntent : !intent.pattern.test(question)) continue;
    const answer = intent.answer(context);
    if (answer) return { intent: intent.id, answer };
    // "player" matches everything and simply passes when no player is named.
    if (intent.id !== 'player') return null;
  }
  return null;
}
