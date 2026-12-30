// Workforce Quality: 3-level progressive disclosure, reading the Python-emitted
// data.workforce (no client derivation).
// L1: region · L2 (?workType=X): work-type teams · L3 (?teamId=Y): team detail
import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useDash } from "@/dashboards/app-context";
import {
  Chips,
  CoachingCard,
  Decision,
  Drivers,
  Empty,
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
  merge,
  riskTone,
  toneClass,
} from "@/dashboards/atoms";
// @ts-expect-error jsx
import { WORK_TYPE_LABELS, TARGETS, classifyMetric, fmt } from "@/dashboards/data-utils.jsx";

export const Route = createFileRoute("/_dash/workforce")({
  head: () => ({
    meta: [
      { title: "Workforce Quality · Scale Ops" },
      {
        name: "description",
        content: "Per-team quality risk for coaching and calibration, not punitive ranking.",
      },
    ],
  }),
  component: Workforce,
});

function Workforce() {
  const { data } = useDash();
  const { workType, teamId } = Route.useSearch() as any;
  if (!data) return <Loading />;
  const q = data.workforce;
  if (teamId) return <TeamLevel key={teamId} q={q} teamId={teamId} />;
  if (workType) return <WorkTypeLevel data={data} q={q} workType={workType} />;
  return <Overview q={q} />;
}

const shortTeam = (id: string) => id.replace("TEAM_APAC_", "");
const HOME = {
  label: "Workforce",
  to: "/workforce",
  search: merge({ workType: undefined, teamId: undefined, contributorId: undefined }),
};
const signed = (v: number) => `${v > 0 ? "+" : ""}${v}`;
const over = (v: number, warn: number, bad = Infinity) =>
  v > bad ? "bad" : v > warn ? "warn" : "good";

// ─── L1 · Region ────────────────────────────────────────────────────────────
function Overview({ q }: any) {
  const r = q.region;
  const maxScore = Math.max(...q.byWorkType.map((w: any) => w.avgScore), 1);
  const queue = q.teams.filter((t: any) => t.risk_band !== "Insufficient").slice(0, 6);
  return (
    <>
      <PageHead
        title="Teams that need coaching or calibration"
        wide
        lede="Gold-task fails, reviewer overrides, rework and drift become support actions before they reach a customer. The queue drives coaching, calibration and staffing, never individual ranking or punishment."
      />
      <Stats
        items={[
          {
            label: "Average quality",
            value: fmt.dec(r.avgQuality, 1),
            target: String(TARGETS.quality),
            tone: classifyMetric("quality", r.avgQuality),
          },
          {
            label: "Teams at high risk",
            value: r.highRiskTeams,
            sub: `of ${r.teamCount} teams`,
            tone: over(r.highRiskTeams, 0, 2),
          },
          {
            label: "Contributors flagged",
            value: r.flaggedContributors,
            sub: `${r.highRiskContributors} at high risk`,
            tone: r.highRiskContributors > 6 ? "bad" : r.flaggedContributors ? "warn" : "good",
          },
          {
            label: "Rework rate",
            value: fmt.pct(r.reworkRate),
            sub: "of completed work",
            tone: r.reworkRate < 4 ? "good" : r.reworkRate < 7 ? "warn" : "bad",
          },
        ]}
      />
      <Section title="This week's coaching queue" lede="Highest quality risk first">
        <Table
          label="Coaching queue"
          first="Team"
          cols={[
            { label: "Main driver", w: "minmax(0, 1.4fr)", low: true },
            { label: "Work type", w: "minmax(0, 1fr)", low: true },
            { label: "Risk", w: "64px" },
            { label: "Score", w: "48px", right: true },
          ]}
          rows={queue.map((t: any) => ({
            key: t.team_id,
            to: "/workforce",
            search: merge({ workType: t.work_type, teamId: t.team_id }),
            name: t.name,
            sub: <span className="so-mono">{shortTeam(t.team_id)}</span>,
            cells: [
              <span className="so-2">{t.drivers[0] ?? "None"}</span>,
              <span className="so-2">{WORK_TYPE_LABELS[t.work_type]}</span>,
              <RiskLevel level={t.risk_band} />,
              t.risk_score,
            ],
          }))}
        />
      </Section>
      <Section title="Quality risk by work type">
        <Table
          label="Quality risk by work type"
          first="Work type"
          cols={[
            { label: "Risk index", w: "minmax(0, 1.2fr)", low: true },
            { label: "Quality", w: "72px", right: true },
            { label: "Risk", w: "64px" },
          ]}
          rows={q.byWorkType.map((w: any) => ({
            key: w.work_type,
            to: "/workforce",
            search: merge({ workType: w.work_type, teamId: undefined, contributorId: undefined }),
            name: WORK_TYPE_LABELS[w.work_type],
            sub: `${w.teamsAtRisk} ${w.teamsAtRisk === 1 ? "team" : "teams"} at risk, ${w.flagged} contributors flagged`,
            cells: [
              <span
                style={{
                  display: "grid",
                  gridTemplateColumns: "minmax(0, 1fr) 40px",
                  gap: 12,
                  alignItems: "center",
                }}
              >
                <Meter value={w.avgScore} max={maxScore} tone={riskTone(w.riskLevel)} />
                {w.avgScore}
              </span>,
              <Reading tone={classifyMetric("quality", w.avgQuality)}>
                {fmt.dec(w.avgQuality, 1)}
              </Reading>,
              <RiskLevel level={w.riskLevel} />,
            ],
          }))}
        />
      </Section>
      <NextSteps
        items={[
          {
            page: "Health",
            title: "Health across the region",
            hint: "Where the breakdowns are surfacing",
            to: "/health",
          },
          {
            page: "Capacity",
            title: "Capacity feeding quality risk",
            hint: "When heads are stretched, quality slips first",
            to: "/capacity",
          },
        ]}
      />
    </>
  );
}

