import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, Search } from "lucide-react";
import { exportCsv } from "@/lib/exportCsv";

const PAGE_SIZE = 20;

const compare = (a, b) => {
  // Empty values always go last
  if (a === null || a === undefined || a === "") return 1;
  if (b === null || b === undefined || b === "") return -1;
  return typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b), "en-GB");
};

export function Badge({ map, value }) {
  const s = map[value];
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${s?.badge || "border-slate-200 bg-slate-100 text-slate-700"}`}>
      {s?.short || s?.label || value}
    </span>
  );
}

export function Pager({ page, pages, onChange }) {
  if (pages <= 1) return null;
  const button = "flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40";
  return (
    <div className="flex items-center justify-end gap-3 border-t border-slate-100 p-4 text-sm text-slate-600">
      Page {page} of {pages}
      <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onChange(page - 1)} className={button}><ChevronLeft size={16} /></button>
      <button type="button" aria-label="Next page" disabled={page >= pages} onClick={() => onChange(page + 1)} className={button}><ChevronRight size={16} /></button>
    </div>
  );
}

/**
 * Searchable, sortable list that can be saved as a spreadsheet file.
 * `value` is used for searching and sorting; `exportOnly` columns appear only in the file, `screenOnly` ones only on the page.
 * @param {{ label: string, value: (row: any) => any, exportValue?: (row: any) => any, render?: (row: any) => any, numeric?: boolean, exportOnly?: boolean, screenOnly?: boolean }[]} props.columns
 */
export default function DataTable({ columns: allColumns, rows, rowKey = (r) => r.id, searchLabel, exportName, filter, empty = "Nothing to show yet." }) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState({ index: -1, down: false });
  const [page, setPage] = useState(1);
  const columns = allColumns.filter((c) => !c.exportOnly);

  const shown = useMemo(() => {
    const term = search.trim().toLowerCase();
    const found = term ? rows.filter((r) => allColumns.some((c) => String(c.value(r) ?? "").toLowerCase().includes(term))) : rows;
    const column = columns[sort.index];
    if (!column) return found;
    return [...found].sort((a, b) => {
      const [x, y] = [column.value(a), column.value(b)];
      const missing = [x, y].some((v) => v === null || v === undefined || v === "");
      return sort.down && !missing ? compare(y, x) : compare(x, y);
    });
    // The columns are rebuilt on every render but never change meaning
  }, [rows, search, sort]);

  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const current = Math.min(page, pages);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
        <label className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <span className="sr-only">{searchLabel}</span>
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder={searchLabel}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-base text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 sm:text-sm"
          />
        </label>
        {filter}
        <span className="ml-auto text-sm text-slate-500">{shown.length} of {rows.length}</span>
        {exportName && (
          <button
            type="button"
            disabled={shown.length === 0}
            onClick={() => exportCsv(exportName, allColumns.filter((c) => !c.screenOnly).map((c) => ({ label: c.label, value: c.exportValue || c.value })), shown)}
            className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition-[background-color,transform] hover:bg-slate-50 active:scale-[0.97] disabled:opacity-50"
          >
            <Download size={15} /> Export to Excel
          </button>
        )}
      </div>
      <div className="relative overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              {columns.map((c, i) => (
                <th key={c.label} aria-sort={sort.index === i ? (sort.down ? "descending" : "ascending") : undefined} className={`whitespace-nowrap px-4 py-1 font-medium ${c.numeric ? "text-right" : ""}`}>
                  {c.screenOnly ? <span className="sr-only">{c.label}</span> : <button
                    type="button"
                    onClick={() => setSort((s) => ({ index: i, down: s.index === i ? !s.down : Boolean(c.numeric) }))}
                    className="inline-flex h-10 items-center gap-1 rounded hover:text-slate-900"
                  >
                    {c.label}
                    {sort.index === i && (sort.down ? <ArrowDown size={13} /> : <ArrowUp size={13} />)}
                  </button>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE).map((row) => (
              <tr key={rowKey(row)} className="transition-colors hover:bg-slate-50">
                {columns.map((c) => (
                  <td key={c.label} className={`px-4 py-3 ${c.numeric ? "text-right tabular-nums" : ""} text-slate-700`}>
                    {c.render ? c.render(row) : c.value(row) ?? "—"}
                  </td>
                ))}
              </tr>
            ))}
            {shown.length === 0 && (
              <tr><td colSpan={columns.length} className="px-4 py-14 text-center text-slate-500">{rows.length ? "Nothing matches your search." : empty}</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <Pager page={current} pages={pages} onChange={setPage} />
    </div>
  );
}
