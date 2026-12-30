import Link from "next/link";
import { getAssetOverview } from "@/lib/api";
import type { AssetOverviewRow } from "@/lib/types";
import { AssetRankTable, type CompactRow } from "./rank-table";
import { RANK_KEYS } from "./metrics";

export const metadata = { title: "2026 候選人財產申報 · 正至" };

const OFFICE_SHORT: Record<string, string> = {
  直轄市長: "直轄市長",
  "縣（市）長": "縣市長",
  直轄市議員: "直轄市議員",
  "縣（市）議員": "縣市議員",
};

const countyOf = (d: string) => d.split("第")[0];

function median(xs: number[]): number | null {
  if (xs.length === 0) return null;
  const s = xs.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

const wan = (v: number | null) =>
  v === null ? "—" : `${Math.round(v / 10000).toLocaleString("zh-TW")} 萬`;

interface Stat {
  label: string;
  n: number;
  deposits: number | null;
  securities: number | null;
  debtShare: number | null;
  debtMedian: number | null;
  land: number | null;
}

function summarize(label: string, rows: AssetOverviewRow[]): Stat {
  const vals = (k: string) =>
    rows.map((r) => r.totals[k]).filter((v): v is number => v !== undefined);
  const debts = vals("debts");
  const withDebt = debts.filter((v) => v > 0);
  return {
    label,
    n: rows.length,
    deposits: median(vals("deposits")),
    securities: median(vals("securities_total")),
    debtShare: debts.length ? withDebt.length / debts.length : null,
    debtMedian: median(withDebt),
    land: median(vals("land_count")),
  };
}

function StatTable({ title, note, stats }: { title: string; note: string; stats: Stat[] }) {
  return (
    <section className="mb-12">
      <h2 className="font-serif text-2xl font-bold mb-2">{title}</h2>
      <p className="text-sm text-ink-soft mb-4">{note}</p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="border-b-2 border-ink text-left">
              <th className="py-2 pr-3">類別</th>
              <th className="py-2 pr-3 text-right">人數</th>
              <th className="py-2 pr-3 text-right">存款中位數</th>
              <th className="py-2 pr-3 text-right">有價證券中位數</th>
              <th className="py-2 pr-3 text-right">有負債的比例</th>
              <th className="py-2 pr-3 text-right">負債者的債務中位數</th>
              <th className="py-2 text-right">土地筆數中位數</th>
            </tr>
          </thead>
          <tbody>
            {stats.map((s) => (
              <tr key={s.label} className="border-b border-rule">
                <td className="py-2 pr-3">{s.label}</td>
                <td className="py-2 pr-3 text-right">{s.n}</td>
                <td className="py-2 pr-3 text-right">{wan(s.deposits)}</td>
                <td className="py-2 pr-3 text-right">{wan(s.securities)}</td>
                <td className="py-2 pr-3 text-right">
                  {s.debtShare === null ? "—" : `${Math.round(s.debtShare * 100)}%`}
                </td>
                <td className="py-2 pr-3 text-right">{wan(s.debtMedian)}</td>
                <td className="py-2 text-right">{s.land === null ? "—" : `${s.land} 筆`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default async function AssetsPage() {
  const rows = await getAssetOverview();
  const withValues = rows.filter((r) => Object.keys(r.totals).length > 0);

  const byOffice: Stat[] = [];
  for (const office of ["直轄市長", "縣（市）長", "直轄市議員", "縣（市）議員"]) {
    const g = withValues.filter((r) => r.election_type === office);
    byOffice.push(summarize(`${OFFICE_SHORT[office]}・當選`, g.filter((r) => r.elected)));
    byOffice.push(summarize(`${OFFICE_SHORT[office]}・落選`, g.filter((r) => !r.elected)));
  }

  const partyGroups = new Map<string, AssetOverviewRow[]>();
  for (const r of withValues) {
    const p = r.party ?? "無黨籍／未經政黨推薦";
    partyGroups.set(p, [...(partyGroups.get(p) ?? []), r]);
  }
  const byParty = [...partyGroups.entries()]
    .filter(([, g]) => g.length >= 10)
    .sort((a, b) => b[1].length - a[1].length)
    .map(([p, g]) => summarize(p, g));

  const compact: CompactRow[] = rows.map((r) => ({
    n: r.name,
    o: OFFICE_SHORT[r.election_type] ?? r.election_type,
    c: countyOf(r.district),
    d: r.district,
    p: r.party,
    e: r.elected,
    v: Object.fromEntries(
      Object.entries(r.totals).filter(([k]) => RANK_KEYS.includes(k)),
    ),
  }));

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12">
      <header className="border-b border-rule pb-8 mb-10">
        <p className="text-xs tracking-[0.2em] uppercase text-ink-soft mb-3">
          <Link href="/data" className="hover:text-accent-red">數據</Link> / 財產申報
        </p>
        <h1 className="article-title font-serif text-4xl sm:text-5xl font-bold leading-tight">
          2026 候選人財產申報
        </h1>
        <p className="text-ink-soft mt-4 leading-relaxed max-w-3xl">
          2026 年縣市長與縣市議員候選人共 {rows.length.toLocaleString("zh-TW")} 份申報，
          其中 {withValues.length.toLocaleString("zh-TW")} 份有可讀的數字。
          數字取自中選會公告的申報表影像，每份申報表各節印好的合計，
          經兩套 OCR 比對、有疑義處人工看圖確認。個別申報可到該候選人頁面查看原始 PDF。
        </p>
        <div className="mt-6 border-l-4 border-accent-red pl-4 text-sm leading-relaxed max-w-3xl space-y-1">
          <p className="font-bold">看這些數字之前，請先知道：</p>
          <p>・申報範圍包含本人、配偶與未成年子女的財產，不只是候選人自己的。</p>
          <p>・股票、債券是以<strong>面額</strong>申報，不是市價；上市股票的市值可能遠高於面額。</p>
          <p>・土地、建物只計<strong>筆數</strong>，本站沒有收錄或估算價值。</p>
          <p>・各項不能相加成「身價」，也沒有扣除債務。</p>
          <p>・手寫不清、被印章蓋住或空白的欄位不收錄，不列入統計。</p>
        </div>
      </header>

      <StatTable
        title="當選與落選的比較"
        note="中位數＝排在正中間那個人的數字，比平均數不受少數極端值影響。只計有填寫該欄的申報。"
        stats={byOffice}
      />
      <StatTable
        title="各政黨候選人"
        note="依候選人登記的推薦政黨分組，只列有 10 位以上候選人的政黨；縣市長與議員合併計算。"
        stats={byParty}
      />

      <section>
        <h2 className="font-serif text-2xl font-bold mb-2">排行與查詢</h2>
        <p className="text-sm text-ink-soft mb-4">
          選擇項目與縣市，看申報數字最高的候選人。點姓名可看完整申報與原始 PDF。
        </p>
        <AssetRankTable rows={compact} />
      </section>

      <p className="text-xs text-ink-soft mt-12 leading-relaxed">
        資料來源：中央選舉委員會「公職人員財產申報資料公開」2026 年地方公職人員選舉候選人申報表。
        本站不收錄收件編號與家屬明細，只收各節合計。如發現與原始申報表不符，歡迎回報。
      </p>
    </div>
  );
}
