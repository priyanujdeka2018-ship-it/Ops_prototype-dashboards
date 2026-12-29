// Pattern Detector: list (with filters) or detail (?patternId=).
// Affected-team chips route into Health.
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useDash } from "@/dashboards/app-context";
import {
  Chips,
  Decision,
  Defs,
  Empty,
  Loading,
  NextSteps,
  PageHead,
  Panel,
  Reading,
  RecurrenceStatus,
  RiskLevel,
  Stats,
  Table,
  merge,
} from "@/dashboards/atoms";
import {
  WORK_TYPE_LABELS,
  ROOT_CAUSE_LABELS,
  ROOT_CAUSE_FIX,
  ROOT_CAUSE_DECISION,
  fmt,
  // @ts-expect-error jsx
} from "@/dashboards/data-utils.jsx";

export const Route = createFileRoute("/_dash/patterns")({
  head: () => ({
    meta: [
      { title: "Pattern Detector · Scale Ops" },
      {
        name: "description",
        content:
          "Detect when escalations are recurring operating-system failures, not isolated events.",
      },
    ],
  }),
  component: Patterns,
});

const nameOf = (p: any) => `${ROOT_CAUSE_LABELS[p.root_cause]} in ${WORK_TYPE_LABELS[p.work_type]}`;

function Patterns() {
  const { data } = useDash();
  const { patternId } = Route.useSearch() as any;
  if (!data) return <Loading />;
  if (patternId) return <Detail data={data} patternId={patternId} />;
  return <List data={data} />;
}

function List({ data }: any) {
  const search = Route.useSearch() as any;
  const navigate = useNavigate();
  const setQ = (key: string) => (v: string) =>
    navigate({ to: "/patterns", search: merge({ [key]: v === "all" ? undefined : v }) });
  const risk = search.risk || "all";
  const status = search.status || "all";
  const wt = search.workType || "all";

  const rows = data.patterns.filter(
    (p: any) =>
      (risk === "all" || p.risk_level === risk) &&
      (status === "all" || p.recurrence_status === status) &&
      (wt === "all" || p.work_type === wt),
  );
  const high = data.patterns.filter((p: any) => p.risk_level === "High").length;
  const statuses = [
    "all",
    ...Array.from(new Set<string>(data.patterns.map((p: any) => p.recurrence_status))),
  ];
  const n = "minmax(56px, 0.4fr)";

  return (
    <>
      <PageHead
        title={`${data.patterns.length} recurring patterns, ${high} at high risk`}
        wide
        lede="Escalations grouped by work type and root cause. The risk score is a fixed formula: escalation count, severity, open volume, segment spread, slow resolution and acceleration."
      />
      <div className="so-filters">
        <Chips
          label="Status"
          options={statuses}
          value={status}
          onChange={setQ("status")}
          getLabel={(o) => (o === "all" ? "All statuses" : o)}
          getCount={(o) =>
            o === "all"
              ? data.patterns.length
              : data.patterns.filter((p: any) => p.recurrence_status === o).length
          }
        />
        <Chips
          label="Work type"
          options={["all", ...data.workTypeRollup.map((w: any) => w.work_type)]}
          value={wt}
          onChange={setQ("workType")}
          getLabel={(o) => (o === "all" ? "All work types" : WORK_TYPE_LABELS[o])}
        />
        <Chips
          label="Risk"
          options={["all", "High", "Medium", "Low"]}
          value={risk}
          onChange={setQ("risk")}
          getLabel={(o) => (o === "all" ? "All risk levels" : `${o} risk`)}
        />
      </div>
      <Table
        label="Patterns"
        first="Pattern"
        empty="No patterns match these filters"
        cols={[
          { label: "Total", w: n, right: true, low: true },
          { label: "Sev 1", w: n, right: true, low: true },
          { label: "Open", w: n, right: true, low: true },
          { label: "Status", w: "minmax(104px, 0.7fr)", low: true },
          { label: "Risk", w: "64px" },
          { label: "Score", w: "48px", right: true },
        ]}
        rows={rows.map((p: any) => ({
          key: p.pattern_id,
          to: "/patterns",
          search: merge({ patternId: p.pattern_id }),
          name: nameOf(p),
          sub: `${p.unique_teams} ${p.unique_teams === 1 ? "team" : "teams"}, ${p.unique_segments} ${p.unique_segments === 1 ? "segment" : "segments"}, latest ${fmt.date(p.latest_seen)}`,
          cells: [
            p.escalation_count,
            <Reading tone={p.sev1_count > 0 ? "bad" : undefined}>{p.sev1_count}</Reading>,
            <Reading tone={p.open_count > 5 ? "warn" : undefined}>{p.open_count}</Reading>,
            <RecurrenceStatus status={p.recurrence_status} />,
            <RiskLevel level={p.risk_level} />,
            Math.round(p.risk_score),
          ],
        }))}
      />
      <NextSteps
        items={[
          {
            page: "Clusters",
            title: "See the same escalations by meaning",
            hint: "Grouped by how teams describe them, not by label",
            to: "/clusters",
          },
          {
            page: "Health",
            title: "Back to regional health",
            hint: "Where the SLA and quality pressure sits",
            to: "/health",
          },
        ]}
      />
    </>
  );
}

