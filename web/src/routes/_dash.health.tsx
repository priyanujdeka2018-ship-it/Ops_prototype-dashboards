// Regional Health: three progressive levels.
// L1: work-type board · L2 (?workType=X): team comparison · L3 (?teamId=Y): team
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useDash } from "@/dashboards/app-context";
import {
  Chips,
  Empty,
  Loading,
  NextSteps,
  PageHead,
  Panel,
  RankedBars,
  Reading,
  Section,
  Stats,
  Status,
  Table,
  Target,
  merge,
  type Col,
  type Stat,
} from "@/dashboards/atoms";
import {
  classifyMetric,
  TARGETS,
  WORK_TYPE_LABELS,
  ROOT_CAUSE_LABELS,
  SEVERITY_LABELS,
  fmt,
  // @ts-expect-error jsx
} from "@/dashboards/data-utils.jsx";

export const Route = createFileRoute("/_dash/health")({
  head: () => ({
    meta: [
      { title: "Regional Health · Scale Ops" },
      {
        name: "description",
        content: "SLA, CSAT, quality and escalation pressure across every work type and team.",
      },
    ],
  }),
  component: Health,
});

function Health() {
  const { data } = useDash();
  const { workType: wt, teamId: tm } = Route.useSearch() as any;
  if (!data) return <Loading />;
  if (tm) return <TeamLevel data={data} tm={tm} />;
  if (wt) return <WorkTypeLevel data={data} wt={wt} />;
  return <Board data={data} />;
}

const shortTeam = (id: string) => id.replace("TEAM_APAC_", "");
const HOME = {
  label: "Health",
  to: "/health",
  search: merge({ workType: undefined, teamId: undefined }),
};
const read = (cls: string, value: number, text: string) => (
  <Reading tone={classifyMetric(cls, value)}>{text}</Reading>
);

const rootCauses = (escalations: any[]) => {
  const mix: Record<string, number> = {};
  for (const e of escalations) mix[e.root_cause_category] = (mix[e.root_cause_category] || 0) + 1;
  return Object.entries(mix)
    .sort((a, b) => b[1] - a[1])
    .map(([rc, n]) => ({ label: ROOT_CAUSE_LABELS[rc] || rc, n }));
};

// ─── L1 · Board ─────────────────────────────────────────────────────────────
function Board({ data }: any) {
  const rollup = [...data.workTypeRollup].sort(
    (a: any, b: any) => b.escalation_rate_per_1000 - a.escalation_rate_per_1000,
  );
  const w = "minmax(64px, 0.6fr)";
  const cols: Col[] = [
    {
      label: (
        <>
          SLA
          <br />
          <Target>{TARGETS.sla}%</Target>
        </>
      ),
      w,
      right: true,
    },
    {
      label: (
        <>
          CSAT
          <br />
          <Target>{TARGETS.csat.toFixed(1)}</Target>
        </>
      ),
      w,
      right: true,
      low: true,
    },
    {
      label: (
        <>
          Quality
          <br />
          <Target>{TARGETS.quality}</Target>
        </>
      ),
      w,
      right: true,
    },
    { label: "Escalations per 1,000", w: "minmax(88px, 0.7fr)", right: true, low: true },
    { label: "Open", w, right: true, low: true },
    { label: "Sev 1", w, right: true, low: true },
  ];
  return (
    <>
      <PageHead
        title="Where each work type stands against target"
        lede="Every reading is checked against the ops thresholds. Only a reading that is off target gets a colour. Open a work type to compare its teams."
        aside={
          <div className="so-legend">
            <Status>On target</Status>
            <Status tone="warn">Watch</Status>
            <Status tone="bad">Breach</Status>
          </div>
        }
      />
      <Table
        label="Work types"
        first="Work type"
        cols={cols}
        rows={rollup.map((r: any) => ({
          key: r.work_type,
          to: "/health",
          search: merge({ workType: r.work_type, teamId: undefined }),
          name: WORK_TYPE_LABELS[r.work_type],
          sub: `${r.teams} teams, ${r.contributors} heads, ${r.escalations} escalations`,
          cells: [
            read("sla", r.sla, fmt.pct(r.sla)),
            read("csat", r.csat, r.csat.toFixed(2)),
            read("quality", r.quality, r.quality.toFixed(1)),
            read("escalation_rate", r.escalation_rate_per_1000, String(r.escalation_rate_per_1000)),
            read("open", r.open_escalations, String(r.open_escalations)),
            read("sev1", r.sev1, String(r.sev1)),
          ],
        }))}
      />
      <NextSteps
        items={[
          {
            page: "Patterns",
            title: "What keeps coming back",
            hint: "Recurring breakdowns across all work types",
            to: "/patterns",
          },
          {
            page: "Workforce",
            title: "Where quality is drifting",
            hint: "Risk per team, ranked for calibration",
            to: "/workforce",
          },
          {
            page: "Capacity",
            title: "Can capacity hold next week",
            hint: "SLA forecast across work types",
            to: "/capacity",
          },
        ]}
      />
    </>
  );
}

