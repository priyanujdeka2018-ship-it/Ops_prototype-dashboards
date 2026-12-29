// Capacity & SLA Forecast: 3-level progressive disclosure, reading the
// Python-emitted data.capacity (no client derivation).
// L1: region · L2 (?workType=X): work-type capacity · L3 (?teamId=Y): team load
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useDash } from "@/dashboards/app-context";
import {
  Chips,
  Decision,
  Defs,
  Drivers,
  Empty,
  Forecast,
  Loading,
  Meter,
  NextSteps,
  PageHead,
  Panel,
  Reading,
  RiskLevel,
  Section,
  Stats,
  Table,
  Target,
  merge,
  riskTone,
  toneClass,
} from "@/dashboards/atoms";
// @ts-expect-error jsx
import { WORK_TYPE_LABELS, TARGETS, classifyMetric, fmt } from "@/dashboards/data-utils.jsx";

export const Route = createFileRoute("/_dash/capacity")({
  head: () => ({
    meta: [
      { title: "Capacity & SLA Forecast · Scale Ops" },
      {
        name: "description",
        content: "SLA forecast, backlog pressure and staffing gap per work type and team.",
      },
    ],
  }),
  component: Capacity,
});

function Capacity() {
  const { data } = useDash();
  const { workType, teamId } = Route.useSearch() as any;
  if (!data) return <Loading />;
  const cap = data.capacity;
  if (teamId) return <TeamLevel cap={cap} teamId={teamId} />;
  if (workType) return <WorkTypeLevel data={data} cap={cap} workType={workType} />;
  return <Overview cap={cap} />;
}

const shortTeam = (id: string) => id.replace("TEAM_APAC_", "");
const HOME = {
  label: "Capacity",
  to: "/capacity",
  search: merge({ workType: undefined, teamId: undefined }),
};
const Sla = ({ v }: { v: number }) => (
  <Reading tone={classifyMetric("sla", v)}>{fmt.pct(v)}</Reading>
);

/** Bars run to 140% so overload stays visible; the tick is the safe limit. */
const Utilization = ({ v }: { v: number }) => {
  const tone = classifyMetric("utilization", v);
  return (
    <span
      style={{
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr) 44px",
        gap: 12,
        alignItems: "center",
      }}
    >
      <Meter value={v} max={140} target={TARGETS.utilization} tone={tone} />
      <span className={toneClass(tone)}>{v}%</span>
    </span>
  );
};
const utilizationCol = {
  label: (
    <span style={{ display: "flex", flexWrap: "wrap", gap: "0 12px" }}>
      Utilization<Target>{TARGETS.utilization}% limit</Target>
    </span>
  ),
  w: "minmax(0, 1.3fr)",
  low: true,
};

// ─── L1 · Region ────────────────────────────────────────────────────────────
function Overview({ cap }: any) {
  const r = cap.region,
    total = cap.byWorkType.length;
  return (
    <>
      <PageHead
        wide
        title={
          r.atRisk === 0
            ? "No work type is at SLA risk next week"
            : `${r.atRisk === total ? `All ${total}` : `${r.atRisk} of ${total}`} work types are at SLA risk next week`
        }
        lede="Forecast from backlog, inflow, throughput, complexity and who is available, early enough to rebalance, cross-train or add coverage. It plans capacity and protects SLA. It does not monitor individual productivity."
      />
      <Stats
        items={[
          {
            label: "Open backlog",
            value: fmt.num(r.backlog),
            sub: `${r.agedShare}% aged over 72h`,
            tone: r.agedShare > 50 ? "bad" : r.agedShare > 20 ? "warn" : "good",
          },
          {
            label: "At SLA risk",
            value: r.atRisk,
            sub: `of ${total} work types`,
            tone: r.atRisk > 2 ? "bad" : r.atRisk ? "warn" : "good",
          },
          {
            label: "Head gap",
            value: r.totalHeadGap,
            sub: "trained heads short",
            tone: r.totalHeadGap > 12 ? "bad" : r.totalHeadGap ? "warn" : "good",
          },
          {
            label: "Region SLA",
            value: fmt.pct(r.avgSla),
            target: `${TARGETS.sla}%`,
            tone: classifyMetric("sla", r.avgSla),
          },
        ]}
      />
      <Section title="Forecast by work type" lede="SLA is for the last 7 days">
        <Table
          label="Forecast by work type"
          first="Work type"
          cols={[
            utilizationCol,
            { label: "SLA now", w: "72px", right: true },
            { label: "Next week", w: "minmax(96px, 0.8fr)" },
            { label: "Capacity risk", w: "88px", low: true },
          ]}
          rows={cap.byWorkType.map((w: any) => ({
            key: w.work_type,
            to: "/capacity",
            search: merge({ workType: w.work_type, teamId: undefined }),
            name: WORK_TYPE_LABELS[w.work_type],
            sub: `${w.contributors} heads, ${w.backlogPressure} weeks of backlog${w.headGap > 0 ? `, short ${w.headGap}` : ""}`,
            cells: [
              <Utilization v={w.utilization} />,
              <Sla v={w.slaNow} />,
              <Forecast forecast={w.forecast} />,
              <RiskLevel level={w.riskLevel} />,
            ],
          }))}
        />
      </Section>
      <NextSteps
        items={[
          {
            page: "Health",
            title: "Where SLA is breaking",
            hint: "Health board across work types",
            to: "/health",
          },
          {
            page: "Patterns",
            title: "What keeps escalating",
            hint: "Recurring breakdowns and their fixes",
            to: "/patterns",
          },
          {
            page: "Workforce",
            title: "Is quality drifting too",
            hint: "When capacity strains, quality slips first",
            to: "/workforce",
          },
        ]}
      />
    </>
  );
}

