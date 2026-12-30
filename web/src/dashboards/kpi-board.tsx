// The Home centrepiece: five headline readings, and the selected one drawn week
// by week against the line it has to hold. The shortfall is the only red area.
import { useEffect, useId, useRef, useState } from "react";
import { Target, toneClass, type Tone } from "./atoms";
// @ts-expect-error jsx module
import { fmt } from "./data-utils.jsx";

export type Kpi = {
  id: string;
  label: string;
  value: string;
  tone: Tone;
  /** Shown under the figure when there is no target. */
  sub?: string;
  target?: number;
  /** What the headline figure covers, e.g. "the last 7 days". Omit when it equals the last week. */
  covers?: string;
  weeks: { week: string; value: number }[];
  format: (v: number) => string;
  /** Difference between two readings, with its unit. */
  delta: (v: number) => string;
  classify?: (v: number) => Tone;
  max?: number;
};

const H = 300,
  TOP = 16,
  BOTTOM = 32,
  LEFT = 52,
  RIGHT = 84;

function niceTicks(lo: number, hi: number) {
  const raw = (hi - lo) / 5 || 1;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  const out: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step)
    out.push(Number(t.toFixed(6)));
  return out;
}

/** One sentence that reads the chart aloud, using the last complete week. */
function describe(k: Kpi, partial: boolean) {
  const i = k.weeks.length - (partial ? 2 : 1);
  const now = k.weeks[i],
    before = k.weeks[i - 1];
  const gap = k.target != null ? now.value - k.target : null;
  const step = before ? now.value - before.value : 0;
  const parts = [`${k.format(now.value)} in the week of ${fmt.date(now.week)}`];
  if (gap != null)
    parts.push(
      gap < 0
        ? `${k.delta(-gap)} under target`
        : gap > 0
          ? `${k.delta(gap)} over target`
          : "on target",
    );
  if (before)
    parts.push(
      step === 0
        ? "level with the week before"
        : `${step < 0 ? "down" : "up"} ${k.delta(Math.abs(step))} on the week before`,
    );
  return `${parts.join(", ")}.${k.covers ? ` The ${k.value} above covers ${k.covers}.` : ""}`;
}

export function KpiBoard({ kpis, refDate }: { kpis: Kpi[]; refDate: string }) {
  const [id, setId] = useState(kpis[0].id);
  const panel = useId();
  const k = kpis.find((x) => x.id === id) ?? kpis[0];
  const tabs = useRef<HTMLDivElement>(null);
  const lastWeek = k.weeks[k.weeks.length - 1].week;
  // Weeks run Monday to Sunday; data that stops earlier leaves the last week incomplete.
  const partial = (Date.parse(refDate) - Date.parse(lastWeek)) / 86_400_000 < 6;

  const onKey = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (kpis.findIndex((x) => x.id === k.id) + step + kpis.length) % kpis.length;
    setId(kpis[next].id);
    (tabs.current?.children[next] as HTMLElement | undefined)?.focus();
  };

  return (
    <div className="so-panel so-kpi">
      <div
        className="so-kpi-tabs"
        role="tablist"
        aria-label="Headline readings"
        ref={tabs}
        onKeyDown={onKey}
      >
        {kpis.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={x.id === k.id}
            aria-controls={panel}
            tabIndex={x.id === k.id ? 0 : -1}
            onClick={() => setId(x.id)}
          >
            <span>{x.label}</span>
            <span className={`so-figure ${toneClass(x.tone)}`}>{x.value}</span>
            <span className="so-meta">
              {x.target != null ? <Target>{x.format(x.target)} target</Target> : x.sub}
            </span>
          </button>
        ))}
      </div>
      <div className="so-chart-box" role="tabpanel" id={panel} aria-label={k.label}>
        <h2>{k.label} by week</h2>
        <p>
          {describe(k, partial)}
          {partial && ` The last week is incomplete: data ends ${fmt.date(refDate)}.`}
        </p>
        <Chart k={k} partial={partial} />
      </div>
    </div>
  );
}

