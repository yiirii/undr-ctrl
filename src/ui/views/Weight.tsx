// Weight: a calm trend chart, pace toward your goal, streaks and milestones.
// The headline is always the smoothed trend, so a salty dinner never ruins the day.
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useStore, act, actUndoable } from '../../store/store';
import { logWeight, deleteWeight, setWeightGoal } from '../../store/logic';
import { weightStats, type TrendPoint, type WeightGoal } from '../../core/weight';
import { addDays, dayKey, diffDays } from '../../core/dates';
import { Icon } from '../shapes/icons';
import { Bar, Count, SPRING } from '../shapes/Progress';
import { Sheet } from './money/Business';
import { haptic } from '../motion/juice';
import { sfx } from '../sound/synth';

const kg1 = (n: number) => n.toFixed(1);
const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(1)}`;
const dayLabel = (k: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) => new Date(`${k}T12:00`).toLocaleDateString('en-GB', opts);
type Range = '1M' | '3M' | 'All';

export function Weight() {
  const w = useStore((x) => x.s.weight);
  const today = dayKey(new Date());
  const st = useMemo(() => weightStats(w.entries, w.goal, today), [w.entries, w.goal, today]);
  const g = w.goal;
  const loggedToday = w.entries.some((e) => e.day === today);
  const open = (o: WeightSheetState) => useStore.getState().setUI({ weightSheet: o });

  if (!w.entries.length) {
    return (
      <div className="page weight-page">
        <div className="ph"><div><h1>Weight</h1><div className="sub">Trend, not daily noise.</div></div></div>
        <div className="mcard w-empty">
          <Icon name="scale" size={28} />
          <h3>Start with today's weight</h3>
          <p className="muted">Weigh in each morning. Undr Ctrl smooths out the daily ups and downs and shows the trend underneath, plus your pace toward a goal.</p>
          <div className="row" style={{ gap: 8, justifyContent: 'center' }}>
            <button className="btn primary lg" onClick={() => open({ kind: 'log' })}><Icon name="plus" size={16} />Log weight</button>
            {!g && <button className="btn lg ghost" onClick={() => open({ kind: 'goal' })}>Set a goal</button>}
          </div>
        </div>
      </div>
    );
  }
  const lostTxt = st.lost >= 0.05 ? `${kg1(st.lost)} kg down` : st.lost <= -0.05 ? `${kg1(-st.lost)} kg up` : 'Right where you started';
  return (
    <div className="page weight-page">
      <div className="ph">
        <div><h1>Weight</h1><div className="sub">Trend, not daily noise.</div></div>
        <div className="ph-actions">
          <button className="btn ghost" onClick={() => open({ kind: 'goal' })}><Icon name="target" size={16} />{g ? 'Goal' : 'Set goal'}</button>
          <button className="btn primary" onClick={() => open({ kind: 'log' })}><Icon name="plus" size={16} />{loggedToday ? 'Update today' : 'Log weight'}</button>
        </div>
      </div>

      <div className="mcard w-hero">
        <div className="w-head">
          <div>
            <div className="hero-label">Trend</div>
            <div className="w-big"><Count value={st.trend!} format={kg1} /><span>kg</span></div>
          </div>
          <div className="w-head-r">
            <span className={`w-chip ${st.lost >= 0.05 ? 'good' : ''}`}>{lostTxt}</span>
            <span className="muted w-since">since {dayLabel(g?.startDay ?? st.points[0].day)}</span>
          </div>
        </div>
        <TrendChart points={st.points} goal={g} today={today} />
      </div>

      <div className="w-tiles">
        <Tile label="This week" value={st.weekChange == null ? '—' : `${signed(st.weekChange)} kg`} good={(st.weekChange ?? 0) < -0.04} />
        <Tile label="Pace" value={st.weeklyRate == null ? '—' : `${signed(st.weeklyRate)} kg/wk`} good={(st.weeklyRate ?? 0) < -0.04} />
        <Tile label="Weigh-in streak" value={`${st.streak} ${st.streak === 1 ? 'day' : 'days'}`} />
      </div>

      {g ? <GoalCard g={g} st={st} today={today} /> : (
        <div className="mcard w-goal-empty">
          <div><b>Set a goal</b><div className="muted">See your pace and when you'll get there.</div></div>
          <button className="btn" onClick={() => open({ kind: 'goal' })}>Set goal</button>
        </div>
      )}

      <Milestones reached={st.milestones} total={g ? Math.max(1, Math.round(g.startKg - g.goalKg)) : null} start={st.start!} trend={st.trend!} />

      <History entries={w.entries} onEdit={(day) => open({ kind: 'log', day })} />
    </div>
  );
}

function Tile({ label, value, good }: { label: string; value: string; good?: boolean }) {
  return <div className="mcard w-tile"><span className="w-tile-l">{label}</span><b className={good ? 'good' : ''}>{value}</b></div>;
}

function GoalCard({ g, st, today }: { g: WeightGoal; st: ReturnType<typeof weightStats>; today: string }) {
  const total = g.startKg - g.goalKg;
  const done = Math.max(0, Math.min(total, st.lost));
  let line: string;
  if (st.trend! <= g.goalKg) line = 'Goal reached. Brilliant work.';
  else if (st.eta && st.weeklyRate != null && st.weeklyRate < 0) {
    const weeks = Math.round(diffDays(st.eta, g.goalDay) / 7);
    line = `At this pace you'll reach ${kg1(g.goalKg)} kg around ${dayLabel(st.eta, { day: 'numeric', month: 'short', year: st.eta.slice(0, 4) !== today.slice(0, 4) ? 'numeric' : undefined })}`
      + (weeks >= 1 ? ` — ${weeks} week${weeks === 1 ? '' : 's'} ahead of your target.` : weeks <= -1 ? ` — a little after your target, but heading the right way.` : ' — right on target.');
  } else if (st.weeklyRate == null) line = 'Log a few more days to see your pace.';
  else line = "Holding steady for now. One week doesn't define the trend.";
  const diff = st.paceDiff ?? 0;
  return (
    <div className="mcard w-goal">
      <div className="mcard-h"><h3>Goal</h3><span className="muted">{kg1(g.goalKg)} kg by {dayLabel(g.goalDay, { day: 'numeric', month: 'short', year: 'numeric' })}</span></div>
      <Bar value={done} max={total} color="var(--in)" height={10} />
      <div className="w-goal-meta"><span><b>{kg1(done)}</b> of {kg1(total)} kg</span><span>{Math.round(st.progress * 100)}%</span></div>
      <p className="w-goal-line">{line}</p>
      {st.planKg != null && st.trend! > g.goalKg && Math.abs(diff) >= 0.2 && (
        <p className="muted w-goal-plan">{diff < 0 ? `${kg1(-diff)} kg ahead of your plan line.` : `${kg1(diff)} kg above your plan line — small, steady days close this.`}</p>
      )}
    </div>
  );
}