// ─── L2 · Work type ─────────────────────────────────────────────────────────
function WorkTypeLevel({ data, cap, workType }: any) {
  const navigate = useNavigate();
  const w = cap.byWorkType.find((x: any) => x.work_type === workType);
  if (!w) return <Empty title="Work type not found" />;
  const teams = cap.teams
    .filter((t: any) => t.work_type === workType)
    .sort((a: any, b: any) => b.riskScore - a.riskScore);
  const name = WORK_TYPE_LABELS[workType];
  return (
    <>
      <PageHead
        wide
        crumbs={[HOME, { label: name }]}
        title={`${name} capacity and SLA forecast`}
        lede={`${w.complexity}% of this queue is high-complexity work. The forecast weighs backlog, utilization, SLA trend, quality and escalations.`}
        aside={
          <Chips
            label="Work type"
            options={data.workTypeRollup.map((r: any) => r.work_type)}
            value={workType}
            getLabel={(o) => WORK_TYPE_LABELS[o]}
            onChange={(v) =>
              navigate({ to: "/capacity", search: merge({ workType: v, teamId: undefined }) })
            }
          />
        }
      />
      <Stats
        items={[
          {
            label: "SLA now",
            value: fmt.pct(w.slaNow),
            target: `${TARGETS.sla}%`,
            tone: classifyMetric("sla", w.slaNow),
          },
          {
            label: "Utilization",
            value: `${w.utilization}%`,
            sub: <Target>{TARGETS.utilization}% limit</Target>,
            tone: classifyMetric("utilization", w.utilization),
          },
          {
            label: "Backlog",
            value: fmt.num(w.backlog),
            sub: `${w.backlogPressure} weeks of work`,
            tone: w.backlogPressure > 1.5 ? "bad" : w.backlogPressure > 1 ? "warn" : "good",
          },
          {
            label: "Inflow, 7 days",
            value: fmt.num(w.inflow),
            sub: `${fmt.num(w.throughput)} completed`,
            tone: w.inflow > w.throughput ? "warn" : "good",
          },
          {
            label: "Head gap",
            value: w.headGap,
            sub: w.headGap > 0 ? "heads short" : "balanced",
            tone: w.headGap > 4 ? "bad" : w.headGap > 0 ? "warn" : "good",
          },
          {
            label: "High complexity",
            value: `${w.complexity}%`,
            sub: "of the queue",
            tone: w.complexity > 50 ? "warn" : "good",
          },
        ]}
      />
      <div className="so-section so-split so-split-even">
        <Panel title="Recommended action" aside={<Forecast forecast={w.forecast} />}>
          <div className="so-stack">
            <p className="so-lead">{w.action}</p>
            <Defs
              items={[
                ["Owner", `Workforce planning lead + ${name} managers`],
                ["Watch", "SLA adherence, aged backlog, utilization"],
              ]}
            />
            <Decision label="Decision needed">{w.decision}</Decision>
          </div>
        </Panel>
        <Panel
          title="What drives the risk"
          aside={
            <span>
              <span className="so-meta">Risk score </span>
              <span className={toneClass(riskTone(w.riskLevel))}>{w.riskScore}</span>
            </span>
          }
        >
          <Drivers drivers={w.drivers} />
        </Panel>
      </div>
      <Section title="Team load">
        <Table
          label={`${name} team load`}
          first="Team"
          empty="No teams in this work type"
          cols={[
            utilizationCol,
            { label: "SLA", w: "72px", right: true },
            { label: "Backlog", w: "64px", right: true, low: true },
            { label: "Staffing flag", w: "minmax(0, 1fr)", low: true },
            { label: "Risk", w: "64px" },
          ]}
          rows={teams.map((t: any) => ({
            key: t.team_id,
            to: "/capacity",
            search: merge({ workType, teamId: t.team_id }),
            name: t.name,
            sub: (
              <>
                <span className="so-mono">{shortTeam(t.team_id)}</span>, {t.contributors} heads
                {t.shift ? `, ${t.shift} shift` : ""}
              </>
            ),
            cells: [
              <Utilization v={t.utilization} />,
              <Sla v={t.sla} />,
              fmt.num(t.backlog),
              t.lowTenureHighComplex ? (
                <span className="so-warn">Juniors on complex work</span>
              ) : (
                <span className="so-3">None</span>
              ),
              <RiskLevel level={t.riskLevel} />,
            ],
          }))}
        />
      </Section>
      <NextSteps
        items={[
          {
            page: "Health",
            title: "Health for this work type",
            hint: `SLA, CSAT and escalations for ${name}`,
            to: "/health",
            search: merge({ workType, teamId: undefined }),
          },
          {
            page: "Workforce",
            title: "Is quality slipping under load",
            hint: "Quality risk often trails capacity strain",
            to: "/workforce",
            search: merge({ workType, teamId: undefined }),
          },
          {
            page: "Patterns",
            title: "Recurring escalations here",
            hint: "Capacity shortfalls show up as repeat patterns",
            to: "/patterns",
            search: merge({ workType, teamId: undefined, patternId: undefined }),
          },
        ]}
      />
    </>
  );
}

