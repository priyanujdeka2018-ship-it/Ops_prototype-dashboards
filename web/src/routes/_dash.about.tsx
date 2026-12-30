// About — audience-aware framing for the interview. Each role gets a lens
// showing what they'd open first, which KPIs they care about, and how AI
// would land in a production version.
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { ArrowRight } from "lucide-react";
import { Chips, ICON, PageHead, Panel, Section } from "@/dashboards/atoms";
// @ts-expect-error jsx
import { AUDIENCE_LENS } from "@/dashboards/data-utils.jsx";

const search = z.object({
  who: fallback(z.string(), "regional_ops_lead").default("regional_ops_lead"),
});

export const Route = createFileRoute("/_dash/about")({
  validateSearch: zodValidator(search),
  head: () => ({
    meta: [
      { title: "About · Scale Ops Command Center" },
      {
        name: "description",
        content:
          "Why this dashboard exists, how each role would use it, and what changes for a production deployment.",
      },
    ],
  }),
  component: About,
});

const PAGE_NAMES: Record<string, string> = {
  "/health": "Health",
  "/patterns": "Patterns",
  "/clusters": "Clusters",
  "/workforce": "Workforce",
  "/capacity": "Capacity",
  "/about": "About",
};

const NOTES = [
  {
    t: "Data pipeline",
    b: "The Python pipeline in the repo generates the JSON snapshots. In production, a nightly Airflow DAG would write to object storage with a cached read at the edge, and forecast jobs would run with confidence bands and quality gates.",
  },
  {
    t: "Auth and permissions",
    b: "This prototype is single-tenant. Production needs SSO and role-based scopes, so a quality lead sees only their region's teams and a workforce planner only their work types.",
  },
  {
    t: "AI scope",
    b: "Embedding-based clustering of escalation summaries and an LLM-drafted weekly briefing. Risk scores, thresholds and recommendations stay deterministic, with an audit trail on every AI-generated artifact.",
  },
  {
    t: "Performance",
    b: "Static JSON keeps this prototype instant. Production would use server functions per module, a query cache and preloading on hover.",
  },
  {
    t: "Extensibility",
    b: "New modules slot in as routes under the same shell. Accent, density and scenario are search params, so any deep link carries its presentation.",
  },
  {
    t: "Failure modes",
    b: "If a snapshot is missing, fall back to the last known one. If an AI summary fails, show the deterministic table. If a threshold is breached during an incident, escalate through the same briefing channel.",
  },
];

function About() {
  const { who } = Route.useSearch();
  const navigate = useNavigate({ from: "/about" });
  const active = AUDIENCE_LENS.find((a: any) => a.id === who) || AUDIENCE_LENS[0];

  return (
    <>
      <PageHead
        wide
        title="How each role would use this on a Monday morning"
        lede="This is a prototype of a regional ops command center. Pick a role to see where they would start, and how AI supports the job without making decisions for them."
        aside={
          <Chips
            label="Role"
            options={AUDIENCE_LENS.map((a: any) => a.id)}
            value={active.id}
            getLabel={(id) => AUDIENCE_LENS.find((a: any) => a.id === id).title}
            onChange={(id) => navigate({ search: ((prev: any) => ({ ...prev, who: id })) as any })}
          />
        }
      />

      <div className="so-split">
        <Panel title={active.title}>
          <p className="so-lead">{active.blurb.replace(/\.$/, "")}</p>
          <h3 className="so-h3" style={{ margin: "24px 0 8px" }}>
            Where AI helps
          </h3>
          <p className="so-2">{active.ai_leverage}</p>
          <h3 className="so-h3" style={{ margin: "24px 0 8px" }}>
            Where decisions stay human
          </h3>
          <ul className="so-2 so-stack" style={{ gap: 4 }}>
            <li>Risk scoring is deterministic, explainable and reversible</li>
            <li>The LLM only summarizes, clusters and drafts the briefing</li>
            <li>Every recommendation names an owner and a metric to watch</li>
            <li>Nothing fires on its own: a manager opens, reviews and approves</li>
          </ul>
        </Panel>
        <Panel title="First pages to open">
          <ul>
            {active.opens.map((to: string) => (
              <li key={to}>
                <Link to={to as any} search={((prev: any) => prev) as any} className="so-more">
                  {PAGE_NAMES[to] ?? to}
                  <ArrowRight {...ICON} />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Section title="What changes for a live deployment">
        <div className="so-panel so-pad">
          <dl className="so-notes">
            {NOTES.map((n) => (
              <div key={n.t}>
                <dt>{n.t}</dt>
                <dd>{n.b}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Section>
    </>
  );
}