function Milestones({ reached, total, start, trend }: { reached: number; total: number | null; start: number; trend: number }) {
  const count = Math.max(total ?? 0, reached + 3);
  const next = reached + 1;
  const toGo = trend - (start - next);
  return (
    <div className="mcard w-ms">
      <div className="mcard-h"><h3>Milestones</h3><span className="muted">{reached ? `${reached} kg down` : 'Every kilo counts'}</span></div>
      <div className="w-ms-row">
        {Array.from({ length: count }, (_, i) => (
          <span key={i} className={`w-ms-dot ${i < reached ? 'on' : i === reached ? 'next' : ''}`} style={{ ['--i' as string]: i }} title={`${i + 1} kg down`} />
        ))}
      </div>
      {(total == null || reached < total) && <div className="muted w-ms-next">Next: {next} kg down · {kg1(Math.max(0, toGo))} kg to go</div>}
    </div>
  );
}

function History({ entries, onEdit }: { entries: { day: string; kg: number }[]; onEdit: (day: string) => void }) {
  const [n, setN] = useState(10);
  const rows = useMemo(() => [...entries].sort((a, b) => b.day.localeCompare(a.day)), [entries]);
  return (
    <div className="mcard w-hist">
      <div className="mcard-h"><h3>Weigh-ins</h3><span className="muted">{entries.length}</span></div>
      <div className="w-hist-list">
        {rows.slice(0, n).map((e, i) => {
          const prev = rows[i + 1];
          const d = prev ? e.kg - prev.kg : null;
          return (
            <div key={e.day} className="w-hist-row" onClick={() => onEdit(e.day)}>
              <span className="grow">{dayLabel(e.day, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
              {d != null && Math.abs(d) >= 0.05 && <span className="w-hist-d">{signed(d)}</span>}
              <b>{kg1(e.kg)}</b>
              <button className="icon-btn" aria-label="Delete" onClick={(ev) => { ev.stopPropagation(); actUndoable(`Deleted ${kg1(e.kg)} kg`, deleteWeight, e.day, new Date()); }}><Icon name="trash" size={14} /></button>
            </div>
          );
        })}
      </div>
      {rows.length > n && <button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={() => setN(n + 20)}>Show more</button>}
    </div>
  );
}

/** Faint daily dots, the smooth trend line, a dashed plan line to the goal. Touch or hover to read a day. */
function TrendChart({ points, goal, today }: { points: TrendPoint[]; goal?: WeightGoal; today: string }) {
  const [range, setRange] = useState<Range>(() => (points.length > 60 ? '3M' : 'All'));
  const box = useRef<HTMLDivElement>(null);
  const [wpx, setW] = useState(600);
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth || 600)); ro.observe(el); setW(el.clientWidth || 600);
    return () => ro.disconnect();
  }, []);
  const [hover, setHover] = useState<TrendPoint | null>(null);
  const H = 200, padL = 6, padR = 40, padT = 14, padB = 22;
  const from = range === 'All' ? points[0].day : addDays(today, range === '1M' ? -30 : -91);
  const shown = points.filter((p) => p.day >= from);
  const pts = shown.length ? shown : points.slice(-1);
  const x0 = pts[0].day < from ? pts[0].day : from < points[0].day ? points[0].day : from, x1 = today > pts[pts.length - 1].day ? today : pts[pts.length - 1].day;
  const span = Math.max(1, diffDays(x0, x1));
  const planAt = (d: string) => goal ? goal.startKg + (goal.goalKg - goal.startKg) * Math.min(1, Math.max(0, diffDays(goal.startDay, d) / Math.max(1, diffDays(goal.startDay, goal.goalDay)))) : null;
  const vals = pts.flatMap((p) => [p.kg, p.trend]);
  if (goal) { const a = planAt(x0), b = planAt(x1); if (a != null) vals.push(a); if (b != null) vals.push(b);  if (goal.goalKg >= Math.min(...vals) - 0.6) vals.push(goal.goalKg); }
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi - lo < 2) { const m = (hi + lo) / 2; lo = m - 1; hi = m + 1; }
  lo -= 0.3; hi += 0.3;
  const X = (d: string) => padL + (diffDays(x0, d) / span) * (wpx - padL - padR);
  const Y = (v: number) => padT + (1 - (v - lo) / (hi - lo)) * (H - padT - padB);
  const trendPath = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.day).toFixed(1)},${Y(p.trend).toFixed(1)}`).join('');
  const last = pts[pts.length - 1];
  const ticks = [hi - 0.3, (hi + lo) / 2, lo + 0.3];
  const pick = (clientX: number) => {
    const r = box.current!.getBoundingClientRect();
    const x = clientX - r.left;
    let best = pts[0], bd = Infinity;
    for (const p of pts) { const d = Math.abs(X(p.day) - x); if (d < bd) { bd = d; best = p; } }
    if (best !== hover) { setHover(best); haptic('light'); }
  };
  useEffect(() => setHover(null), [range]);
  const goalInView = goal && goal.goalKg >= lo && goal.goalKg <= hi;
  return (
    <div className="w-chart">
      <div className="w-chart-top">
        <div className="w-read">{hover ? <><b>{kg1(hover.kg)} kg</b><span> · trend {kg1(hover.trend)} · {dayLabel(hover.day, { weekday: 'short', day: 'numeric', month: 'short' })}</span></> : <span className="muted">Dots are weigh-ins · the line is your trend</span>}</div>
        <div className="seg-ctl w-range">{(['1M', '3M', 'All'] as Range[]).map((r) => <button key={r} className={range === r ? 'on' : ''} onClick={() => setRange(r)}>{r}</button>)}</div>
      </div>
      <div ref={box} className="w-svg" onPointerMove={(e) => pick(e.clientX)} onPointerDown={(e) => pick(e.clientX)} onPointerLeave={() => setHover(null)}>
        <svg width={wpx} height={H} viewBox={`0 0 ${wpx} ${H}`} aria-label="Weight trend chart">
          {ticks.map((t) => <g key={t}><line x1={padL} x2={wpx - padR} y1={Y(t)} y2={Y(t)} className="w-grid" /><text x={wpx - padR + 8} y={Y(t) + 4} className="w-ax">{kg1(t)}</text></g>)}
          {goalInView && <g><line x1={padL} x2={wpx - padR} y1={Y(goal!.goalKg)} y2={Y(goal!.goalKg)} className="w-goal-l" /><text x={wpx - padR + 8} y={Y(goal!.goalKg) + 4} className="w-ax w-ax-goal">{kg1(goal!.goalKg)}</text></g>}
          {goal && <line x1={X(x0)} y1={Y(planAt(x0)!)} x2={X(x1)} y2={Y(planAt(x1)!)} className="w-plan" />}
          {pts.map((p) => <circle key={p.day} cx={X(p.day)} cy={Y(p.kg)} r={pts.length > 70 ? 1.6 : 2.4} className="w-dot" />)}
          <motion.path key={range} d={trendPath} className="w-trend" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
          <motion.circle key={`e${range}`} cx={X(last.day)} cy={Y(last.trend)} r={5} className="w-end" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...SPRING, delay: 0.7 }} />
          {hover && <g><line x1={X(hover.day)} x2={X(hover.day)} y1={padT - 6} y2={H - padB} className="w-hover-l" /><circle cx={X(hover.day)} cy={Y(hover.trend)} r={4.5} className="w-hover-c" /></g>}
          {goal && !goalInView && goal.goalKg < lo && <text x={wpx - padR + 8} y={H - padB + 4} className="w-ax w-ax-goal">↓ {kg1(goal.goalKg)}</text>}
          <text x={padL} y={H - 5} className="w-ax">{dayLabel(x0)}</text>
          <text x={wpx - padR} y={H - 5} className="w-ax" textAnchor="end">{x1 === today ? 'Today' : dayLabel(x1)}</text>
        </svg>
      </div>
    </div>
  );
}

// ---------------- sheets ----------------
export type WeightSheetState = false | { kind: 'log'; day?: string } | { kind: 'goal' };

export function WeightSheets() {
  const sheet = useStore((x) => x.ui.weightSheet ?? false);
  const close = () => useStore.getState().setUI({ weightSheet: false });
  return <AnimatePresence>{sheet && (sheet.kind === 'log' ? <LogWeightSheet key="log" day={sheet.day} onClose={close} /> : <GoalSheet key="goal" onClose={close} />)}</AnimatePresence>;
}

function LogWeightSheet({ day: initialDay, onClose }: { day?: string; onClose: () => void }) {
  const entries = useStore((x) => x.s.weight.entries);
  const today = dayKey(new Date()), yesterday = addDays(today, -1);
  const [day, setDay] = useState(initialDay ?? today);
  const existing = entries.find((e) => e.day === day);
  const latest = [...entries].sort((a, b) => b.day.localeCompare(a.day))[0];
  const [val, setVal] = useState(String((existing ?? latest)?.kg?.toFixed(1) ?? ''));
  useEffect(() => { const ex = entries.find((e) => e.day === day); if (ex) setVal(ex.kg.toFixed(1)); }, [day]); // eslint-disable-line react-hooks/exhaustive-deps
  const kg = parseFloat(val.replace(',', '.'));
  const ok = Number.isFinite(kg) && kg >= 20 && kg <= 400;
  const nudge = (d: number) => { const n = (Number.isFinite(kg) ? kg : latest?.kg ?? 60) + d; setVal((Math.round(n * 10) / 10).toFixed(1)); haptic('light'); };
  const save = () => {
    if (!ok) return;
    actUndoable(`Logged ${kg.toFixed(1)} kg`, logWeight, { day, kg }, new Date());
    haptic('success'); sfx.tink(); onClose();
  };
  return (
    <Sheet title={existing ? 'Edit weigh-in' : 'Log weight'} onClose={onClose}>
      <div className="w-input">
        <button className="w-step" aria-label="Less" onClick={() => nudge(-0.1)}>−</button>
        <div className="w-input-n"><input autoFocus inputMode="decimal" aria-label="Weight in kg" value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} /><span>kg</span></div>
        <button className="w-step" aria-label="More" onClick={() => nudge(0.1)}>+</button>
      </div>
      {latest && !existing && <div className="muted" style={{ textAlign: 'center', fontSize: '.8rem' }}>Last: {latest.kg.toFixed(1)} kg on {dayLabel(latest.day)}</div>}
      <div className="row" style={{ gap: 6, justifyContent: 'center' }}>
        {[today, yesterday].map((d) => <button key={d} className={`btn sm ${day === d ? 'primary' : ''}`} onClick={() => setDay(d)}>{d === today ? 'Today' : 'Yesterday'}</button>)}
        <input type="date" className="input w-date" value={day} max={today} onChange={(e) => e.target.value && setDay(e.target.value)} aria-label="Day" />
      </div>
      <div className="row"><button className="btn primary lg" disabled={!ok} onClick={save}><Icon name="check" size={16} />Save</button></div>
    </Sheet>
  );
}

function GoalSheet({ onClose }: { onClose: () => void }) {
  const w = useStore((x) => x.s.weight);
  const today = dayKey(new Date());
  const sorted = [...w.entries].sort((a, b) => a.day.localeCompare(b.day));
  const g = w.goal;
  const firstKg = g?.startKg ?? sorted[0]?.kg;
  const [startKg, setStartKg] = useState(firstKg != null ? firstKg.toFixed(1) : '');
  const [startDay, setStartDay] = useState(g?.startDay ?? sorted[0]?.day ?? today);
  const [goalKg, setGoalKg] = useState(g ? g.goalKg.toFixed(1) : '');
  const [goalDay, setGoalDay] = useState(g?.goalDay ?? addDays(today, 84));
  const s0 = parseFloat(startKg), g0 = parseFloat(goalKg);
  const weeks = Math.max(1 / 7, diffDays(startDay, goalDay) / 7);
  const perWeek = Number.isFinite(s0) && Number.isFinite(g0) ? (s0 - g0) / weeks : null;
  const ok = Number.isFinite(s0) && Number.isFinite(g0) && g0 < s0 && g0 >= 20 && goalDay > startDay;
  const save = () => { if (!ok) return; act(setWeightGoal, { startKg: Math.round(s0 * 10) / 10, startDay, goalKg: Math.round(g0 * 10) / 10, goalDay }); haptic('success'); onClose(); };
  return (
    <Sheet title="Weight goal" onClose={onClose}>
      <div className="w-goal-form">
        <label className="field"><span>Starting weight</span><div className="row" style={{ gap: 8 }}><input className="input grow" inputMode="decimal" value={startKg} onChange={(e) => setStartKg(e.target.value)} /><span className="muted">kg</span></div></label>
        <label className="field"><span>From</span><input className="input" type="date" value={startDay} max={today} onChange={(e) => e.target.value && setStartDay(e.target.value)} /></label>
        <label className="field"><span>Goal weight</span><div className="row" style={{ gap: 8 }}><input className="input grow" inputMode="decimal" autoFocus={!g} value={goalKg} onChange={(e) => setGoalKg(e.target.value)} /><span className="muted">kg</span></div></label>
        <label className="field"><span>By</span><input className="input" type="date" value={goalDay} min={addDays(startDay, 7)} onChange={(e) => e.target.value && setGoalDay(e.target.value)} /></label>
      </div>
      {perWeek != null && perWeek > 0 && (
        <p className="muted w-goal-hint">That's about <b>{perWeek.toFixed(2)} kg a week</b>.{perWeek > 1 ? ' That\'s a fast pace; around 0.5–1 kg a week is usually easier to keep up.' : ''}</p>
      )}
      <div className="row" style={{ gap: 8 }}>
        {g && <button className="btn ghost danger" onClick={() => { act(setWeightGoal, null); onClose(); }}>Remove goal</button>}
        <div className="grow" />
        <button className="btn primary lg" disabled={!ok} onClick={save}>Save goal</button>
      </div>
    </Sheet>
  );
}
