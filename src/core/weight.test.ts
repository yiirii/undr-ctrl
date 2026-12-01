import { describe, expect, test } from 'vitest';
import { trendSeries, weightStats, type WeighIn, type WeightGoal } from './weight';
import { addDays } from './dates';

const series = (start: string, kgs: (number | null)[]): WeighIn[] => kgs.flatMap((kg, i) => (kg == null ? [] : [{ id: addDays(start, i), day: addDays(start, i), kg }]));

describe('trend', () => {
  test('starts at the first weigh-in and moves a fraction of the way toward each new one', () => {
    const t = trendSeries(series('2026-11-01', [80, 81, 79]));
    expect(t[0].trend).toBe(80);
    expect(t[1].trend).toBeCloseTo(80.1, 5);
    expect(t[2].trend).toBeCloseTo(80.1 + 0.1 * (79 - 80.1), 5);
  });
  test('a gap of several days pulls further than one day', () => {
    const daily = trendSeries(series('2026-11-01', [80, 78]))[1].trend;
    const gap = trendSeries(series('2026-11-01', [80, null, null, 78]))[1].trend;
    expect(gap).toBeLessThan(daily);
  });
  test('unsorted input is sorted by day', () => {
    const t = trendSeries([{ id: 'b', day: '2026-11-02', kg: 79 }, { id: 'a', day: '2026-11-01', kg: 80 }]);
    expect(t.map((p) => p.day)).toEqual(['2026-11-01', '2026-11-02']);
  });
});

describe('weight stats', () => {
  // steady loss of 0.1 kg a day for 30 days, from 80 kg
  const steady = series('2026-11-01', Array.from({ length: 30 }, (_, i) => 80 - i * 0.1));
  const goal: WeightGoal = { startKg: 80, startDay: '2026-11-01', goalKg: 72, goalDay: '2027-03-01' };
  test('weekly rate is about -0.7 kg/week for a steady 0.1 kg/day loss', () => {
    const s = weightStats(steady, goal, '2026-11-30');
    expect(s.weeklyRate!).toBeCloseTo(-0.7, 1);
  });
  test('lost, progress toward goal, and an arrival date in the future', () => {
    const s = weightStats(steady, goal, '2026-11-30');
    expect(s.lost).toBeCloseTo(80 - s.trend!, 5);
    expect(s.progress).toBeCloseTo(s.lost / 8, 5);
    expect(s.eta! > '2026-11-30').toBe(true);
  });
  test('pace: compares the trend with a straight line from start to goal date', () => {
    const s = weightStats(steady, goal, '2026-11-30');
    // the plan needs 8 kg over 120 days = 0.067/day; we lose 0.1/day, but the trend lags, so check the sign logic
    const expected = 80 - (8 * 29) / 120;
    expect(s.planKg!).toBeCloseTo(expected, 5);
    expect(s.paceDiff!).toBeCloseTo(s.trend! - expected, 5);
  });
  test('streak counts consecutive days ending today, or yesterday if today is not logged yet', () => {
    expect(weightStats(steady, goal, '2026-11-30').streak).toBe(30);
    expect(weightStats(steady, goal, '2026-12-01').streak).toBe(30);
    expect(weightStats(steady, goal, '2026-12-02').streak).toBe(0);
    const gappy = series('2026-11-01', [80, 80, null, 80, 80]);
    expect(weightStats(gappy, null, '2026-11-05').streak).toBe(2);
  });
  test('whole kilos lost (by trend) are milestones; gaining never takes them away from the record', () => {
    const s = weightStats(steady, goal, '2026-11-30');
    expect(s.milestones).toBe(Math.floor(80 - s.trend!));
  });
  test('no goal: start is the first weigh-in, no pace or arrival date', () => {
    const s = weightStats(steady, null, '2026-11-30');
    expect(s.start).toBe(80);
    expect(s.planKg).toBeNull();
    expect(s.eta).toBeNull();
  });
  test('gaining: no arrival date; nothing breaks with one or zero weigh-ins', () => {
    const up = series('2026-11-01', Array.from({ length: 20 }, (_, i) => 80 + i * 0.1));
    expect(weightStats(up, goal, '2026-11-20').eta).toBeNull();
    expect(weightStats(series('2026-11-01', [80]), goal, '2026-11-01').weeklyRate).toBeNull();
    const none = weightStats([], goal, '2026-11-01');
    expect(none.trend).toBeNull();
    expect(none.streak).toBe(0);
  });
  test('week change: trend now vs a week ago', () => {
    const s = weightStats(steady, goal, '2026-11-30');
    expect(s.weekChange!).toBeLessThan(0);
  });
});
