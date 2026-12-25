import { TEAMS } from '@krikbuzz/shared';

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const KNOWN_NAMES = TEAMS.flatMap((team) => [
  team.name.split(' ')[1]!,
  team.city,
  ...team.squad.flatMap((player) => player.name.split(' ')),
]);

const numbersIn = (text: string): Set<string> => {
  const found = new Set((text.match(/\d+(?:\.\d+)?/g) ?? []).map((value) => String(Number(value))));
  NUMBER_WORDS.forEach((word, value) => {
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
  return KNOWN_NAMES.every((name) => {
    const mention = new RegExp(`\\b${name}\\b`);
    return !mention.test(text) || mention.test(facts);
  });
}
