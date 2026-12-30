"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { METRICS } from "./metrics";

export interface CompactRow {
  n: string; // 姓名
  o: string; // 職位（直轄市長／縣市長／直轄市議員／縣市議員）
  c: string; // 縣市
  d: string; // 選區
  p: string | null; // 推薦政黨
  e: boolean; // 當選
  v: Record<string, number>;
}

const OFFICES = ["全部", "縣市長（含直轄市）", "議員（含直轄市）"];

function fmt(v: number, count?: boolean) {
  if (count) return `${v} 筆`;
  if (v >= 1e8) return `${(v / 1e8).toFixed(2)} 億`;
  return `${Math.round(v / 10000).toLocaleString("zh-TW")} 萬`;
}

export function AssetRankTable({ rows }: { rows: CompactRow[] }) {
  const [metric, setMetric] = useState("deposits");
  const [office, setOffice] = useState(OFFICES[0]);
  const [county, setCounty] = useState("全部");
  const [electedOnly, setElectedOnly] = useState(false);
  const [limit, setLimit] = useState(30);

  const counties = useMemo(
    () => ["全部", ...Array.from(new Set(rows.map((r) => r.c))).sort()],
    [rows],
  );
  const m = METRICS.find((x) => x.key === metric)!;

  const list = useMemo(() => {
    return rows
      .filter((r) => r.v[metric] !== undefined)
      .filter((r) =>
        office === OFFICES[1] ? r.o.endsWith("長") : office === OFFICES[2] ? r.o.endsWith("議員") : true,
      )
      .filter((r) => county === "全部" || r.c === county)
      .filter((r) => !electedOnly || r.e)
      .sort((a, b) => b.v[metric] - a.v[metric]);
  }, [rows, metric, office, county, electedOnly]);

  const sel = "border border-rule bg-paper px-2 py-1 text-sm";
  return (
    <div>
      <div className="flex flex-wrap gap-3 items-center mb-4">
        <select className={sel} value={metric} onChange={(e) => setMetric(e.target.value)} aria-label="項目">
          {METRICS.map((x) => (
            <option key={x.key} value={x.key}>{x.label}</option>
          ))}
        </select>
        <select className={sel} value={office} onChange={(e) => setOffice(e.target.value)} aria-label="職位">
          {OFFICES.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select className={sel} value={county} onChange={(e) => setCounty(e.target.value)} aria-label="縣市">
          {counties.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <label className="text-sm flex items-center gap-1">
          <input type="checkbox" checked={electedOnly} onChange={(e) => setElectedOnly(e.target.checked)} />
          只看當選人
        </label>
        <span className="text-xs text-ink-soft">共 {list.length} 人有填此欄</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="border-b-2 border-ink text-left">
              <th className="py-2 pr-3 w-10">#</th>
              <th className="py-2 pr-3">姓名</th>
              <th className="py-2 pr-3">參選</th>
              <th className="py-2 pr-3">政黨</th>
              <th className="py-2 text-right">{m.label}</th>
            </tr>
          </thead>
          <tbody>
            {list.slice(0, limit).map((r, i) => (
              <tr key={`${r.n}-${r.d}`} className="border-b border-rule">
                <td className="py-2 pr-3 text-ink-soft">{i + 1}</td>
                <td className="py-2 pr-3">
                  <Link href={`/people/${encodeURIComponent(r.n)}`} className="hover:text-accent-red underline-offset-2 hover:underline">
                    {r.n}
                  </Link>
                  {r.e && <span className="ml-2 text-xs border border-ink px-1">當選</span>}
                </td>
                <td className="py-2 pr-3 text-ink-soft">{r.d}・{r.o}</td>
                <td className="py-2 pr-3 text-ink-soft">{r.p ?? "未經政黨推薦"}</td>
                <td className="py-2 text-right">{fmt(r.v[metric], m.count)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {list.length > limit && (
        <button
          className="mt-4 text-sm border border-ink px-3 py-1 hover:bg-ink hover:text-paper"
          onClick={() => setLimit(limit + 50)}
        >
          再顯示 50 人
        </button>
      )}
    </div>
  );
}
