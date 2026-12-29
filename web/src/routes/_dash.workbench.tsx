// Analyst Workbench — the audit surface.
//
// The five dashboards (Health / Patterns / Clusters / Workforce / Capacity) are
// the *decision surface*: curated views that tell leadership what to do next.
// This workbench is the *audit surface*: the same payload, exposed as raw,
// sortable, filterable tables so an analyst can check dashboard numbers against
// the rows behind them. One payload (useScaleData via DashProvider), one source.
import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  flexRender,
  createColumnHelper,
  type SortingState,
} from "@tanstack/react-table";
import { useDash } from "@/dashboards/app-context";
import { ArrowDown, ArrowUp, Download } from "lucide-react";
import { Chips, Empty, ICON, Loading, PageHead } from "@/dashboards/atoms";
// @ts-expect-error jsx
import { WORK_TYPE_LABELS } from "@/dashboards/data-utils.jsx";

export const Route = createFileRoute("/_dash/workbench")({
  head: () => ({
    meta: [
      { title: "Analyst Workbench · Scale Ops" },
      {
        name: "description",
        content:
          "Raw, filterable tables over the same payload the dashboards read — sort, filter, and export any collection for audit.",
      },
    ],
  }),
  component: Workbench,
});

// Each collection maps the cross-cutting filters (work_type / team / severity /
// status) onto its own column names; a filter is only shown where the column
// exists in that collection.
type CollectionDef = {
  id: string;
  label: string;
  desc: string;
  rows: (data: any) => any[];
  filterCols: Partial<Record<"work_type" | "team" | "severity" | "status", string>>;
};

const COLLECTIONS: CollectionDef[] = [
  {
    id: "teams",
    label: "Teams",
    desc: "One row per team",
    rows: (d) => d.teams ?? [],
    filterCols: { work_type: "work_type", team: "team_id" },
  },
  {
    id: "escalations",
    label: "Escalations",
    desc: "Raw escalation log",
    rows: (d) => d.escalations ?? [],
    filterCols: { work_type: "work_type", team: "team_id", severity: "severity", status: "status" },
  },
  {
    id: "patterns",
    label: "Patterns",
    desc: "Recurrence patterns",
    rows: (d) => d.patterns ?? [],
    filterCols: { work_type: "work_type", status: "recurrence_status" },
  },
  {
    id: "clusters",
    label: "Clusters",
    desc: "Semantic clusters",
    rows: (d) => d.clusters ?? [],
    filterCols: { work_type: "work_type", status: "recurrence_status" },
  },
  {
    id: "contributors",
    label: "Contributors",
    desc: "Workforce quality",
    rows: (d) => d.workforce?.contributors ?? [],
    filterCols: { work_type: "work_type", team: "team_id", status: "status" },
  },
  {
    id: "workTypeRollup",
    label: "Work types",
    desc: "Per-work-type rollup",
    rows: (d) => d.workTypeRollup ?? [],
    filterCols: { work_type: "work_type" },
  },
];

const FILTERS = [
  { key: "work_type", label: "All work types" },
  { key: "team", label: "All teams" },
  { key: "severity", label: "All severities" },
  { key: "status", label: "All statuses" },
] as const;

