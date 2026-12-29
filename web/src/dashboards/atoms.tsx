// Dashboard primitives. Looks live in dashboard.css; these own structure,
// accessibility and the one rule: colour is only ever used for trouble.
import { Fragment, useLayoutEffect, useRef, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, X } from "lucide-react";

export type Tone = "good" | "warn" | "bad" | "muted" | undefined;
type Search = (prev: any) => any;

export const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;
export const toneClass = (tone: Tone | string) =>
  tone === "bad" ? "so-bad" : tone === "warn" ? "so-warn" : "";
const toneWord = (tone: Tone | string) =>
  tone === "bad" ? "breach" : tone === "warn" ? "watch" : "";

/** Search updater that keeps everything in the URL except what `patch` replaces. */
export const merge = (patch: Record<string, unknown>) =>
  ((prev: any) => ({ ...prev, ...patch })) as any;

/** A number, coloured only when it is off target. */
export function Reading({ tone, children }: { tone?: Tone | string; children: ReactNode }) {
  const word = toneWord(tone);
  return (
    <span className={tone === "bad" ? "so-reading-bad" : toneClass(tone)}>
      {children}
      {word && <span className="so-sr"> ({word})</span>}
    </span>
  );
}

export function Target({ children }: { children: ReactNode }) {
  return <span className="so-target">{children}</span>;
}

export function Status({ tone, children }: { tone?: Tone | string; children: ReactNode }) {
  return <span className={`so-status ${toneClass(tone)}`}>{children}</span>;
}

const RECURRENCE_TONE: Record<string, Tone> = {
  Accelerating: "bad",
  Recurring: "warn",
  Watchlist: "warn",
};
export const RecurrenceStatus = ({ status }: { status: string }) => (
  <Status tone={RECURRENCE_TONE[status]}>{status}</Status>
);

export const riskTone = (level: string): Tone =>
  level === "High" ? "bad" : level === "Medium" ? "warn" : "good";
export const RiskLevel = ({ level, suffix = "" }: { level: string; suffix?: string }) => (
  <span className={toneClass(riskTone(level)) || "so-2"}>
    {level}
    {suffix}
  </span>
);

export function forecastTone(forecast: string): Tone {
  const f = String(forecast).toLowerCase();
  return f.includes("recovery") || f.includes("risk")
    ? "bad"
    : f.includes("watch")
      ? "warn"
      : "good";
}
export function Forecast({ forecast }: { forecast: string }) {
  const label = String(forecast).replace(/^SLA\s+/i, "");
  return (
    <Status tone={forecastTone(forecast)}>{label.charAt(0).toUpperCase() + label.slice(1)}</Status>
  );
}

/** Bar with an optional target tick. Grey unless the reading is in trouble. */
export function Meter({
  value,
  max,
  target,
  tone,
  label,
}: {
  value: number;
  max: number;
  target?: number;
  tone?: Tone | string;
  label?: string;
}) {
  const pct = (v: number) => `${Math.max(1, Math.min(100, (v / max) * 100))}%`;
  return (
    <div
      className="so-meter"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <i className={toneClass(tone)} style={{ width: pct(value) }} />
      {target != null && <b style={{ left: pct(target) }} />}
    </div>
  );
}

export type Stat = {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  target?: string;
  tone?: Tone | string;
};
export function Stats({ items }: { items: Stat[] }) {
  return (
    <div className="so-panel so-stats" data-n={items.length} style={{ "--n": items.length } as any}>
      {items.map((s) => (
        <div key={s.label}>
          <span>{s.label}</span>
          <span className={`so-figure ${toneClass(s.tone)}`}>
            {s.value}
            {toneWord(s.tone) && <span className="so-sr"> ({toneWord(s.tone)})</span>}
          </span>
          {s.target ? (
            <span className="so-meta">
              <Target>{s.target} target</Target>
            </span>
          ) : (
            s.sub && <span className="so-meta">{s.sub}</span>
          )}
        </div>
      ))}
    </div>
  );
}

export function RankedBars({
  items,
  twoCol = false,
}: {
  items: { label: string; n: number }[];
  twoCol?: boolean;
}) {
  const max = Math.max(...items.map((i) => i.n), 1);
  return (
    <ol className={`so-ranked ${twoCol ? "so-ranked-2" : ""}`}>
      {items.map((i) => (
        <li key={i.label}>
          <span>{i.label}</span>
          <span>{i.n}</span>
          <Meter value={i.n} max={max} />
        </li>
      ))}
    </ol>
  );
}

