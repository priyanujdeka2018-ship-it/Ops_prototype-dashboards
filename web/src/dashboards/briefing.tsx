// Weekly briefing: one set of facts, rendered on screen and as Markdown.
import { useState } from "react";
import { Copy, Download } from "lucide-react";
import { CloseButton, Dialog, ICON } from "./atoms";
// @ts-expect-error jsx module
import { ROOT_CAUSE_LABELS, WORK_TYPE_LABELS, ROOT_CAUSE_DECISION, fmt } from "./data-utils.jsx";

function briefing(d: any) {
  const k = d.kpis;
  const decision = (p: any) =>
    ROOT_CAUSE_DECISION[p.root_cause] || "Assign owner + prevention plan";
  const top = d.patterns.slice(0, 3);
  return {
    title: `${d.region}, week of ${d.weekStart} to ${fmt.date(d.refDate)}`,
    headline: `Region SLA is ${fmt.pct(k.sla_adherence)} and 7-day CSAT is ${fmt.dec(k.csat_7d, 2)}. ${d.totals.escalations} escalations this period, ${d.totals.open} still open and ${d.totals.sev1} at sev 1.`,
    patterns: top.map((p: any) => ({
      name: `${ROOT_CAUSE_LABELS[p.root_cause]} in ${WORK_TYPE_LABELS[p.work_type]}`,
      facts: `${p.recurrence_status}. ${p.escalation_count} escalations, ${p.open_count} open, ${p.sev1_count} at sev 1.`,
    })),
    themes: Object.entries(d.rootCauseCounts as Record<string, number>)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([key, v]) => `${ROOT_CAUSE_LABELS[key] || key} (${v})`)
      .join(", "),
    decisions: top.map((p: any) => `${WORK_TYPE_LABELS[p.work_type]}: ${decision(p)}`),
  };
}

function toMarkdown(b: ReturnType<typeof briefing>) {
  return [
    `# Weekly ops briefing: ${b.title}`,
    "",
    "## Headline",
    "",
    b.headline,
    "",
    "## Top patterns",
    "",
    ...b.patterns.map((p: any, i: number) => `${i + 1}. **${p.name}.** ${p.facts}`),
    "",
    "## Recurring themes",
    "",
    b.themes,
    "",
    "## Decisions this week",
    "",
    ...b.decisions.map((x: string) => `- ${x}`),
    "",
  ].join("\n");
}

export function BriefingDialog({
  data,
  open,
  onClose,
}: {
  data: any;
  open: boolean;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");
  if (!data) return null;
  const b = briefing(data);

  const download = () => {
    const url = URL.createObjectURL(new Blob([toMarkdown(b)], { type: "text/markdown" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `ops-briefing-${data.region.toLowerCase()}-${data.refDate}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const copy = () => {
    Promise.resolve()
      .then(() => navigator.clipboard.writeText(toMarkdown(b)))
      .then(
        () => setCopied("done"),
        () => setCopied("failed"),
      );
    setTimeout(() => setCopied("idle"), 2500);
  };

  return (
    <Dialog open={open} onClose={onClose} label="Weekly briefing" className="so-dialog">
      <div className="so-brief">
        <header>
          <div>
            <span className="so-meta">Weekly ops briefing</span>
            <h2>{b.title}</h2>
          </div>
          <CloseButton onClick={onClose} />
        </header>
        <section>
          <h3>Headline</h3>
          <p>{b.headline}</p>
        </section>
        <section>
          <h3>Top patterns</h3>
          <ol>
            {b.patterns.map((p: any) => (
              <li key={p.name}>
                <strong>{p.name}</strong>
                {p.facts}
              </li>
            ))}
          </ol>
        </section>
        <section>
          <h3>Recurring themes</h3>
          <p>{b.themes}</p>
        </section>
        <section>
          <h3>Decisions this week</h3>
          <ul>
            {b.decisions.map((x: string) => (
              <li key={x} style={{ marginTop: 4 }}>
                {x}
              </li>
            ))}
          </ul>
        </section>
        <footer>
          <button type="button" className="so-btn so-btn-primary" onClick={download}>
            <Download {...ICON} />
            Download Markdown
          </button>
          <button type="button" className="so-btn" onClick={copy} aria-live="polite">
            <Copy {...ICON} />
            {copied === "done"
              ? "Copied"
              : copied === "failed"
                ? "Copy was blocked"
                : "Copy to share"}
          </button>
        </footer>
      </div>
    </Dialog>
  );
}
