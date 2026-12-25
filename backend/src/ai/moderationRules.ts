export type ModerationCategory = 'abuse' | 'hate' | 'threat' | 'sexual' | 'spam';
export type RuleVerdict = { level: 'block' | 'suspicious'; category: ModerationCategory } | { level: 'clean' };

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's', '!': 'i' };

/** Undoes common evasions: accents, look-alike digits, s.p.a.c.i.n.g and looong letters. */
export function normalise(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/(?<=[a-z@$!*])[013457@$!](?=[a-z@$!*])|(?<=\b)[@$](?=[a-z])/g, (char) => LEET[char] ?? char)
    .replace(/\b(?:[a-z][\s.*_-]+){2,}[a-z]\b/g, (run) => run.replace(/[^a-z]/g, ''))
    .replace(/([a-z])\1{2,}/g, '$1');
}

const BLOCKED: [ModerationCategory, RegExp][] = [
  ['threat', /\b(?:i|we)(?:'?ll| will| am going to|'m going to| gonna) (?:kill|murder|stab|shoot|rape|hurt|find and (?:kill|hurt)) (?:you|u|him|her|them|your)\b/],
  ['threat', /\b(?:kill|hang|shoot) (?:yourself|urself|yourselves)\b|\bkys\b|\bgo (?:and )?die\b|\b(?:you|they|he|she) (?:should|deserves? to) die\b|\bjaan se maar\b/],
  ['abuse', /\bf+u+c*k+(?:er|ers|ing|ed|s|u)?\b|\bmother ?f\w*(?:ck|k)\w*\b|\b(?:bitch(?:es)?|assholes?|bastards?|cunts?|dickheads?|bullshit)\b/],
  ['abuse', /\b(?:madar ?cho+d|be?he?n ?cho+d|bhosdi?ke?|chuti?yas?|chutiye|ga+ndu|harami|kamine|randi)\b/],
  ['sexual', /\b(?:sluts?|whores?|porn|nudes|blow ?job)\b/],
  ['hate', /\bgo back to (?:your|ur) (?:own )?country\b|\b(?:all|those|these) (?:muslims|hindus|christians|sikhs|jews|dalits|blacks|gays|foreigners|immigrants) (?:are|should|must)\b/],
  ['hate', /\b(?:nigg(?:a|er)s?|fagg?ots?|pakis?|katu[ae]|chamars?)\b/],
];

const SUSPICIOUS: [ModerationCategory, RegExp][] = [
  ['abuse', /\b(?:you|u|ur|your|you're|youre)\b.{0,20}\b(?:idiot|moron|loser|trash|stupid|pathetic|dumb|disgusting|worthless)\b/],
  ['abuse', /\bshut (?:the \w+ )?up\b/],
  ['spam', /https?:\/\/|\bwww\.|\b(?:betting|casino|whats ?app me|earn money)\b/],
];

/** Fast local screen. Runs before, and independently of, the AI classifier. */
export function screen(text: string): RuleVerdict {
  const candidate = normalise(text);
  const find = (rules: [ModerationCategory, RegExp][]) => rules.find(([, pattern]) => pattern.test(candidate))?.[0];
  const blocked = find(BLOCKED);
  if (blocked) return { level: 'block', category: blocked };
  const suspicious = find(SUSPICIOUS);
  return suspicious ? { level: 'suspicious', category: suspicious } : { level: 'clean' };
}
