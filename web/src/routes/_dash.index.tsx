// Home: headline readings with their weekly chart, leadership attention (read
// from data.leadership, emitted by the Python pipeline), and the five modules.
// Each alert threads into the relevant module's deep level via its target.
import { createFileRoute } from "@tanstack/react-router";
import { useDash } from "@/dashboards/app-context";
import { FOCUS_KEYS } from "@/dashboards/nav";
import { Empty, Loading, PageHead, Section, Table, toneClass, type Tone } from "@/dashboards/atoms";
import { KpiBoard, type Kpi } from "@/dashboards/kpi-board";
// @ts-expect-error jsx
import { fmt, classifyMetric, TARGETS, WORK_TYPE_LABELS } from "@/dashboards/data-utils.jsx";

export const Route = createFileRoute("/_dash/")({
  head: () => ({
    meta: [
      { title: "Scale Ops · Regional Command Center" },
      {
        name: "description",
        content:
          "One operating view across SLA, CSAT, escalations, workforce quality, and capacity for a regional operations leader.",
      },
    ],
  }),
  component: Home,
});

/** The Monday-start weeks the pipeline's trend series cover, ending at the reference week. */
function trendWeeks(refDate: string, count: number): string[] {
  const end = new Date(refDate);
  end.setUTCDate(end.getUTCDate() - ((end.getUTCDay() + 6) % 7));
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(end);
    d.setUTCDate(d.getUTCDate() - 7 * (count - 1 - i));
    return d.toISOString().slice(0, 10);
  });
}

const isBreaching = (w: any) =>
  classifyMetric("sla", w.sla) === "bad" ||
  classifyMetric("quality", w.quality) === "bad" ||
  w.sev1 > 2;