// ─── L2 · Work type ─────────────────────────────────────────────────────────
function WorkTypeLevel({ data, wt }: any) {
  const navigate = useNavigate();
  const w = data.workTypeRollup.find((r: any) => r.work_type === wt);
  if (!w) return <Empty title="Work type not found" />;
  const teams = data.teams
    .filter((t: any) => t.work_type === wt)
    .sort((a: any, b: any) => b.open_escalations - a.open_escalations);
  const esc = data.escalations.filter((e: any) => e.work_type === wt);
  const name = WORK_TYPE_LABELS[wt];

  const stats: Stat[] = [
    {
      label: "SLA",
      value: fmt.pct(w.sla),
      target: `${TARGETS.sla}%`,
      tone: classifyMetric("sla", w.sla),
    },
    {
      label: "CSAT",
      value: w.csat.toFixed(2),
      target: TARGETS.csat.toFixed(1),
      tone: classifyMetric("csat", w.csat),
    },
    {
      label: "Quality",
      value: w.quality.toFixed(1),
      target: String(TARGETS.quality),
      tone: classifyMetric("quality", w.quality),
    },
    {
      label: "Escalations per 1,000",
      value: w.escalation_rate_per_1000,
      sub: `${w.escalations} in total`,
      tone: classifyMetric("escalation_rate", w.escalation_rate_per_1000),
    },
    {
      label: "Open",
      value: w.open_escalations,
      sub: "need closure",
      tone: classifyMetric("open", w.open_escalations),
    },
    { label: "Sev 1", value: w.sev1, sub: "critical", tone: classifyMetric("sev1", w.sev1) },
  ];
  const col = "minmax(60px, 0.6fr)";
  return (
    <>
      <PageHead
        crumbs={[HOME, { label: name }]}
        title={`${name}, team by team`}
        lede="Read across to find the team carrying the escalations, then open it."
        aside={
          <Chips
            label="Work type"
            options={data.workTypeRollup.map((r: any) => r.work_type)}
            value={wt}
            getLabel={(o) => WORK_TYPE_LABELS[o]}
            onChange={(v) =>
              navigate({ to: "/health", search: merge({ workType: v, teamId: undefined }) })
            }
          />
        }
      />
      <Stats items={stats} />
      <Section title="Teams">
        <Table
          label={`${name} teams`}
          first="Team"
          cols={[
            { label: "City", w: "minmax(0, 0.9fr)", low: true },
            { label: "Heads", w: "56px", right: true, low: true },
            { label: "SLA", w: col, right: true },
            { label: "CSAT", w: col, right: true, low: true },
            { label: "Quality", w: col, right: true, low: true },
            { label: "Open", w: col, right: true },
            { label: "Sev 1", w: col, right: true, low: true },
          ]}
          rows={teams.map((t: any) => ({
            key: t.team_id,
            to: "/health",
            search: merge({ workType: wt, teamId: t.team_id }),
            name: t.manager,
            sub: (
              <>
                <span className="so-mono">{shortTeam(t.team_id)}</span>, {t.shift} shift
              </>
            ),
            cells: [
              <span className="so-2">{t.city}</span>,
              t.contributors,
              read("sla", t.sla, fmt.pct(t.sla)),
              read("csat", t.csat, t.csat.toFixed(2)),
              read("quality", t.quality, t.quality.toFixed(1)),
              <Reading tone={t.open_escalations > 5 ? "warn" : undefined}>
                {t.open_escalations}
              </Reading>,
              <Reading tone={t.sev1_escalations > 0 ? "bad" : undefined}>
                {t.sev1_escalations}
              </Reading>,
            ],
          }))}
        />
      </Section>
      <Section title="Why escalations stick" lede={`Root causes across ${esc.length} escalations`}>
        <Panel>
          <RankedBars twoCol items={rootCauses(esc)} />
        </Panel>
      </Section>
      <NextSteps
        items={[
          {
            page: "Patterns",
            title: "What keeps coming back here",
            hint: `Recurring breakdowns in ${name}`,
            to: "/patterns",
            search: merge({ workType: wt, teamId: undefined, patternId: undefined }),
          },
          {
            page: "Workforce",
            title: "Which teams carry quality risk",
            hint: "Quality drift and coaching signals",
            to: "/workforce",
            search: merge({ workType: wt, teamId: undefined }),
          },
          {
            page: "Capacity",
            title: "Can capacity hold next week",
            hint: "SLA forecast and staffing gap",
            to: "/capacity",
            search: merge({ workType: wt, teamId: undefined }),
          },
        ]}
      />
    </>
  );
}

