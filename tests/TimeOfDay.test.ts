import { describe, expect, it } from 'vitest';
import { parseTimeOfDay, stepTimeOfDay, toInputValue } from '../src/domain/time/TimeOfDay';

const step = (value: string, direction: 1 | -1) => toInputValue(stepTimeOfDay(parseTimeOfDay(value), direction));

describe('pas de 30 minutes', () => {
  it.each([
    ['08:00', 1, '08:30'],
    ['08:00', -1, '07:30'],
    ['08:10', 1, '08:30'],
    ['08:10', -1, '08:00'],
    ['00:00', -1, '00:00'],
    ['23:30', 1, '23:59'],
  ] as const)('%s %i → %s', (value, direction, expected) => {
    expect(step(value, direction)).toBe(expected);
  });
});