function Home() {
  const { data } = useDash();
  if (!data) return <Loading />;
  const d = data,
    k = d.kpis,
    region = d.capacity.region;

  const breaching = d.workTypeRollup.filter(isBreaching);
  const worst = [...breaching].sort((a: any, b: any) => a.sla - b.sla)[0];
  const title =
    breaching.length === 0
      ? "Every work type is inside its limits"
      : `${breaching.length === d.workTypeRollup.length ? "All" : `${breaching.length} of`} ${d.workTypeRollup.length} work types are in breach, led by ${WORK_TYPE_LABELS[worst.work_type]}`;

  const weeks = trendWeeks(d.refDate, d.kpiTrends.sla.length);
  const series = (values: number[]) => values.map((value, i) => ({ week: weeks[i], value }));
  const escByWeek = new Map(d.weeklyTrend.map((w: any) => [w.week, w.count]));
  const points = (digits: number) => (v: number) => `${v.toFixed(digits)} pt`;
  const kpis: Kpi[] = [
    {
      id: "sla",
      label: "SLA adherence",
      value: fmt.pct(k.sla_adherence),
      tone: classifyMetric("sla", k.sla_adherence),
      target: TARGETS.sla,
      covers: "the whole period",
      weeks: series(d.kpiTrends.sla),
      format: fmt.pct,
      delta: points(1),
      classify: (v) => classifyMetric("sla", v),
      max: 100,
    },
    {
      id: "csat",
      label: "CSAT, 7 days",
      value: fmt.dec(k.csat_7d, 2),
      tone: classifyMetric("csat", k.csat_7d),
      target: TARGETS.csat,
      covers: "the last 7 days",
      weeks: series(d.kpiTrends.csat),
      format: (v) => fmt.dec(v, 2),
      delta: (v) => v.toFixed(2),
      classify: (v) => classifyMetric("csat", v),
      max: 5,
    },
    {
      id: "backlog",
      label: "Backlog",
      value: fmt.num(k.backlog),
      sub: `${region.agedShare}% aged over 72h`,
      tone: k.aged_backlog_72h > 800 ? "bad" : k.aged_backlog_72h > 250 ? "warn" : "good",
      weeks: series(d.kpiTrends.backlog),
      format: fmt.num,
      delta: fmt.num,
    },
    {
      id: "escalations",
      label: "Escalations",
      value: fmt.num(d.totals.escalations),
      sub: `${d.totals.open} open, ${d.totals.sev1} sev 1`,
      tone: d.totals.sev1 > 20 ? "bad" : d.totals.sev1 > 8 ? "warn" : "good",
      covers: "the whole period",
      weeks: weeks.map((week) => ({ week, value: Number(escByWeek.get(week) ?? 0) })),
      format: fmt.num,
      delta: fmt.num,
    },
    {
      id: "quality",
      label: "Average quality",
      value: fmt.dec(k.avg_quality, 1),
      tone: classifyMetric("quality", k.avg_quality),
      target: TARGETS.quality,
      covers: "the whole period",
      weeks: series(d.kpiTrends.quality),
      format: (v) => fmt.dec(v, 1),
      delta: points(1),
      classify: (v) => classifyMetric("quality", v),
      max: 100,
    },
  ];

  const highPatterns = d.patterns.filter((p: any) => p.risk_level === "High").length;
  const liveThemes = (d.clusters ?? []).filter(
    (c: any) => c.recurrence_status === "Accelerating" || c.recurrence_status === "Recurring",
  ).length;
  const qualityTeams = d.workforce.region.highRiskTeams;
  const level = (n: number, bad: number): Tone => (n > bad ? "bad" : n ? "warn" : "good");
  const modules: { to: string; name: string; body: string; n: number; unit: string; tone: Tone }[] =
    [
      {
        to: "/health",
        name: "Health",
        n: breaching.length,
        unit: "work types in breach",
        tone: level(breaching.length, 0),
        body: "SLA, CSAT, quality and escalation pressure for every work type and team",
      },
      {
        to: "/patterns",
        name: "Patterns",
        n: highPatterns,
        unit: "high-risk patterns",
        tone: level(highPatterns, 0),
        body: "Breakdowns that recur, scored, ranked and turned into fixes",
      },
      {
        to: "/clusters",
        name: "Clusters",
        n: liveThemes,
        unit: "live themes",
        tone: level(liveThemes, Infinity),
        body: "The same breakdown, even when teams describe it differently",
      },
      {
        to: "/workforce",
        name: "Workforce",
        n: qualityTeams,
        unit: "teams at quality risk",
        tone: level(qualityTeams, 2),
        body: "Where quality is drifting, and who needs coaching or calibration",
      },
      {
        to: "/capacity",
        name: "Capacity",
        n: region.atRisk,
        unit: "work types at SLA risk",
        tone: level(region.atRisk, 2),
        body: "Next week's SLA forecast, staffing gaps and where to rebalance",
      },
    ];
  // Moving to a module starts it at the top level, on the same data.
  const unfocused = (focus: Record<string, unknown> = {}) =>
    ((prev: any) => {
      const next = { ...prev, status: undefined, risk: undefined, who: undefined };
      for (const key of FOCUS_KEYS) next[key] = undefined;
      return { ...next, ...focus };
    }) as any;

  const alerts = d.leadership.alerts;
  const alertLabel: Record<string, string> = {
    pattern: "Pattern",
    capacity: "Capacity",
    quality: "Quality",
  };

  return (
    <>
      <PageHead title={title} wide />
      <KpiBoard kpis={kpis} refDate={d.refDate} />

      <Section title="Needs attention this week" lede={d.leadership.headline.replace(/\.$/, "")}>
        {alerts.length === 0 ? (
          <Empty title="No leadership alerts this period" />
        ) : (
          <Table
            label="Leadership alerts"
            first="Alert"
            cols={[{ label: "From", w: "minmax(0, 0.4fr)", low: true }]}
            rows={alerts.map((a: any) => ({
              key: a.title,
              to: `/${a.target.section}`,
              search: unfocused(a.target.focus),
              name: a.title,
              sub: a.body.replace(/\.$/, ""),
              cells: [<span className="so-2">{alertLabel[a.kind] ?? a.kind}</span>],
            }))}
          />
        )}
      </Section>

      <Section title="Modules">
        <Table
          label="Modules"
          first="Module"
          cols={[{ label: "Now", w: "minmax(120px, 0.6fr)" }]}
          rows={modules.map((m) => ({
            key: m.to,
            to: m.to,
            search: unfocused(),
            name: m.name,
            sub: m.body,
            cells: [
              <span>
                <span className={`so-name ${toneClass(m.tone)}`}>{m.n}</span>
                <span className="so-meta">{m.unit}</span>
              </span>,
            ],
          }))}
        />
      </Section>
    </>
  );
}