// ─── L3 · Team ──────────────────────────────────────────────────────────────
function TeamLevel({ data, tm }: any) {
  const t = data.teams.find((x: any) => x.team_id === tm);
  if (!t) return <Empty title="Team not found" />;
  const esc = data.escalations.filter((e: any) => e.team_id === tm);
  const recent = [...esc].sort((a: any, b: any) => b.date.localeCompare(a.date)).slice(0, 6);
  const causes = rootCauses(esc);
  const name = WORK_TYPE_LABELS[t.work_type];
  const statusLabel = (s: string) => {
    const x = s.replace("_", " ");
    return x.charAt(0).toUpperCase() + x.slice(1);
  };

  return (
    <>
      <PageHead
        crumbs={[
          HOME,
          {
            label: name,
            to: "/health",
            search: merge({ workType: t.work_type, teamId: undefined }),
          },
          { label: shortTeam(t.team_id) },
        ]}
        title={`${t.manager}'s team`}
        lede={`${name} in ${t.city}, ${t.shift} shift, ${t.contributors} contributors. ${esc.length} escalations on record, ${t.open_escalations} still open.`}
      />
      <Stats
        items={[
          {
            label: "SLA",
            value: fmt.pct(t.sla),
            target: `${TARGETS.sla}%`,
            tone: classifyMetric("sla", t.sla),
          },
          {
            label: "CSAT",
            value: t.csat.toFixed(2),
            target: TARGETS.csat.toFixed(1),
            tone: classifyMetric("csat", t.csat),
          },
          {
            label: "Quality",
            value: t.quality.toFixed(1),
            target: String(TARGETS.quality),
            tone: classifyMetric("quality", t.quality),
          },
          {
            label: "Open",
            value: t.open_escalations,
            sub: "need closure",
            tone: classifyMetric("open", t.open_escalations),
          },
          {
            label: "Sev 1",
            value: t.sev1_escalations,
            sub: "critical",
            tone: classifyMetric("sev1", t.sev1_escalations),
          },
        ]}
      />
      <div className="so-section so-split">
        <Panel title="Recent escalations">
          {recent.length === 0 && <p className="so-2">No escalations on record</p>}
          <ul className="so-quotes">
            {recent.map((e: any) => (
              <li
                key={e.escalation_id}
                style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 96px", gap: 16 }}
              >
                <div>
                  <div>{e.escalation_summary}</div>
                  <span className="so-meta">
                    <span
                      className={
                        e.severity === "sev1" ? "so-bad" : e.severity === "sev2" ? "so-warn" : ""
                      }
                    >
                      {SEVERITY_LABELS[e.severity]}
                    </span>
                    {`, ${ROOT_CAUSE_LABELS[e.root_cause_category].toLowerCase()}, ${e.customer_segment.replace("_", " ")}, ${fmt.date(e.date)}`}
                  </span>
                </div>
                <Status tone={e.status === "open" ? "warn" : undefined}>
                  {statusLabel(e.status)}
                </Status>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Root causes">
          {causes.length === 0 ? (
            <p className="so-2">No escalations to break down</p>
          ) : (
            <RankedBars items={causes} />
          )}
        </Panel>
      </div>
      <NextSteps
        items={[
          {
            page: "Workforce",
            title: "This team's quality detail",
            hint: "Drift, gold-task fails, overrides and coaching cards",
            to: "/workforce",
            search: merge({ workType: t.work_type, teamId: t.team_id }),
          },
          {
            page: "Capacity",
            title: "This team's capacity load",
            hint: "Utilization, backlog share and staffing risk",
            to: "/capacity",
            search: merge({ workType: t.work_type, teamId: t.team_id }),
          },
          {
            page: "Health",
            title: `Back to ${name}`,
            hint: "The full team comparison",
            to: "/health",
            search: merge({ workType: t.work_type, teamId: undefined }),
          },
        ]}
      />
    </>
  );
}
