// Weight tracking: a smoothed trend (so water-weight swings don't dominate), pace toward a goal, streaks, milestones.
import { addDays, diffDays } from './dates';

export interface WeighIn { id: string; day: string; kg: number }
export interface WeightGoal { startKg: number; startDay: string; goalKg: number; goalDay: string }
export interface TrendPoint { day: string; kg: number; trend: number }

/** Per-day smoothing: each day moves the trend 10% of the way to that day's weight. */
export const ALPHA = 0.1;

export function trendSeries(entries: WeighIn[]): TrendPoint[] {
  const sorted = [...entries].sort((a, b) => a.day.localeCompare(b.day));
  const out: TrendPoint[] = [];
  for (const e of sorted) {
    const prev = out[out.length - 1];
    if (!prev) { out.push({ day: e.day, kg: e.kg, trend: e.kg }); continue; }
    const gap = Math.max(1, diffDays(prev.day, e.day));
    const k = 1 - Math.pow(1 - ALPHA, gap);
    out.push({ day: e.day, kg: e.kg, trend: prev.trend + k * (e.kg - prev.trend) });
  }
  return out;
}

/** Trend value as of a day (the last point on or before it). */
export const trendOn = (pts: TrendPoint[], day: string) => { let t: number | null = null; for (const p of pts) { if (p.day > day) break; t = p.trend; } return t; };

/** Least-squares slope of the weigh-ins (kg per day) over the last `days` days: a fit through many days averages out water swings without the trend's lag. */
function slope(pts: TrendPoint[], today: string, days = 21): number | null {
  const from = addDays(today, -days);
  const w = pts.filter((p) => p.day > from && p.day <= today);
  if (w.length < 2 || diffDays(w[0].day, w[w.length - 1].day) < 5) return null;
  const xs = w.map((p) => diffDays(w[0].day, p.day)), ys = w.map((p) => p.kg);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0, den = 0;
  for (let i = 0; i < xs.length; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
  return den ? num / den : null;
}

export function weightStats(entries: WeighIn[], goal: WeightGoal | null | undefined, today: string) {
  const pts = trendSeries(entries);
  const last = pts[pts.length - 1];
  const trend = last ? last.trend : null;
  const start = goal?.startKg ?? pts[0]?.kg ?? null;
  const lost = start != null && trend != null ? start - trend : 0;
  const perDay = slope(pts, today);
  const weeklyRate = perDay == null ? null : perDay * 7;
  // pace against a straight line from start to goal
  let planKg: number | null = null, paceDiff: number | null = null, eta: string | null = null, progress = 0;
  if (goal && trend != null) {
    const span = Math.max(1, diffDays(goal.startDay, goal.goalDay));
    const into = Math.min(span, Math.max(0, diffDays(goal.startDay, today)));
    planKg = goal.startKg + ((goal.goalKg - goal.startKg) * into) / span;
    paceDiff = trend - planKg;
    const total = goal.startKg - goal.goalKg;
    progress = total > 0 ? Math.max(0, Math.min(1, (goal.startKg - trend) / total)) : 0;
    if (perDay != null && perDay < -0.005 && trend > goal.goalKg) eta = addDays(today, Math.ceil((trend - goal.goalKg) / -perDay));
    if (trend <= goal.goalKg) eta = today;
  }
  // weigh-in streak
  const days = new Set(entries.map((e) => e.day));
  let streak = 0;
  for (let d = days.has(today) ? today : addDays(today, -1); days.has(d); d = addDays(d, -1)) streak++;
  const weekAgo = trendOn(pts, addDays(today, -7));
  return {
    points: pts,
    trend, latest: last?.kg ?? null, start, lost, weeklyRate,
    weekChange: trend != null && weekAgo != null && pts[0].day <= addDays(today, -7) ? trend - weekAgo : null,
    planKg, paceDiff, eta, progress, streak,
    milestones: Math.max(0, Math.floor(lost + 1e-9)),
    lowest: pts.length ? Math.min(...pts.map((p) => p.trend)) : null,
  };
}
