import { getTeam, type Ball } from '@krikbuzz/shared';

const pick = (options: string[], seq: number): string => options[seq % options.length]!;

function wicketLine(ball: Ball): string {
  const { batsman, bowler, fielder, dismissedPlayer: out, seq } = ball;
  switch (ball.dismissalType) {
    case 'bowled':
      return pick([`Bowled him! ${bowler} crashes through the defences of ${out}.`, `Timber! ${out} is bowled by ${bowler}.`], seq);
    case 'caught':
      return fielder === bowler
        ? `Caught and bowled! ${bowler} does it all alone and ${out} has to go.`
        : pick([`In the air and taken! ${fielder} holds the catch and ${out} departs.`, `Caught! ${out} finds ${fielder}, and ${bowler} has the wicket.`], seq);
    case 'lbw':
      return pick([`Trapped in front! ${out} is lbw to ${bowler}.`, `Up goes the finger! ${bowler} pins ${out} lbw.`], seq);
    case 'stumped':
      return `Stumped! ${fielder} whips off the bails and ${out} is gone.`;
    case 'run out':
      return `Run out! ${fielder} does the damage in the field and ${out} is short of the crease.`;
    default:
      return `Oh no, hit wicket! ${out ?? batsman} disturbs the stumps off ${bowler}.`;
  }
}

/** Deterministic commentary built from the delivery alone. Also the reference text for AI output. */
export function templateCommentary(ball: Ball): string {
  const { batsman, bowler, runs, seq } = ball;
  if (ball.isWicket) return wicketLine(ball);
  const runWord = runs === 1 ? 'run' : 'runs';
  switch (ball.extraType) {
    case 'wide':
      return runs === 1 ? `${bowler} strays down the wrong line. Wide called.` : `Wide from ${bowler}, and it costs ${runs} runs in all.`;
    case 'noball':
      return ball.batRuns > 0
        ? `No-ball from ${bowler}, and ${batsman} cashes in: ${runs} from the delivery. Free hit to follow!`
        : `${bowler} oversteps. No-ball, and a free hit is coming up for ${batsman}.`;
    case 'bye':
      return `Past ${batsman} and everyone else. ${runs} ${runs === 1 ? 'bye' : 'byes'} added to the total.`;
    case 'legbye':
      return `Off the pads of ${batsman}, and they collect ${runs} ${runs === 1 ? 'leg-bye' : 'leg-byes'}.`;
  }
  switch (runs) {
    case 0:
      return pick([`Tight from ${bowler}. ${batsman} can't get it away.`, `Dot ball! ${bowler} wins that contest with ${batsman}.`, `No run. ${bowler} keeps ${batsman} quiet.`], seq);
    case 1:
      return pick([`${batsman} works it away for a single.`, `Easy single for ${batsman}, who rotates the strike off ${bowler}.`, `Just the one run to ${batsman}.`], seq);
    case 4:
      return pick([`Four! ${batsman} finds the boundary off ${bowler}.`, `Cracking hit from ${batsman}, and it races away for four.`, `That's four more! ${bowler} is punished by ${batsman}.`], seq);
    case 6:
      return pick([`Six! ${batsman} launches ${bowler} over the ropes.`, `Massive hit from ${batsman}! That's gone all the way for six.`, `Up, up and away! ${batsman} sends ${bowler} into the stands for six.`], seq);
    default:
      return pick([`${batsman} pushes hard and picks up ${runs} ${runWord}.`, `Good running! ${batsman} adds ${runs} to the total.`], seq);
  }
}

const CLAIMS: { pattern: RegExp; holds: (ball: Ball) => boolean }[] = [
  { pattern: /\b(six|maximum|over the ropes?|into the (stands|crowd))\b/i, holds: (ball) => ball.batRuns === 6 },
  { pattern: /\b(four|boundary)\b/i, holds: (ball) => ball.batRuns === 4 || (ball.runs >= 4 && ball.extraType !== null) },
  { pattern: /\b(wicket|bowled|caught|lbw|stumped|departs|dismissed|run out|out)\b/i, holds: (ball) => ball.isWicket },
  { pattern: /\bwide\b/i, holds: (ball) => ball.extraType === 'wide' },
  { pattern: /\bno[- ]ball\b/i, holds: (ball) => ball.extraType === 'noball' },
  { pattern: /\b(dot|no run)\b/i, holds: (ball) => ball.runs === 0 },
];

/** Rejects AI commentary that claims something the delivery did not contain. */
export function matchesDelivery(ball: Ball, text: string): boolean {
  if (ball.isWicket && !/\b(wicket|bowled|caught|catch|lbw|stumped|departs|dismissed|run out|out|gone)\b/i.test(text)) return false;
  return CLAIMS.every(({ pattern, holds }) => !pattern.test(text) || holds(ball));
}

/** Everything commentary may mention, as text for the grounding check. */
export function deliveryFacts(ball: Ball): string {
  const { batsman, nonStriker, bowler, fielder, dismissedPlayer, runs, batRuns, extras, over } = ball;
  const teams = `${getTeam(ball.battingTeam).name} ${getTeam(ball.bowlingTeam).name}`;
  return [batsman, nonStriker, bowler, fielder, dismissedPlayer, runs, batRuns, extras, over, ball.ball, teams, templateCommentary(ball)].join(' ');
}
