import { TEAMS } from '../constants/teams';
import type { Fixture, Team } from '../types/index';

const PAIRS: [Team, Team][] = TEAMS.flatMap((home, i) =>
  TEAMS.slice(i + 1).map((away): [Team, Team] => [home, away]),
);
/** Coprime with the 28 pairings, so every pairing is visited once before any repeats. */
const PAIR_STRIDE = 11;

function hash(n: number): number {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Fixture N is a pure function of N, so the server and every client agree on teams, venue
 * and toss without exchanging any metadata beyond the ball itself.
 */
export function getFixture(number: number): Fixture {
  const pair = PAIRS[((number - 1) * PAIR_STRIDE) % PAIRS.length]!;
  const bits = hash(number);
  const [home, away] = bits & 1 ? pair : [pair[1], pair[0]];
  const first = bits & 2 ? home : away;
  const second = first === home ? away : home;
  const tossWinner = bits & 4 ? first : second;
  return {
    number,
    first,
    second,
    venue: home.venue,
    tossWinner,
    tossDecision: tossWinner === first ? 'bat' : 'bowl',
  };
}

export const fixtureOfInnings = (innings: number): number => Math.ceil(innings / 2);
export const isFirstInnings = (innings: number): boolean => innings % 2 === 1;
