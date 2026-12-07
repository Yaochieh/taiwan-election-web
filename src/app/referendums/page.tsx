import Link from "next/link";
import { getReferendums } from "@/lib/api";
import type { ReferendumResult } from "@/lib/types";
import { formatVotes } from "@/lib/format";

export const metadata = { title: "全國性公投 · 正至" };

const LAW_REFERENDUM = "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=D0020050";
const LAW_CONSTITUTION = "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=A0000002";
const CEC_PAGE = "https://db.cec.gov.tw/ElecTable/Referendum";

function caseLabel(r: ReferendumResult) {
  return r.case_type === "A" ? "修憲複決案" : `第 ${r.case_no} 案`;
}

/** 依投票日說明通過門檻（法條見頁首連結） */
function ruleNote(r: ReferendumResult) {
  if (r.case_type === "A") return "門檻：有效同意票過選舉人總額半數";
  if (r.vote_date < "2018-01-01")
    return "門檻（2017 年修法前）：投票率達 50%，且有效票過半數同意";
  return "門檻：同意多於不同意，且同意票達投票權人總額 1/4";
}

function threshold(r: ReferendumResult): { pctOfVotable: number; label: string } | null {
  if (r.case_type === "A") return { pctOfVotable: 50, label: "選舉人總額半數" };
  if (r.vote_date >= "2018-01-01") return { pctOfVotable: 25, label: "投票權人 1/4" };
  return null;
}

function ReferendumCard({ r }: { r: ReferendumResult }) {
  const valid = r.valid_ticket ?? (r.agree_ticket ?? 0) + (r.disagree_ticket ?? 0);
  const agreePct = valid ? ((r.agree_ticket ?? 0) / valid) * 100 : 0;
  const th = threshold(r);
  const areas = [...r.areas].sort((a, b) => (b.agree_pct ?? 0) - (a.agree_pct ?? 0));
  return (
    <article className="py-6 border-b border-rule" id={`${r.case_type}${r.case_no}`}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-2">
        <h3 className="font-serif text-lg font-bold">{caseLabel(r)}</h3>
        <span
          className={
            "ml-auto text-xs font-bold px-2 py-0.5 border " +
            (r.passed
              ? "border-accent-red text-accent-red"
              : "border-rule text-ink-soft")
          }
        >
          {r.passed ? "通過" : "不通過"}
        </span>
      </div>
      <p className="text-sm leading-relaxed mb-4 whitespace-pre-line">{r.topic}</p>

      {/* 同意／不同意（占有效票） */}
      <div className="relative h-4 bg-ink/25 overflow-hidden">
        <div
          className="absolute inset-y-0 left-0 bg-accent-red/80"
          style={{ width: `${agreePct}%` }}
        />
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft tabular-nums">
        <span>
          同意 <strong className="text-accent-red">{formatVotes(r.agree_ticket)}</strong>（
          {agreePct.toFixed(1)}%）
        </span>
        <span>
          不同意 <strong className="text-ink">{formatVotes(r.disagree_ticket)}</strong>（
          {(100 - agreePct).toFixed(1)}%）
        </span>
        <span>投票率 {r.turnout_pct?.toFixed(2)}%</span>
        <span>
          同意票占投票權人 {r.agree_to_votable_pct?.toFixed(2)}%
          {th && `（門檻 ${th.pctOfVotable}%）`}
        </span>
      </div>
      <p className="mt-1 text-xs text-ink-soft">{ruleNote(r)}</p>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-xs text-ink-soft hover:text-ink">
          各縣市結果（{areas.length}）
        </summary>
        <div className="overflow-x-auto mt-2">
          <table className="w-full text-xs tabular-nums">
            <thead>
              <tr className="border-b border-rule text-ink-soft">
                <th className="text-left font-normal py-1.5 pr-2">縣市</th>
                <th className="text-right font-normal py-1.5 px-2">同意</th>
                <th className="text-right font-normal py-1.5 px-2">不同意</th>
                <th className="text-right font-normal py-1.5 px-2">同意率</th>
                <th className="text-right font-normal py-1.5 pl-2">投票率</th>
              </tr>
            </thead>
            <tbody>
              {areas.map((a) => (
                <tr key={a.area_name} className="border-b border-rule/60">
                  <td className="py-1.5 pr-2">{a.area_name}</td>
                  <td className="text-right py-1.5 px-2">{formatVotes(a.agree_ticket)}</td>
                  <td className="text-right py-1.5 px-2">{formatVotes(a.disagree_ticket)}</td>
                  <td
                    className={
                      "text-right py-1.5 px-2 " +
                      ((a.agree_pct ?? 0) > 50 ? "text-accent-red" : "")
                    }
                  >
                    {a.agree_pct?.toFixed(2)}%
                  </td>
                  <td className="text-right py-1.5 pl-2">{a.turnout_pct?.toFixed(2)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-ink-soft mt-2">
          縣市名照中選會原始資料（2010 年以前為舊縣市）。
          {r.national_derived === 1 && "中選會此案只提供縣市層級，全國數字為縣市加總。"}
          來源：
          <a
            href={r.source_url}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2 hover:text-accent-red"
          >
            中選會選舉資料庫
          </a>
          （擷取 {r.fetched_at}）
        </p>
      </details>
    </article>
  );
}

export default async function ReferendumsPage() {
  const refs = await getReferendums().catch(() => [] as ReferendumResult[]);
  const byDate = new Map<string, ReferendumResult[]>();
  for (const r of refs) {
    if (!byDate.has(r.vote_date)) byDate.set(r.vote_date, []);
    byDate.get(r.vote_date)!.push(r);
  }
  const passedN = refs.filter((r) => r.passed === 1).length;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12">
      <header className="border-b border-rule pb-8 mb-10">
        <p className="text-xs tracking-[0.2em] uppercase text-ink-soft mb-3">
          <Link href="/elections" className="hover:text-ink">
            選舉
          </Link>{" "}
          / REFERENDUMS
        </p>
        <h1 className="article-title font-serif text-4xl sm:text-5xl font-bold leading-tight">
          全國性公投
        </h1>
        <p className="text-ink-soft mt-4 leading-relaxed max-w-3xl">
          2004 年以來 {byDate.size} 個投票日、{refs.length} 案（含 2022 年修憲複決），
          {passedN} 案通過。通過與否照中選會公告。門檻依
          <a
            href={LAW_REFERENDUM}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2 hover:text-accent-red"
          >
            公民投票法
          </a>
          ，2017 年修法前後不同；修憲複決依
          <a
            href={LAW_CONSTITUTION}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2 hover:text-accent-red"
          >
            憲法增修條文第 12 條
          </a>
          。資料來自
          <a
            href={CEC_PAGE}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2 hover:text-accent-red"
          >
            中選會選舉資料庫
          </a>
          。地方性公投尚未收錄。
        </p>
      </header>

      {refs.length === 0 ? (
        <p className="text-ink-soft">資料載入失敗，請稍後再試。</p>
      ) : (
        <div className="space-y-12 max-w-3xl">
          {[...byDate.entries()].map(([date, items]) => (
            <section key={date}>
              <h2 className="font-serif text-2xl font-bold pb-2 border-b-2 border-ink">
                {date}
                <span className="ml-3 text-sm font-normal text-ink-soft">
                  {items.length} 案
                </span>
              </h2>
              {items.map((r) => (
                <ReferendumCard key={r.ref_id} r={r} />
              ))}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
