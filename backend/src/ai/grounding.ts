import { TEAMS } from '@krikbuzz/shared';
import type { MatchDescription } from './matchContext';

const NUMBER_WORDS: [string, number][] = [
  ...['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen',
    'sixteen', 'seventeen', 'eighteen', 'nineteen'].map((word, value): [string, number] => [word, value]),
  ...['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety', 'hundred'].map((word, index): [string, number] => [word, (index + 2) * 10]),
];
const KNOWN_NAMES = TEAMS.flatMap((team) => [
  team.name.split(' ')[1]!,
  team.city,
  ...team.squad.flatMap((player) => player.name.split(' ')),
]);

const numbersIn = (text: string): Set<string> => {
  const found = new Set((text.match(/\d+(?:\.\d+)?/g) ?? []).map((value) => String(Number(value))));
  NUMBER_WORDS.forEach(([word, value]) => {
    // "one" is usually a pronoun ("the one to watch"), so it proves nothing.
    if (value !== 1 && new RegExp(`\\b${word}\\b`, 'i').test(text)) found.add(String(value));
  });
  return found;
};

/**
 * True when every number and every known player/team name in `text` also occurs in `facts`.
 * This is what lets an LLM phrase an answer without being trusted to be right.
 */
export function isGrounded(text: string, facts: string): boolean {
  const allowed = numbersIn(facts);
  for (const value of numbersIn(text)) if (!allowed.has(value)) return false;
  return hasOnlyNamesFrom(text, facts);
}

function hasOnlyNamesFrom(text: string, facts: string): boolean {
  return KNOWN_NAMES.every((name) => {
    const mention = new RegExp(`\\b${name}\\b`);
    return !mention.test(text) || mention.test(facts);
  });
}

const namesIn = (text: string, players: string[]): string[] => {
  const full = players.filter((name) => text.includes(name));
  const rest = full.reduce((left, name) => left.replaceAll(name, ''), text);
  const partial = players.filter((name) => name.split(' ').some((part) => new RegExp(`\\b${part}\\b`).test(rest)));
  return [...new Set([...full, ...partial])];
};

/**
 * Whether a free-form answer about the match may be shown. Every figure must be on the scorecard,
 * and in a sentence about a player it must be the match's figure or that player's own, so runs
 * cannot be credited to the wrong person. `computed` is our own answer to the question, if there
 * is one: its figures are allowed, and the players it names must be in the reply.
 */
export function isFaithful(text: string, match: MatchDescription, computed: string | null): boolean {
  // Digits of other scripts would slip past the checks below.
  if (/(?![0-9])\p{Nd}/u.test(text)) return false;
  if (!hasOnlyNamesFrom(text, JSON.stringify(match))) return false;

  const players = match.teams.flatMap(({ squad }) => squad.map((player) => player.split(' (')[0]!));
  if (computed && !namesIn(computed, players).every((name) => namesIn(text, players).includes(name))) return false;

  const headline = match.innings.map(({ batting: _batting, bowling: _bowling, fallOfWickets: _falls, runsPerOver: _overs, ...rest }) => rest);
  const { teams: _teams, recentBalls, innings, ...general } = match;
  const always = numbersIn(JSON.stringify([general, headline, computed]));
  const personal = innings.flatMap(({ batting, bowling }) => [...batting, ...bowling].map((line) => ({ name: line.name, numbers: numbersIn(JSON.stringify(line)) })));
  const events = [...recentBalls, ...innings.flatMap(({ fallOfWickets, runsPerOver }) => [...fallOfWickets, ...runsPerOver].map((event) => JSON.stringify(event)))].map(
    (event) => ({ event, numbers: numbersIn(event) }),
  );

  // "He" in one sentence is whoever the sentence before was about.
  let subjects: string[] = [];
  return text.split(/(?<=[.!?\u0964])\s+|\n+/).every((sentence) => {
    const named = namesIn(sentence, players);
    if (named.length > 0) subjects = named;
    const isAllowed = (value: string): boolean =>
      always.has(value) ||
      personal.some(({ name, numbers }) => subjects.includes(name) && numbers.has(value)) ||
      events.some(({ event, numbers }) => (named.length === 0 || named.some((name) => event.includes(name))) && numbers.has(value));
    return [...numbersIn(sentence)].every(isAllowed);
  });
}