function Chart({ k, partial }: { k: Kpi; partial: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const clip = useId();
  const [w, setW] = useState(960);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const vals = k.weeks.map((p) => p.value);
  const all = k.target != null ? [...vals, k.target] : vals;
  const min = Math.min(...all),
    max = Math.max(...all);
  const pad = (max - min || Math.abs(max) || 1) * 0.12;
  const lo = Math.max(0, min - pad),
    hi = Math.min(k.max ?? Infinity, max + pad);
  const right = w < 520 ? 60 : RIGHT;
  const x = (i: number) => LEFT + (i * (w - LEFT - right)) / Math.max(1, vals.length - 1);
  const y = (v: number) => TOP + ((hi - v) / (hi - lo || 1)) * (H - TOP - BOTTOM);
  const pts = vals.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  const n = vals.length - 1;
  const solid = partial ? pts.slice(0, -1) : pts;
  const ty = k.target != null ? y(k.target) : 0;
  const shownAt = hover ?? n;
  const labelEvery = w < 520 ? 2 : 1;
  // Keep the end label clear of the target label when both land at the same height.
  const endY =
    k.target != null && Math.abs(y(vals[n]) - ty) < 16
      ? ty + (vals[n] < k.target ? 18 : -18)
      : y(vals[n]);

  const pick = (clientX: number) => {
    const r = box.current!.getBoundingClientRect();
    const i = Math.round(((clientX - r.left - LEFT) / (w - LEFT - right)) * n);
    setHover(Math.max(0, Math.min(n, i)));
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") return setHover(null);
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    setHover(Math.max(0, Math.min(n, (hover ?? n) + (hover == null ? 0 : step))));
  };
  const gap = k.target != null ? vals[shownAt] - k.target : null;

  return (
    <div className="so-chart" ref={box}>
      <svg
        height={H}
        viewBox={`0 0 ${w} ${H}`}
        tabIndex={0}
        role="img"
        aria-label={`${k.label} by week. ${k.weeks.map((p) => `${fmt.date(p.week)}: ${k.format(p.value)}`).join(", ")}`}
        onPointerMove={(e) => pick(e.clientX)}
        onPointerDown={(e) => pick(e.clientX)}
        onPointerLeave={() => setHover(null)}
        onKeyDown={onKey}
        onBlur={() => setHover(null)}
      >
        {niceTicks(lo, hi).map((t) => (
          <g key={t}>
            <line x1={LEFT} x2={w - right} y1={y(t)} y2={y(t)} stroke="var(--line)" />
            <text x={LEFT - 12} y={y(t) + 4} textAnchor="end">
              {fmt.num(t)}
            </text>
          </g>
        ))}
        {k.weeks.map(
          (p, i) =>
            (n - i) % labelEvery === 0 && (
              <text key={p.week} x={x(i)} y={H - 8} textAnchor="middle">
                {fmt.date(p.week)}
              </text>
            ),
        )}
        {k.target != null && (
          <>
            <clipPath id={clip}>
              <rect x={0} y={ty} width={w} height={H} />
            </clipPath>
            <path
              className="so-gap"
              clipPath={`url(#${clip})`}
              fill="var(--bad)"
              fillOpacity={0.18}
              d={`M${x(0)},${ty}L${pts.join("L")}L${x(n)},${ty}Z`}
            />
            <line
              x1={LEFT}
              x2={w - right}
              y1={ty}
              y2={ty}
              stroke="var(--text)"
              strokeWidth={1}
              strokeDasharray="2 4"
              opacity={0.7}
            />
            <line
              x1={w - right + 12}
              x2={w - right + 12}
              y1={ty - 6}
              y2={ty + 6}
              stroke="var(--text)"
              strokeWidth={2}
            />
            <text x={w - right + 20} y={ty + 4} style={{ fill: "var(--text)" }}>
              {k.format(k.target)}
            </text>
          </>
        )}
        <path
          className="so-line"
          d={`M${solid.join("L")}`}
          fill="none"
          stroke="var(--text)"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {partial && (
          <path
            className="so-line"
            d={`M${pts.slice(-2).join("L")}`}
            fill="none"
            stroke="var(--text-2)"
            strokeWidth={2}
            strokeDasharray="4 5"
            strokeLinecap="round"
          />
        )}
        {hover != null && (
          <line x1={x(hover)} x2={x(hover)} y1={TOP} y2={H - BOTTOM} stroke="var(--line-hi)" />
        )}
        {vals.map((v, i) => {
          const tone = k.classify?.(v);
          const fill =
            i === shownAt || i === n
              ? tone === "bad"
                ? "var(--bad)"
                : tone === "warn"
                  ? "var(--warn)"
                  : "var(--text)"
              : "var(--card)";
          return (
            <circle
              key={i}
              cx={x(i)}
              cy={y(v)}
              r={i === shownAt || i === n ? 5 : 3}
              fill={fill}
              stroke={i === shownAt || i === n ? "var(--card)" : "var(--text)"}
              strokeWidth={i === shownAt || i === n ? 2 : 1.5}
            />
          );
        })}
        <text
          x={x(n) + 12}
          y={endY + 4}
          style={{
            fill:
              k.classify?.(vals[n]) === "bad"
                ? "var(--bad)"
                : k.classify?.(vals[n]) === "warn"
                  ? "var(--warn)"
                  : "var(--text)",
          }}
        >
          {k.format(vals[n])}
        </text>
      </svg>
      {hover != null && (
        <div
          className="so-tip"
          style={{
            transform: `translate(${Math.max(0, Math.min(w - 172, x(hover) + (x(hover) > w - 220 ? -180 : 12)))}px, ${Math.max(0, Math.min(H - 100, y(vals[hover]) - 28))}px)`,
          }}
        >
          <b>{k.format(vals[hover])}</b>
          Week of {fmt.date(k.weeks[hover].week)}
          {partial && hover === n ? ", incomplete" : ""}
          {gap != null && (
            <div className={gap < 0 ? "so-bad" : undefined}>
              {gap < 0
                ? `${k.delta(-gap)} under target`
                : gap > 0
                  ? `${k.delta(gap)} over target`
                  : "On target"}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