export function Drivers({ drivers }: { drivers?: string[] }) {
  if (!drivers?.length) return <p className="so-2">Within expected range</p>;
  return (
    <ol className="so-drivers">
      {drivers.slice(0, 6).map((d) => (
        <li key={d}>{d}</li>
      ))}
    </ol>
  );
}

export function Defs({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="so-defs">
      {items.map(([k, v]) => (
        <Fragment key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </Fragment>
      ))}
    </dl>
  );
}

export function Decision({
  label = "Decision needed this week",
  children,
}: {
  label?: string;
  children: ReactNode;
}) {
  return (
    <div className="so-decision">
      <span>{label}</span>
      {children}
    </div>
  );
}

// ─── Page structure ─────────────────────────────────────────────────────────
export type Crumb = { label: string; to?: string; search?: Search };
export function PageHead({
  crumbs,
  title,
  lede,
  aside,
  wide,
}: {
  crumbs?: Crumb[];
  title: ReactNode;
  lede?: ReactNode;
  aside?: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="so-head">
      <div>
        {crumbs && (
          <nav className="so-crumbs" aria-label="Breadcrumb">
            {crumbs.map((c, i) => (
              <Fragment key={c.label}>
                {i > 0 && <span aria-hidden>/</span>}
                {c.to ? (
                  <Link to={c.to as any} search={c.search as any}>
                    {c.label}
                  </Link>
                ) : (
                  <span aria-current="page">{c.label}</span>
                )}
              </Fragment>
            ))}
          </nav>
        )}
        <h1 className={wide ? "so-wide" : undefined}>{title}</h1>
        {lede && <p>{lede}</p>}
      </div>
      {aside}
    </div>
  );
}

export function Section({
  title,
  lede,
  children,
}: {
  title: string;
  lede?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="so-section">
      <div className="so-section-head">
        <h2>{title}</h2>
        {lede && <p>{lede}</p>}
      </div>
      {children}
    </section>
  );
}

export function Panel({
  title,
  aside,
  children,
}: {
  title?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="so-panel so-pad">
      {(title || aside) && (
        <div className="so-panel-head">
          <h3>{title}</h3>
          {aside}
        </div>
      )}
      {children}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="so-panel so-empty">
      <h2>{title}</h2>
      {children}
    </div>
  );
}

export function Loading() {
  return (
    <div className="so-skel" role="status">
      <span className="so-sr">Loading data</span>
      <i style={{ width: "min(520px, 80%)", height: 40 }} />
      <i style={{ height: 104 }} />
      <i style={{ height: 320 }} />
    </div>
  );
}

// ─── Tables ─────────────────────────────────────────────────────────────────
/** `low` columns drop out on phones; every dropped reading is one tap away. */
export type Col = { label: ReactNode; w: string; right?: boolean; low?: boolean };
export type Row = {
  key: string;
  to: string;
  search?: any;
  name: ReactNode;
  sub?: ReactNode;
  cells: ReactNode[];
};