// ─── L2 · Work type ─────────────────────────────────────────────────────────
function WorkTypeLevel({ data, q, workType }: any) {
  const navigate = useNavigate();
  const teams = q.teams.filter((t: any) => t.work_type === workType);
  const flagged = q.contributors.filter((c: any) => c.work_type === workType);
  const name = WORK_TYPE_LABELS[workType];
  if (!name) return <Empty title="Work type not found" />;
  const n = "minmax(64px, 0.6fr)";
  return (
    <>
      <PageHead
        crumbs={[HOME, { label: name }]}
        title={`${name} quality, team by team`}
        wide
        lede="Quality against target, drift since last period, gold-task fails and rework: the signals that say where the next calibration session goes."
        aside={
          <Chips
            label="Work type"
            options={data.workTypeRollup.map((r: any) => r.work_type)}
            value={workType}
            getLabel={(o) => WORK_TYPE_LABELS[o]}
            onChange={(v) =>
              navigate({ to: "/workforce", search: merge({ workType: v, teamId: undefined }) })
            }
          />
        }
      />
      <Table
        label={`${name} teams`}
        first="Team"
        empty="No teams in this work type"
        cols={[
          { label: "Quality", w: n, right: true },
          { label: "Drift", w: n, right: true, low: true },
          { label: "Gold fails", w: n, right: true, low: true },
          { label: "Rework", w: n, right: true, low: true },
          { label: "Risk", w: "96px" },
          { label: "Score", w: "48px", right: true, low: true },
        ]}
        rows={teams.map((t: any) => ({
          key: t.team_id,
          to: "/workforce",
          search: merge({ workType, teamId: t.team_id }),
          name: t.name,
          sub: (
            <>
              <span className="so-mono">{shortTeam(t.team_id)}</span>, {t.contributors} heads
            </>
          ),
          cells: [
            <Reading tone={classifyMetric("quality", t.quality)}>{fmt.dec(t.quality, 1)}</Reading>,
            <Reading tone={t.drift < 0 ? "bad" : undefined}>{signed(t.drift)}</Reading>,
            <Reading tone={over(t.goldFail, 10, 18)}>{t.goldFail}%</Reading>,
            <Reading tone={over(t.rework, 10)}>{t.rework}%</Reading>,
            <RiskLevel level={t.risk_band} />,
            t.risk_score,
          ],
        }))}
      />
      {flagged.length > 0 && (
        <Section
          title="Contributors flagged for support"
          lede={flagged.length > 6 ? `Highest 6 of ${flagged.length}` : undefined}
        >
          <div className="so-cards so-cards-sm">
            {flagged.slice(0, 6).map((c: any) => (
              <CoachingCard key={c.contributor_id} c={c} />
            ))}
          </div>
        </Section>
      )}
      <NextSteps
        items={[
          {
            page: "Health",
            title: "See the health board",
            hint: `SLA, CSAT and escalations for ${name}`,
            to: "/health",
            search: merge({ workType, teamId: undefined }),
          },
          {
            page: "Capacity",
            title: "Is capacity straining quality",
            hint: "When heads are stretched, quality slips first",
            to: "/capacity",
            search: merge({ workType, teamId: undefined }),
          },
        ]}
      />
    </>
  );
}

