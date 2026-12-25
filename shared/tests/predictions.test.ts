import { describe, expect, it } from 'vitest';
import { bucketForRuns, compareOvers, createInnings, createMatchState, nextOpenOver, scorePrediction, simulateSchema, signupSchema } from '../index';

describe('prediction scoring', () => {
  it.each([[0, '0-5'], [5, '0-5'], [6, '6-10'], [10, '6-10'], [11, '11+'], [36, '11+']] as const)('puts %i runs in %s', (runs, bucket) => {
    expect(bucketForRuns(runs)).toBe(bucket);
  });

  it.each([
    ['0-5', '0-5', 10], ['6-10', '6-10', 10], ['11+', '11+', 10],
    ['0-5', '6-10', 3], ['6-10', '0-5', 3], ['6-10', '11+', 3], ['11+', '6-10', 3],
    ['0-5', '11+', 0], ['11+', '0-5', 0],
  ] as const)('scores a %s prediction against %s as %i', (predicted, actual, points) => {
    expect(scorePrediction(predicted, actual)).toBe(points);
  });
});

describe('open over', () => {
  const inInnings = (changes: object, over: object) => {
    const innings = { ...createInnings(1, 1, null), ...changes };
    return { ...createMatchState('demo'), innings: [{ ...innings, currentOver: { ...innings.currentOver, ...over } }] };
  };

  it('is the current over until its first delivery, then the next one', () => {
    expect(nextOpenOver(createMatchState('demo'))).toEqual({ innings: 1, over: 0 });
    expect(nextOpenOver(inInnings({}, { over: 4, deliveries: 0 }))).toEqual({ innings: 1, over: 4 });
    expect(nextOpenOver(inInnings({}, { over: 4, deliveries: 1 }))).toEqual({ innings: 1, over: 5 });
  });

  it('rolls into the next innings', () => {
    expect(nextOpenOver(inInnings({}, { over: 19, deliveries: 2 }))).toEqual({ innings: 2, over: 0 });
    expect(nextOpenOver(inInnings({ isComplete: true }, {}))).toEqual({ innings: 2, over: 0 });
  });

  it('orders overs by innings first', () => {
    expect(compareOvers({ innings: 1, over: 19 }, { innings: 2, over: 0 })).toBeLessThan(0);
  });
});

describe('schemas', () => {
  it('drops a client-supplied role on signup', () => {
    const parsed = signupSchema.parse({ email: ' Fan@Example.com ', password: 'password123', name: 'Fan', role: 'admin' });
    expect(parsed).toEqual({ email: 'fan@example.com', password: 'password123', name: 'Fan' });
  });

  it('defaults the simulate body', () => {
    expect(simulateSchema.parse(undefined)).toEqual({ count: 1, outcome: 'random' });
  });
});