// ─── L3 · Team ──────────────────────────────────────────────────────────────
function TeamLevel({ cap, teamId }: any) {
  const t = cap.teams.find((x: any) => x.team_id === teamId);
  if (!t) return <Empty title="Team not found" />;
  const name = WORK_TYPE_LABELS[t.work_type];
  return (
    <>
      <PageHead
        crumbs={[
          HOME,
          {
            label: name,
            to: "/capacity",
            search: merge({ workType: t.work_type, teamId: undefined }),
          },
          { label: shortTeam(t.team_id) },
        ]}
        title={`${t.name}'s team`}
        lede={`${t.contributors} contributors${t.city ? ` in ${t.city}` : ""}${t.shift ? `, ${t.shift} shift,` : ""} carrying ${fmt.num(t.backlog)} items at ${t.utilization}% utilization.${t.lowTenureHighComplex ? " Junior contributors are absorbing complex work here, which is a quality risk as well as a capacity one." : ""}`}
        aside={<RiskLevel level={t.riskLevel} suffix=" capacity risk" />}
      />
      <Stats
        items={[
          {
            label: "Utilization",
            value: `${t.utilization}%`,
            sub: <Target>{TARGETS.utilization}% limit</Target>,
            tone: classifyMetric("utilization", t.utilization),
          },
          {
            label: "SLA",
            value: fmt.pct(t.sla),
            target: `${TARGETS.sla}%`,
            tone: classifyMetric("sla", t.sla),
          },
          { label: "Backlog", value: fmt.num(t.backlog), sub: "assigned items" },
          { label: "Throughput", value: fmt.num(t.throughput), sub: "items a week" },
          {
            label: "Open escalations",
            value: t.openEsc,
            sub: "need closure",
            tone: classifyMetric("open", t.openEsc),
          },
        ]}
      />
      <Section title="Recommended action">
        <Panel>
          <p className="so-lead">{t.action}</p>
        </Panel>
      </Section>
      <NextSteps
        items={[
          {
            page: "Health",
            title: "This team's health record",
            hint: "Escalations, root causes and SLA",
            to: "/health",
            search: merge({ workType: t.work_type, teamId: t.team_id }),
          },
          {
            page: "Workforce",
            title: "This team's quality detail",
            hint: "Is load turning into quality drift",
            to: "/workforce",
            search: merge({ workType: t.work_type, teamId: t.team_id }),
          },
          {
            page: "Capacity",
            title: `Back to ${name}`,
            hint: "The work-type outlook",
            to: "/capacity",
            search: merge({ workType: t.work_type, teamId: undefined }),
          },
        ]}
      />
    </>
  );
}