function Detail({ data, patternId }: any) {
  const p = data.patterns.find((x: any) => x.pattern_id === patternId);
  if (!p) return <Empty title="Pattern not found" />;
  const fix = ROOT_CAUSE_FIX[p.root_cause] || {
    fix: "Manager review",
    owner: "Regional ops",
    metric: "Escalation count",
  };
  const name = WORK_TYPE_LABELS[p.work_type];

  return (
    <>
      <PageHead
        crumbs={[
          { label: "Patterns", to: "/patterns", search: merge({ patternId: undefined }) },
          { label: p.pattern_id },
        ]}
        title={nameOf(p)}
        wide
        lede={`First seen ${fmt.date(p.first_seen)}, latest ${fmt.date(p.latest_seen)}. Spans ${p.unique_teams} teams across ${p.unique_segments} customer segments.`}
        aside={
          <div className="so-legend">
            <RecurrenceStatus status={p.recurrence_status} />
            <RiskLevel level={p.risk_level} suffix=" risk" />
          </div>
        }
      />
      <Stats
        items={[
          { label: "Escalations", value: p.escalation_count, sub: "in total" },
          {
            label: "Sev 1",
            value: p.sev1_count,
            sub: `and ${p.sev2_count} at sev 2`,
            tone: p.sev1_count > 0 ? "bad" : undefined,
          },
          {
            label: "Open",
            value: p.open_count,
            sub: "need closure",
            tone: p.open_count > 5 ? "warn" : undefined,
          },
          { label: "Days to resolve", value: p.avg_days_to_resolve, sub: "on average" },
          { label: "Last 14 days", value: p.last_14d, sub: `${p.prior_14d} in the 14 days before` },
          { label: "Risk score", value: Math.round(p.risk_score), sub: "fixed formula" },
        ]}
      />
      <div className="so-section so-split">
        <Panel title="What teams reported">
          <ul className="so-quotes">
            {p.sample_summaries.map((s: string) => (
              <li key={s}>
                <blockquote>{s}</blockquote>
              </li>
            ))}
          </ul>
          <h3 className="so-h3" style={{ margin: "24px 0 12px" }}>
            Affected teams
          </h3>
          <div className="so-chips">
            {p.teams.map((tid: string) => (
              <Link
                key={tid}
                to="/health"
                search={merge({ workType: p.work_type, teamId: tid })}
                className="so-chip so-mono"
              >
                {tid.replace("TEAM_APAC_", "")}
              </Link>
            ))}
          </div>
        </Panel>
        <Panel title="Recommended fix">
          <div className="so-stack">
            <Defs
              items={[
                ["Fix", fix.fix],
                ["Owner", fix.owner],
                ["Watch", fix.metric],
              ]}
            />
            <Decision>
              {ROOT_CAUSE_DECISION[p.root_cause] || "Assign owner + prevention plan"}
            </Decision>
          </div>
        </Panel>
      </div>
      <NextSteps
        items={[
          {
            page: "Clusters",
            title: "See related themes",
            hint: "Escalations grouped by meaning",
            to: "/clusters",
            search: merge({ patternId: undefined }),
          },
          {
            page: "Workforce",
            title: "Is quality drift feeding this",
            hint: `Quality risk across ${name} teams`,
            to: "/workforce",
            search: merge({ workType: p.work_type, teamId: undefined }),
          },
          {
            page: "Capacity",
            title: "Is capacity feeding this",
            hint: `Backlog and SLA pressure on ${name}`,
            to: "/capacity",
            search: merge({ workType: p.work_type, teamId: undefined }),
          },
        ]}
      />
    </>
  );
}
