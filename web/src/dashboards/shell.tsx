// AppShell: navigation rail (a drawer on small screens), the env controls, and a
// context line that says which data is on screen.
import React, { useState } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Activity,
  FileText,
  Gauge,
  House,
  Info,
  Menu,
  Repeat,
  RotateCw,
  Shapes,
  Table2,
  Users,
} from "lucide-react";
import { useDash, type DensityId, type ScenarioId, type ThemeId } from "./app-context";
import { Dialog, ICON, Segmented, merge } from "./atoms";
import { BriefingDialog } from "./briefing";
// @ts-expect-error jsx module
import { THEME_PRESETS, DENSITY_PRESETS, fmt } from "./data-utils.jsx";

const NAV = [
  { to: "/", label: "Home", icon: House },
  { to: "/health", label: "Health", icon: Activity },
  { to: "/patterns", label: "Patterns", icon: Repeat },
  { to: "/clusters", label: "Clusters", icon: Shapes },
  { to: "/workforce", label: "Workforce", icon: Users },
  { to: "/capacity", label: "Capacity", icon: Gauge },
  { to: "/workbench", label: "Workbench", icon: Table2 },
  { to: "/about", label: "About", icon: Info },
] as const;

const SCENARIOS: { id: ScenarioId; label: string }[] = [
  { id: "healthy", label: "Healthy" },
  { id: "current", label: "Current" },
  { id: "crisis", label: "Crisis" },
];
// "live" is the URL value for "no vintage": the data follows the scenario.
const VINTAGES = [
  { id: "live", label: "Latest" },
  { id: "pre-fix", label: "Pre-fix" },
  { id: "post-fix", label: "Post-fix" },
];

/** The mark is the target tick: a reading held against its line. */
function Brand({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link to="/" search={((prev: any) => prev) as any} className="so-brand" onClick={onNavigate}>
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
        <path d="M1 10h11" stroke="currentColor" strokeWidth="3" opacity="0.45" />
        <path d="M15.5 2v16" stroke="currentColor" strokeWidth="3" />
      </svg>
      <b>Scale Ops</b>
    </Link>
  );
}

function RailContent({
  onNavigate,
  onBriefing,
}: {
  onNavigate?: () => void;
  onBriefing: () => void;
}) {
  const { density, theme, scenario, vintage, data } = useDash();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const set = (patch: Partial<{ s: ScenarioId; t: ThemeId; d: DensityId; v: string }>) =>
    navigate({ to: pathname as any, search: merge(patch) });

  return (
    <div className="so-rail-in">
      <Brand onNavigate={onNavigate} />
      <nav className="so-nav" aria-label="Pages">
        {NAV.map(({ to, label, icon: Icon }) => {
          const active = pathname === to || (to !== "/" && pathname.startsWith(to));
          return (
            <Link
              key={to}
              to={to as any}
              data-active={active}
              onClick={onNavigate}
              search={((prev: any) => ({ s: prev.s, t: prev.t, d: prev.d, v: prev.v })) as any}
            >
              <Icon {...ICON} />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="so-controls">
        {/* A vintage overrides the scenario, so no scenario is marked while one is on. */}
        <Segmented
          label="Scenario"
          options={SCENARIOS}
          value={vintage ? null : scenario}
          onChange={(s) => set({ s, v: "live" })}
        />
        <Segmented
          label="Data vintage"
          options={VINTAGES}
          value={vintage ?? "live"}
          onChange={(v) => set({ v })}
        />
        <Segmented
          label="Density"
          options={Object.values(DENSITY_PRESETS) as any}
          value={density}
          onChange={(d) => set({ d: d as DensityId })}
        />
        <div className="so-control">
          <span aria-hidden>Accent</span>
          <div className="so-swatches" role="group" aria-label="Accent">
            {(Object.values(THEME_PRESETS) as any[]).map((tp) => (
              <button
                key={tp.id}
                type="button"
                aria-label={tp.label}
                title={tp.label}
                aria-pressed={theme === tp.id}
                onClick={() => set({ t: tp.id })}
                style={{ "--c": tp.accent } as any}
              >
                <i />
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="so-rail-foot">
        <button
          type="button"
          className="so-btn so-btn-primary so-btn-block"
          disabled={!data}
          onClick={onBriefing}
        >
          <FileText {...ICON} />
          Weekly briefing
        </button>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { density, theme, scenario, vintage, data, loading, err, meta, refresh } = useDash();
  const [briefing, setBriefing] = useState(false);
  const [menu, setMenu] = useState(false);

  // A vintage overrides the scenario, so the line describes the data on screen.
  const shown = String((vintage && data?.scenario) || scenario);
  const rows = Object.values((meta?.row_counts ?? {}) as Record<string, number>).reduce(
    (a, b) => a + Number(b || 0),
    0,
  );

  return (
    <div
      className="so-app"
      data-density={density}
      style={{ "--accent": THEME_PRESETS[theme].accent } as any}
    >
      <aside className="so-rail">
        <RailContent onBriefing={() => setBriefing(true)} />
      </aside>

      <div className="so-page">
        <div className="so-topbar">
          <Brand />
          <button
            type="button"
            className="so-btn so-btn-icon"
            aria-label="Open menu"
            onClick={() => setMenu(true)}
          >
            <Menu size={20} strokeWidth={1.5} aria-hidden />
          </button>
        </div>
        <header className="so-context">
          <div>
            {data && (
              <strong>
                {data.region}, week of {data.weekStart} to {fmt.date(data.refDate)}
              </strong>
            )}
            {data && (
              <span>
                {shown.charAt(0).toUpperCase() + shown.slice(1)} scenario
                {vintage ? `, ${vintage} snapshot` : ""}
              </span>
            )}
          </div>
          <div>
            {err && data && (
              <span className="so-warn" role="status">
                Refresh failed, showing the last data
              </span>
            )}
            {meta && (
              <span title={`Pipeline ${meta.pipeline_version}`}>
                Snapshot built {fmt.date(meta.generated_at)},{" "}
                {String(meta.generated_at).slice(0, 4)}, {rows.toLocaleString("en-US")} rows
              </span>
            )}
            <button
              type="button"
              className="so-btn"
              disabled={loading}
              onClick={refresh}
              title="Fetch the data files again without reloading the page"
            >
              <RotateCw {...ICON} className={loading ? "so-spin" : undefined} />
              Refresh data
            </button>
          </div>
        </header>
        {err && !data ? (
          <main>
            <div className="so-panel so-empty" role="alert">
              <h2>The data did not load</h2>Check your connection, then refresh the data.
            </div>
          </main>
        ) : (
          <main
            key={data ? "ready" : "loading"}
            className={`so-main ${data ? "so-enter" : ""}`}
            aria-busy={loading && !!data}
          >
            {children}
          </main>
        )}
      </div>

      <Dialog open={menu} onClose={() => setMenu(false)} label="Menu" className="so-drawer">
        <RailContent
          onNavigate={() => setMenu(false)}
          onBriefing={() => {
            setMenu(false);
            setBriefing(true);
          }}
        />
      </Dialog>
      <BriefingDialog data={data} open={briefing} onClose={() => setBriefing(false)} />
    </div>
  );
}