const reducedMotion = () =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Rows that stay on screen after a filter slide to their new place; new ones fade in. */
function useReflow(keys: string) {
  const ref = useRef<HTMLDivElement>(null);
  const tops = useRef<Map<string, number> | null>(null);
  useLayoutEffect(() => {
    const now = new Map<string, number>();
    const rows = Array.from(ref.current?.querySelectorAll<HTMLElement>("[data-key]") ?? []);
    for (const el of rows) now.set(el.dataset.key!, el.offsetTop);
    const before = tops.current;
    tops.current = now;
    if (!before || reducedMotion()) return;
    for (const el of rows) {
      const was = before.get(el.dataset.key!);
      const dy = was == null ? 0 : was - now.get(el.dataset.key!)!;
      if (was != null && !dy) continue;
      el.animate(
        was == null
          ? [{ opacity: 0 }, { opacity: 1 }]
          : [{ transform: `translateY(${dy}px)` }, { transform: "none" }],
        { duration: 360, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
    }
  }, [keys]);
  return ref;
}

export function Table({
  label,
  first,
  cols,
  rows,
  empty,
}: {
  label: string;
  first: string;
  cols: Col[];
  rows: Row[];
  empty?: string;
}) {
  const ref = useReflow(rows.map((r) => r.key).join());
  const template = (cs: Col[]) => ["minmax(0, 2.2fr)", ...cs.map((c) => c.w), "16px"].join(" ");
  const cls = (c: Col) => `${c.right ? "so-right" : ""} ${c.low ? "so-low" : ""}`;
  return (
    <div
      className="so-panel so-table"
      role="table"
      aria-label={label}
      ref={ref}
      style={{ "--cols": template(cols), "--cols-sm": template(cols.filter((c) => !c.low)) } as any}
    >
      <div className="so-tr" role="row">
        <span role="columnheader">{first}</span>
        {cols.map((c, i) => (
          <span key={i} role="columnheader" className={cls(c)}>
            {c.label}
          </span>
        ))}
        <span />
      </div>
      {rows.length === 0 && <div className="so-empty">{empty}</div>}
      {rows.map((r) => (
        <div key={r.key} data-key={r.key} className="so-tr so-tr-link" role="row">
          <div role="cell">
            <Link to={r.to as any} search={r.search} className="so-name">
              {r.name}
            </Link>
            {r.sub && <span className="so-meta">{r.sub}</span>}
          </div>
          {r.cells.map((cell, i) => (
            <div key={i} role="cell" className={cls(cols[i])}>
              {cell}
            </div>
          ))}
          <ArrowRight {...ICON} />
        </div>
      ))}
    </div>
  );
}

/** Where to go next: links that carry the current focus into another page. */
export function NextSteps({
  items,
}: {
  items: { page: string; title: string; hint: string; to: string; search?: Search }[];
}) {
  return (
    <Section title="Follow the thread">
      <nav
        className="so-next"
        aria-label="Follow the thread"
        style={{ "--n": items.length } as any}
      >
        {items.map((it) => (
          <Link key={it.title} to={it.to as any} search={(it.search ?? ((p: any) => p)) as any}>
            <span>
              <span className="so-meta">{it.page}</span>
              <span className="so-name">{it.title}</span>
              <span className="so-meta">{it.hint}</span>
            </span>
            <ArrowRight {...ICON} />
          </Link>
        ))}
      </nav>
    </Section>
  );
}

// ─── Controls ───────────────────────────────────────────────────────────────
export function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
  getLabel,
  getCount,
}: {
  label: string;
  options: T[];
  value: T;
  onChange: (v: T) => void;
  getLabel?: (v: T) => string;
  getCount?: (v: T) => number;
}) {
  return (
    <div className="so-chips" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={o === value} onClick={() => onChange(o)}>
          {getLabel ? getLabel(o) : o}
          {getCount && <span>{getCount(o)}</span>}
        </button>
      ))}
    </div>
  );
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; label: string }[];
  value: T | null;
  onChange: (v: T) => void;
}) {
  const i = options.findIndex((o) => o.id === value);
  return (
    <div className="so-control">
      <span aria-hidden>{label}</span>
      <div
        className="so-seg"
        role="group"
        aria-label={label}
        data-none={i < 0}
        style={{ "--n": options.length, "--i": Math.max(i, 0) } as any}
      >
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={o.id === value}
            onClick={() => onChange(o.id)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Native modal dialog: focus trap, Esc and focus return come from the browser. */
export function Dialog({
  open,
  onClose,
  label,
  className,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  className: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={label}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {children}
    </dialog>
  );
}

export function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="so-btn so-btn-icon" aria-label="Close" onClick={onClick}>
      <X {...ICON} />
    </button>
  );
}

// ─── Coaching card ──────────────────────────────────────────────────────────
export function CoachingCard({ c }: { c: any }) {
  const driver = String(c.drivers?.[0] ?? "Rubric application");
  return (
    <div className="so-panel so-pad so-stack" style={{ gap: 12 }}>
      <div className="so-panel-head" style={{ margin: 0 }}>
        <div>
          <h3 className="so-mono">{c.contributor_id}</h3>
          <span className="so-meta">
            {c.skill}, {c.tenure} days tenure{c.lowTenure ? ", ramping" : ""}
            {c.status ? `, ${String(c.status).toLowerCase()}` : ""}
          </span>
        </div>
        <RiskLevel level={c.risk_band} suffix=" risk" />
      </div>
      <dl className="so-measures">
        {[
          ["Quality", c.quality],
          ["Gold pass", `${c.goldPass}%`],
          ["Override", `${c.override}%`],
          ["Rework", `${c.rework}%`],
          ["Peers", `${c.peer}%`],
        ].map(([l, v]) => (
          <div key={l}>
            <dt>{l}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <Decision label={`Main driver: ${driver}`}>{c.coaching}</Decision>
    </div>
  );
}