// ─── L3 · Team ──────────────────────────────────────────────────────────────
function TeamLevel({ q, teamId }: any) {
  const [all, setAll] = useState(false);
  const t = q.teams.find((x: any) => x.team_id === teamId);
  if (!t) return <Empty title="Team not found" />;
  const flagged = q.contributors.filter((c: any) => c.team_id === t.team_id);
  const name = WORK_TYPE_LABELS[t.work_type];
  return (
    <>
      <PageHead
        crumbs={[
          HOME,
          {
            label: name,
            to: "/workforce",
            search: merge({ workType: t.work_type, teamId: undefined }),
          },
          { label: shortTeam(t.team_id) },
        ]}
        title={`${t.name}'s team`}
        lede={`Quality is ${t.quality}, ${t.drift < 0 ? `down ${Math.abs(t.drift)} pt` : `up ${t.drift} pt`} since last period. ${t.contributors} contributors, ${t.lowTenure}% of them low-tenure.`}
        aside={<RiskLevel level={t.risk_band} suffix=" quality risk" />}
      />
      <Stats
        items={[
          {
            label: "Quality",
            value: fmt.dec(t.quality, 1),
            target: String(TARGETS.quality),
            tone: classifyMetric("quality", t.quality),
          },
          {
            label: "Drift",
            value: signed(t.drift),
            sub: "since last period",
            tone: t.drift < 0 ? "bad" : "good",
          },
          {
            label: "Gold fails",
            value: `${t.goldFail}%`,
            sub: "of gold tasks",
            tone: over(t.goldFail, 10, 18),
          },
          {
            label: "Overrides",
            value: `${t.override}%`,
            sub: "by reviewers",
            tone: over(t.override, 8, 16),
          },
          {
            label: "Peer agreement",
            value: `${t.peerAgree}%`,
            sub: "between reviewers",
            tone: t.peerAgree < 75 ? "bad" : t.peerAgree < 85 ? "warn" : "good",
          },
          {
            label: "Rework",
            value: `${t.rework}%`,
            sub: "of completed work",
            tone: over(t.rework, 10),
          },
        ]}
      />
      <div className="so-section so-split so-split-even">
        <Panel
          title="Why this team is flagged"
          aside={
            <span>
              <span className="so-meta">Risk score </span>
              <span className={toneClass(riskTone(t.risk_band))}>{t.risk_score}</span>
            </span>
          }
        >
          <Drivers drivers={t.drivers} />
        </Panel>
        <Panel title="Recommended action">
          <p className="so-lead">{t.action}</p>
        </Panel>
      </div>
      <Section
        title="Contributors flagged for support"
        lede={flagged.length > 6 && !all ? `Highest 6 of ${flagged.length}` : undefined}
      >
        {flagged.length === 0 ? (
          <Empty title="No one meets the support threshold">
            The risk here is structural: calibrate the team, not an individual.
          </Empty>
        ) : (
          <div className="so-cards so-cards-sm">
            {(all ? flagged : flagged.slice(0, 6)).map((c: any) => (
              <CoachingCard key={c.contributor_id} c={c} />
            ))}
          </div>
        )}
        {flagged.length > 6 && (
          <button
            type="button"
            className="so-btn"
            style={{ marginTop: 16 }}
            aria-expanded={all}
            onClick={() => setAll(!all)}
          >
            {all ? "Show the highest 6" : `Show all ${flagged.length} contributors`}
          </button>
        )}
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
            page: "Capacity",
            title: "This team's capacity load",
            hint: "Is the team simply over capacity",
            to: "/capacity",
            search: merge({ workType: t.work_type, teamId: t.team_id }),
          },
          {
            page: "Workforce",
            title: `Back to ${name}`,
            hint: "The work-type comparison",
            to: "/workforce",
            search: merge({ workType: t.work_type, teamId: undefined }),
          },
        ]}
      />
    </>
  );
}
