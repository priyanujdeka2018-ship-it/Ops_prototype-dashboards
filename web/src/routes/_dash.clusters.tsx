// Semantic Clusters: escalations grouped by how teams describe them, read from
// the clusters the Python pipeline emits (TF-IDF + cosine similarity).
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useDash } from "@/dashboards/app-context";
import {
  Decision,
  Defs,
  Empty,
  ICON,
  Loading,
  NextSteps,
  PageHead,
  Panel,
  RecurrenceStatus,
  merge,
} from "@/dashboards/atoms";
import {
  WORK_TYPE_LABELS,
  ROOT_CAUSE_LABELS,
  ROOT_CAUSE_FIX,
  ROOT_CAUSE_DECISION,
  // @ts-expect-error jsx
} from "@/dashboards/data-utils.jsx";

export const Route = createFileRoute("/_dash/clusters")({
  head: () => ({
    meta: [
      { title: "Semantic Clusters · Scale Ops" },
      {
        name: "description",
        content:
          "TF-IDF + cosine clusters that catch repeat themes across different root-cause labels.",
      },
    ],
  }),
  component: Clusters,
});

function Clusters() {
  const { data } = useDash();
  if (!data) return <Loading />;
  const all = data.clusters ?? [];
  const clusters = all.slice(0, 6); // ranked by risk score in the pipeline

  return (
    <>
      <PageHead
        title="One breakdown, described by different teams"
        wide
        lede={
          <>
            Escalations are grouped by the words teams use (TF-IDF and cosine similarity), so one
            breakdown reads as one theme even when it spans work types.
            {all.length > clusters.length &&
              ` These are the ${clusters.length} highest-risk of ${all.length} themes; the rest are in the Workbench.`}
          </>
        }
      />
      {clusters.length === 0 ? (
        <Empty title="No clusters in this scenario">
          Escalation summaries are too different from each other to form a theme.
        </Empty>
      ) : (
        <div className="so-cards">
          {clusters.map((c: any) => (
            <ClusterCard key={c.cluster_id} c={c} patterns={data.patterns} />
          ))}
        </div>
      )}
      <NextSteps
        items={[
          {
            page: "Patterns",
            title: "Back to the ranked detector",
            hint: "All patterns, scored and filterable",
            to: "/patterns",
            search: merge({ patternId: undefined }),
          },
          {
            page: "Workbench",
            title: "Audit the raw cluster rows",
            hint: "Every cluster, sortable and exportable",
            to: "/workbench",
          },
        ]}
      />
    </>
  );
}

function ClusterCard({ c, patterns }: any) {
  const fix = ROOT_CAUSE_FIX[c.root_cause] || {
    fix: "Manager review",
    owner: "Regional ops",
    metric: "Escalation count",
  };
  const pattern = patterns.find(
    (p: any) => p.root_cause === c.root_cause && p.work_type === c.work_type,
  );
  const more = c.work_types.length - 1;
  return (
    <Panel
      title={
        <>
          {ROOT_CAUSE_LABELS[c.root_cause]} in {WORK_TYPE_LABELS[c.work_type]}
          {more > 0 && <span className="so-3"> and {more} more</span>}
        </>
      }
      aside={<RecurrenceStatus status={c.recurrence_status} />}
    >
      <div className="so-stack" style={{ gap: 16 }}>
        <p className="so-2">
          {c.incident_count} incidents, {c.open_count} open, {c.sev1_count} at sev 1 and{" "}
          {c.sev2_count} at sev 2, across {c.team_count} teams and {c.segment_count} segments
          {c.cluster_kind === "watchlist_pair" && ". On the watchlist"}
        </p>
        {c.sample_summaries[0] && (
          <blockquote className="so-quote">&ldquo;{c.sample_summaries[0]}&rdquo;</blockquote>
        )}
        <Defs
          items={[
            ["Fix", fix.fix],
            ["Owner", fix.owner],
            ["Watch", fix.metric],
          ]}
        />
        <Decision>{ROOT_CAUSE_DECISION[c.root_cause] || "Assign owner + prevention plan"}</Decision>
        <div className="so-panel-head" style={{ margin: 0, alignItems: "center" }}>
          <Link
            to="/patterns"
            search={merge({ patternId: pattern?.pattern_id })}
            className="so-more"
          >
            Open related pattern
            <ArrowRight {...ICON} />
          </Link>
          <span className="so-meta so-mono">{c.cluster_id}</span>
        </div>
      </div>
    </Panel>
  );
}