// Flatten a cell for display and CSV: arrays join, objects stringify.
function cellText(v: any): string {
  if (v == null) return "";
  if (Array.isArray(v)) return v.map(cellText).join("; ");
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function toCsv(rows: any[], keys: string[]): string {
  const esc = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const lines = [keys.map(esc).join(",")];
  for (const r of rows) lines.push(keys.map((k) => esc(cellText(r[k]))).join(","));
  return lines.join("\n");
}

function download(filename: string, mime: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const PAGE_SIZE = 25;

type FilterKey = (typeof FILTERS)[number]["key"];

function Workbench() {
  const { data, scenario, vintage } = useDash();
  const [collectionId, setCollectionId] = useState("teams");
  const [filters, setFilters] = useState<Record<string, string | undefined>>({});
  const [sorting, setSorting] = useState<SortingState>([]);

  const collection = COLLECTIONS.find((c) => c.id === collectionId)!;
  const allRows = useMemo(() => (data ? collection.rows(data) : []), [data, collection]);

  // Choices come from the rows on screen; a filter with nothing to choose is hidden.
  const options = useMemo(() => {
    const out: Partial<Record<FilterKey, string[]>> = {};
    for (const { key } of FILTERS) {
      const col = collection.filterCols[key];
      if (!col) continue;
      const vals = Array.from(new Set(allRows.map((r) => cellText(r[col])).filter(Boolean))).sort();
      if (vals.length > 1) out[key] = vals;
    }
    return out;
  }, [allRows, collection]);

  // A choice these rows don't offer (say, after a scenario switch) is ignored, so
  // rows are never dropped by a filter the user can't see.
  const applied = useMemo(() => {
    const out: Partial<Record<FilterKey, string>> = {};
    for (const { key } of FILTERS) {
      const want = filters[key];
      if (want && options[key]?.includes(want)) out[key] = want;
    }
    return out;
  }, [filters, options]);

  // Filter before the table so export sees exactly what the table shows.
  const filteredRows = useMemo(() => {
    return allRows.filter((r) =>
      FILTERS.every(
        ({ key }) => !applied[key] || cellText(r[collection.filterCols[key]!]) === applied[key],
      ),
    );
  }, [allRows, applied, collection]);

  const keys = useMemo(() => (allRows.length ? Object.keys(allRows[0]) : []), [allRows]);

  const columns = useMemo(() => {
    const helper = createColumnHelper<any>();
    return keys.map((k) =>
      helper.accessor((row) => row[k], {
        id: k,
        header: k,
        cell: (info) => cellText(info.getValue()),
        sortingFn: "basic",
      }),
    );
  }, [keys]);

  const table = useReactTable({
    data: filteredRows,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: PAGE_SIZE } },
  });

  if (!data) return <Loading />;

  // A vintage snapshot overrides the scenario, so name what is actually on screen.
  const source = vintage ?? scenario;
  const stamp = `${collection.id}-${source}`;

  const pageIndex = table.getState().pagination.pageIndex;
  const pageCount = table.getPageCount();

  return (
    <>
      <PageHead
        title="The rows behind the numbers"
        lede="Six collections, straight from the data the dashboards read. Sort them, filter them and export the rows you see."
      />

      <div className="so-filters">
        <Chips
          label="Collection"
          options={COLLECTIONS.map((c) => c.id)}
          value={collectionId}
          onChange={(id) => {
            setCollectionId(id);
            setFilters({});
            setSorting([]);
          }}
          getLabel={(id) => COLLECTIONS.find((c) => c.id === id)!.label}
          getCount={(id) => COLLECTIONS.find((c) => c.id === id)!.rows(data).length}
        />

        {/* cross-cutting filters, rendered only where the collection has the column */}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          {FILTERS.map(
            ({ key, label }) =>
              options[key] && (
                <select
                  key={key}
                  aria-label={label.replace("All ", "Filter by ")}
                  data-on={!!applied[key]}
                  value={applied[key] ?? ""}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, [key]: e.target.value || undefined }))
                  }
                >
                  <option value="">{label}</option>
                  {options[key]!.map((v) => (
                    <option key={v} value={v}>
                      {key === "work_type" ? WORK_TYPE_LABELS[v] || v : v}
                    </option>
                  ))}
                </select>
              ),
          )}
          <span className="so-meta" aria-live="polite">
            {filteredRows.length.toLocaleString("en-US")} of{" "}
            {allRows.length.toLocaleString("en-US")} rows
          </span>
          <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
            <button
              type="button"
              className="so-btn"
              disabled={!filteredRows.length}
              onClick={() => download(`${stamp}.csv`, "text/csv", toCsv(filteredRows, keys))}
            >
              <Download {...ICON} />
              CSV
            </button>
            <button
              type="button"
              className="so-btn"
              disabled={!filteredRows.length}
              onClick={() =>
                download(`${stamp}.json`, "application/json", JSON.stringify(filteredRows, null, 2))
              }
            >
              <Download {...ICON} />
              JSON
            </button>
          </div>
        </div>
      </div>

      {allRows.length === 0 ? (
        <Empty title="No rows in this collection">
          The {source} data has no {collection.label.toLowerCase()}.
        </Empty>
      ) : (
        <div className="so-panel so-table">
          <div
            className="so-audit"
            tabIndex={0}
            role="region"
            aria-label={`${collection.label}: ${collection.desc}`}
          >
            <table>
              <thead>
                {table.getHeaderGroups().map((hg) => (
                  <tr key={hg.id}>
                    {hg.headers.map((h) => {
                      const dir = h.column.getIsSorted();
                      return (
                        <th
                          key={h.id}
                          aria-sort={
                            dir === "asc" ? "ascending" : dir === "desc" ? "descending" : undefined
                          }
                        >
                          <button type="button" onClick={h.column.getToggleSortingHandler()}>
                            {flexRender(h.column.columnDef.header, h.getContext())}
                            {dir === "asc" ? (
                              <ArrowUp {...ICON} size={12} />
                            ) : dir === "desc" ? (
                              <ArrowDown {...ICON} size={12} />
                            ) : null}
                          </button>
                        </th>
                      );
                    })}
                  </tr>
                ))}
              </thead>
              <tbody>
                {table.getRowModel().rows.map((row) => (
                  <tr key={row.id}>
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pageCount > 1 && (
            <div className="so-pager">
              <span className="so-meta">
                Page {pageIndex + 1} of {pageCount}
              </span>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  className="so-btn"
                  disabled={!table.getCanPreviousPage()}
                  onClick={() => table.previousPage()}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="so-btn"
                  disabled={!table.getCanNextPage()}
                  onClick={() => table.nextPage()}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
