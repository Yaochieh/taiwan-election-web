import { afterLocal2026Inauguration } from "@/lib/terms";
import Link from "next/link";
import {
  getElections,
  getElectionsWithPlatforms,
  getMayoralHistory,
  getCandidatesStatus,
  getPresidentialTrend,
  getPersonTargets,
  getPersonProfile,
  getFlagshipTargets,
  getBillMatchHighlights,
  getQuantStats,
  candidatePhotoUrl,
} from "@/lib/api";
import {
  formatElectionLabelShort,
  partyColor,
  formatVotes,
  sortCounties,
} from "@/lib/format";
import { PersonLink, PartyLink } from "@/components/entity-links";
import { PromiseTracker } from "@/components/promise-tracker";

const TYPE_ZH: Record<string, string> = {
  presidential: "總統",
  legislative: "立委",
  mayoral: "縣市長",
  council: "議員",
  village_chief: "村里長",
};

// 現任政府首長（手動策展，與 /government/cabinet 同步）
const INCUMBENTS = [
  { role: "總統", name: "賴清德", since: "2024-05-20" },
  { role: "副總統", name: "蕭美琴", since: "2024-05-20" },
  { role: "行政院長", name: "卓榮泰", since: "2024-05-20" },
  { role: "立法院長", name: "韓國瑜", since: "2024-02-01" },
];
// 六都市長：2026-12-25 就職日（臺北時間）自動換屆；頁面每小時重算，最晚 1 小時內切換
const MAYORS_2022 = [
  { role: "臺北市", name: "蔣萬安", since: "2022-12-25" },
  { role: "新北市", name: "侯友宜", since: "2022-12-25" },
  { role: "桃園市", name: "張善政", since: "2022-12-25" },
  { role: "臺中市", name: "盧秀燕", since: "2022-12-25" },
  { role: "臺南市", name: "黃偉哲", since: "2022-12-25" },
  { role: "高雄市", name: "陳其邁", since: "2022-12-25" },
];
// 連任者 since 仍從第一任起算（在任天數連續）
const MAYORS_2026 = [
  { role: "臺北市", name: "蔣萬安", since: "2022-12-25" },
  { role: "新北市", name: "李四川", since: "2026-12-25" },
  { role: "桃園市", name: "張善政", since: "2022-12-25" },
  { role: "臺中市", name: "何欣純", since: "2026-12-25" },
  { role: "臺南市", name: "陳亭妃", since: "2026-12-25" },
  { role: "高雄市", name: "賴瑞隆", since: "2026-12-25" },
];
const currentMayors = () => (afterLocal2026Inauguration() ? MAYORS_2026 : MAYORS_2022);

function daysInOffice(since: string): number {
  const start = new Date(since + "T00:00:00");
  const now = new Date();
  return Math.floor((now.getTime() - start.getTime()) / 86400000);
}

async function fetchIncumbentStats(name: string) {
  const [profile, targets] = await Promise.all([
    getPersonProfile(name).catch(() => null),
    getPersonTargets(name).catch(() => []),
  ]);
  // 只算 parent target，避免 sub-metric 重複計數；
  // 排除「未當選未執行」（落選場次的承諾不該掛在現任職位卡上）
  const top = targets.filter(
    (t) => t.parent_target_id === null && t.verification_status !== "not_executed",
  );
  const past = top.filter((t) => t.tense === "past").length;
  const future = top.filter((t) => t.tense === "future").length;
  const party = profile?.party_history?.[profile.party_history.length - 1];
  // 是否有政見全文（文字或圖片），用來區分「無量化承諾」與「政見未收錄」
  const hasPlatform = (profile?.races || []).some(
    (r) => (r.platform_count || 0) > 0 || (r.image_count || 0) > 0,
  );
  return {
    name,
    party_name: party?.party || null,
    color_hex: party?.color_hex || null,
    photo_path: profile?.photo_path || null,
    total: top.length,
    past,
    future,
    hasPlatform,
  };
}

export default async function HomePage() {
  const MAYORS = currentMayors();
  const preInauguration = MAYORS === MAYORS_2022;
  const [withPlatforms, mayoralHistory, allElections, presidential, flagship, billHl, quantStats, ...incumbentStats] =
    await Promise.all([
      getElectionsWithPlatforms().catch(() => []),
      getMayoralHistory().catch(() => []),
      getElections().catch(() => []),
      getPresidentialTrend().catch(() => []),
      getFlagshipTargets().catch(() => []),
      getBillMatchHighlights().catch(() => null),
      getQuantStats().catch(() => null),
      ...INCUMBENTS.map((o) => fetchIncumbentStats(o.name)),
      ...MAYORS.map((m) => fetchIncumbentStats(m.name)),
    ]);
  const incumbentStatsByName = new Map(
    incumbentStats.map((s) => [s.name, s]),
  );
  // 政見總數取自 funnel（parties 只有前 10 大政黨，加總會少算）
  const platformCount = quantStats?.funnel?.platforms ?? 0;

  // 每位首長的兌現追蹤摘要（來自旗艦承諾看板資料）
  const trackerByPerson = new Map<string, { tracked: number; met: number }>();
  for (const t of flagship) {
    const cur = trackerByPerson.get(t.person_name) || { tracked: 0, met: 0 };
    cur.tracked += 1;
    if (t.progress_pct != null && t.progress_pct >= 100) cur.met += 1;
    trackerByPerson.set(t.person_name, cur);
  }

  const latestPlatformElection = withPlatforms[0];

  // 下一場選舉
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = allElections
    .filter((e) => e.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const nextDate = upcoming[0]?.date;
  const nextDateElections = nextDate
    ? upcoming.filter((e) => e.date.slice(0, 10) === nextDate.slice(0, 10))
    : [];
  const nextTypes = Array.from(
    new Set(nextDateElections.map((e) => TYPE_ZH[e.type] || e.type)),
  );
  const daysToNext = nextDate ? daysUntil(nextDate) : null;

  // 政見資料最豐富的選舉（取候選人數最多者）
  const featuredCandidates = latestPlatformElection
    ? await getCandidatesStatus(latestPlatformElection.election_id).catch(() => [])
    : [];

  // 政見涵蓋率
  const total = featuredCandidates.length;
  const withText = featuredCandidates.filter((c) => c.platform_count > 0).length;
  const withImage = featuredCandidates.filter(
    (c) => c.platform_count === 0 && c.image_count > 0,
  ).length;
  const covered = withText + withImage;
  const coverRate = total > 0 ? Math.round((covered / total) * 100) : 0;

  // 最近三場 + 突出當選候選人
  const latestMayorByCounty = new Map<
    string,
    { candidate: string; party: string | null; year: string }
  >();
  for (const h of mayoralHistory) {
    const county = h.district || "";
    if (county === "地區(10, 0, 0)") continue;
    const year = h.date.slice(0, 4);
    if (!latestMayorByCounty.has(county) ||
        latestMayorByCounty.get(county)!.year < year) {
      latestMayorByCounty.set(county, {
        candidate: h.candidate_name,
        party: h.party_name,
        year,
      });
    }
  }

  // 最近一屆總統各黨得票（正總統，不重複計副）
  const latestPresYear = presidential
    .map((p) => p.date.slice(0, 4))
    .sort()
    .pop();
  const latestPres = presidential
    .filter((p) => p.date.startsWith(latestPresYear || ""))
    .sort((a, b) => b.votes - a.votes);
  const latestPresTotal = latestPres.reduce((a, b) => a + b.votes, 0);

  // 找副總統配對（從 search candidates 取一次）
  // 簡單做法：搜尋每位正總統得票相同者作為副
  const latestPresPairs = latestPres.map((p) => {
    // 副總統從 search 拿不到，這裡直接用既有資料的副人名硬編
    // (從 2024 結果：賴清德/蕭美琴, 侯友宜/趙少康, 柯文哲/吳欣盈)
    const RUNNING_MATES: Record<string, string> = {
      賴清德: "蕭美琴",
      侯友宜: "趙少康",
      柯文哲: "吳欣盈",
    };
    return {
      ...p,
      running_mate: RUNNING_MATES[p.candidate_name],
    };
  });

  return (
    <>
      {/* ── 倒數帶 ── */}
      {nextDate && daysToNext !== null && (
        <Link
          href="/elections"
          className="block bg-ink text-paper hover:bg-accent-red transition-colors"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
            <span className="tracking-[0.2em] uppercase text-xs opacity-70">
              下一場選舉
            </span>
            <span className="font-serif text-base sm:text-lg font-bold">
              {nextDate.slice(0, 10)}
            </span>
            <span className="opacity-90">{nextTypes.slice(0, 4).join("、")}</span>
            <span className="ml-auto font-serif font-bold">
              {daysToNext > 0 ? `倒數 ${daysToNext} 天` : "今天投票！"} →
            </span>
          </div>
        </Link>
      )}

      {/* ── Hero ── */}
      <section className="border-b border-rule">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-24">
          <div className="max-w-3xl">
            <p className="text-xs tracking-[0.2em] uppercase text-ink-soft mb-6">
              台灣選舉資訊平台
            </p>
            <h1 className="article-title font-serif text-4xl sm:text-6xl font-bold leading-[1.1] mb-6 text-ink">
              讓選舉資料
              <br />
              成為公民的<span className="text-accent-red">日常知識</span>
            </h1>
            <p className="text-lg sm:text-xl text-ink-soft leading-relaxed mb-8">
              整合中選會選舉公報，提供候選人政見、歷屆當選結果、政黨席次的查詢與比對。
              每一筆政見都標註原始來源，讓你輕鬆查證。
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/platforms"
                className="inline-flex items-center gap-2 px-5 py-3 bg-ink text-paper text-sm font-medium hover:opacity-85 transition"
              >
                查看候選人政見 →
              </Link>
              <Link
                href="/elections"
                className="inline-flex items-center gap-2 px-5 py-3 border border-ink text-ink text-sm font-medium hover:bg-ink hover:text-paper transition"
              >
                歷屆選舉
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── 2026 地方選舉候選人入口（投票前最常被找的） ── */}
      <section className="border-b border-rule">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10">
          <p className="text-xs tracking-[0.2em] uppercase text-ink-soft mb-2">2026 · 11 月 28 日投票</p>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold mb-2">查自己選區的候選人</h2>
          <p className="text-sm text-ink-soft mb-5 leading-relaxed">
            號次、照片、學經歷、政見全部取自中選會選舉公報；議員附選舉區範圍與應選名額。
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              { id: 77, label: "直轄市長", n: "23 人" },
              { id: 78, label: "縣市長", n: "58 人" },
              { id: 79, label: "直轄市議員", n: "依選舉區" },
              { id: 82, label: "縣市議員", n: "依選舉區" },
              { id: 92, label: "村里長", n: "依縣市查" },
            ].map((x) => (
              <Link
                key={x.id}
                href={`/elections/${x.id}`}
                className="group border border-ink px-4 py-4 hover:bg-ink hover:text-paper transition"
              >
                <span className="block font-serif text-lg font-bold">{x.label} →</span>
                <span className="block text-xs text-ink-soft group-hover:text-paper/80 mt-1">{x.n}</span>
              </Link>
            ))}
          </div>
          <p className="text-sm text-ink-soft mt-3">
            直轄市原住民議員：
            <Link href="/elections/81" className="underline underline-offset-2 hover:text-ink mx-1">平地原住民</Link>·
            <Link href="/elections/80" className="underline underline-offset-2 hover:text-ink mx-1">山地原住民</Link>
          </p>
        </div>
      </section>

      {/* ── ★ 兌現追蹤（首頁招牌）── */}
      <PromiseTracker items={flagship} />

      {/* ── 政見 × 立院提案 精選帶 ── */}
      {billHl && billHl.matches > 0 && (
        <section className="border-b border-rule bg-rule/20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10">
            <div className="flex items-baseline justify-between flex-wrap gap-3 mb-4">
              <div className="flex items-baseline gap-3 flex-wrap">
                <h2 className="font-serif text-2xl font-bold">政見 × 立院提案</h2>
                <span className="text-xs text-ink-soft px-2 py-0.5 border border-rule">
                  BETA
                </span>
              </div>
              <p className="text-sm text-ink-soft tabular-nums">
                已對照 <strong className="text-ink">{billHl.people}</strong> 位立委、
                <strong className="text-ink">{billHl.matches.toLocaleString("zh-TW")}</strong> 筆
              </p>
            </div>
            <p className="text-sm text-ink-soft mb-5 max-w-3xl leading-relaxed">
              競選政見對照立法院<strong>實際提案</strong>——說過的，有沒有真的提案？
              點立委名字看逐條對照（相關提案不等於已兌現）。
            </p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {billHl.highlights.slice(0, 6).map((h) => (
                <Link
                  key={h.person_name}
                  prefetch={false} href={`/people/${encodeURIComponent(h.person_name)}`}
                  className="group border border-rule bg-paper px-4 py-3 hover:border-ink transition"
                >
                  <div className="flex items-baseline gap-2 mb-1">
                    <span className="font-serif font-bold group-hover:text-accent-red transition">
                      {h.person_name}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 bg-rule/60 text-ink">
                      {h.keyword}
                    </span>
                    <span className="ml-auto text-xs text-ink-soft tabular-nums">
                      {h.n} 筆對照
                    </span>
                  </div>
                  <p className="text-xs text-ink-soft leading-relaxed truncate">
                    {h.bill_title.replace(/^「|」，請審議案。?$/g, "").replace(/^廢止「/, "廢止")}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── 現任執政者政績追蹤 ── */}
      <section className="border-y border-rule bg-paper">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14">
          <div className="flex items-baseline justify-between flex-wrap gap-3 mb-6">
            <div>
              <p className="text-xs tracking-[0.2em] uppercase text-ink-soft mb-2">
                INCUMBENTS · 現任執政者
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold">
                政績追蹤
              </h2>
            </div>
            <Link
              href="/government/cabinet"
              className="text-sm underline underline-offset-4 hover:text-accent-red"
            >
              查看完整內閣名單 →
            </Link>
          </div>
          <p className="text-sm text-ink-soft mb-6 max-w-2xl leading-relaxed">
            「政績」= 已完成事項；「承諾」= 競選時提出尚待達成。數字來自 LLM 自動分類。
          </p>

          <p className="text-[10px] tracking-[0.2em] uppercase text-ink-soft mb-3">
            中央 · 行政與立法
          </p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
            {INCUMBENTS.map((o) => (
              <IncumbentCard
                key={o.name}
                role={o.role}
                name={o.name}
                since={o.since}
                stats={incumbentStatsByName.get(o.name)}
                tracker={trackerByPerson.get(o.name)}
              />
            ))}
          </div>

          <p className="text-[10px] tracking-[0.2em] uppercase text-ink-soft mb-3">
            六都市長
          </p>
          {preInauguration && (
            <p className="text-xs text-ink-soft mb-3">
              2026 當選人 12/25 就職：
              {MAYORS_2026.map((m, i) => (
                <span key={m.name}>
                  {i > 0 && "、"}
                  {m.role}
                  <Link href={`/people/${encodeURIComponent(m.name)}`} className="underline underline-offset-2 hover:text-accent-red">
                    {m.name}
                  </Link>
                </span>
              ))}
              。就職當天首頁自動換屆。
            </p>
          )}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {MAYORS.map((m) => (
              <IncumbentCard
                key={m.name}
                role={m.role}
                name={m.name}
                since={m.since}
                stats={incumbentStatsByName.get(m.name)}
                tracker={trackerByPerson.get(m.name)}
              />
            ))}
          </div>
        </div>
      </section>

      {/* ── 平台收錄 三大區塊 ── */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-16">
        <h2 className="text-xs tracking-[0.2em] uppercase text-ink-soft mb-8">
          平台收錄
        </h2>
        <div className="grid sm:grid-cols-3 gap-12">
          <FeatureCard
            number="01"
            title="候選人政見"
            desc={`抓取中選會選舉公報原檔（含 PDF 文字、圖檔），標註是否提交、來源連結。已收錄 ${withPlatforms.length} 場選舉${platformCount ? `的 ${platformCount.toLocaleString()} 條政見` : "的候選人政見"}，每一條都保留原始 OCR 全文可對照查證。`}
            href="/platforms"
          />
          <FeatureCard
            number="02"
            title="歷屆當選結果"
            desc={`從 1994 年起的歷屆縣市長、立委、總統選舉結果。目前已收錄 ${mayoralHistory.length} 筆縣市長當選紀錄。`}
            href="/mayors"
          />
          <FeatureCard
            number="03"
            title="趨勢分析"
            desc="總統選舉得票趨勢、立委不分區政黨票歷年變化。看政黨版圖如何演變。"
            href="/trends"
          />
        </div>
      </section>

      {/* ── 政見焦點 ── */}
      {latestPlatformElection && (
        <section className="border-y border-rule bg-rule/30">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-16">
            <div className="grid sm:grid-cols-12 gap-8">
              <div className="sm:col-span-5">
                <p className="text-xs tracking-[0.2em] uppercase text-ink-soft mb-3">
                  政見焦點
                </p>
                <h3 className="font-serif text-3xl sm:text-4xl font-bold leading-tight mb-3">
                  {formatElectionLabelShort(
                    latestPlatformElection.date,
                    latestPlatformElection.name,
                  )}
                </h3>
                <p className="text-sm text-ink-soft leading-relaxed">
                  共 {total} 位候選人，其中 {covered} 位在公報上提交政見內容
                  （文字 {withText} 位、圖片 {withImage} 位）。
                </p>
                <Link
                  href={`/platforms?election=${latestPlatformElection.election_id}`}
                  className="mt-6 inline-flex items-center gap-2 px-4 py-2 bg-ink text-paper text-sm hover:opacity-85 transition"
                >
                  查看所有政見 →
                </Link>
              </div>
              <div className="sm:col-span-7 grid grid-cols-2 gap-2">
                <CoverageStat
                  label="候選人總數"
                  value={total}
                  color="text-ink"
                />
                <CoverageStat
                  label="政見涵蓋率"
                  value={`${coverRate}%`}
                  color="text-accent-red"
                />
                <CoverageStat label="文字版" value={withText} color="text-ink" />
                <CoverageStat label="圖片版" value={withImage} color="text-ink" />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ── 最近一屆總統 ── */}
      {latestPres.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 sm:px-6 py-16">
          <p className="text-xs tracking-[0.2em] uppercase text-ink-soft mb-3">
            最近一屆總統選舉
          </p>
          <h3 className="font-serif text-3xl sm:text-4xl font-bold leading-tight mb-8">
            {latestPresYear} 年 第 {Math.floor(parseInt(latestPresYear!) / 4) - 489}{" "}
            任總統選舉
          </h3>
          <div className="space-y-3">
            {latestPresPairs.map((p, idx) => {
              const pct = (p.votes / latestPresTotal) * 100;
              return (
                <div
                  key={p.candidate_name}
                  className="border-b border-rule pb-3 last:border-0"
                >
                  <div className="flex flex-wrap items-baseline gap-x-3 mb-2">
                    {idx === 0 && (
                      <span className="text-accent-red font-bold text-sm">
                        ★ 當選
                      </span>
                    )}
                    <div className="flex items-baseline gap-1.5">
                      <PersonLink
                        name={p.candidate_name}
                        color={partyColor(p.party_name)}
                        className="font-serif text-xl font-bold"
                      />
                      {p.running_mate && (
                        <>
                          <span className="text-ink-soft text-sm">／</span>
                          <PersonLink
                            name={p.running_mate}
                            color={partyColor(p.party_name)}
                            className="font-serif text-sm font-medium"
                          />
                        </>
                      )}
                    </div>
                    <span className="text-sm">
                      <PartyLink name={p.party_name} />
                    </span>
                    <span className="ml-auto text-sm tabular-nums">
                      {formatVotes(p.votes)} 票
                      <span className="ml-2 font-bold">{pct.toFixed(2)}%</span>
                    </span>
                  </div>
                  <div className="w-full bg-rule h-2">
                    <div
                      className="h-2"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: partyColor(p.party_name),
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ── 最近一屆縣市長 ── */}
      {(() => {
        const latestMayoralYear = mayoralHistory
          .map((m) => m.date.slice(0, 4))
          .sort()
          .pop();
        if (!latestMayoralYear) return null;
        const winners = mayoralHistory.filter((m) =>
          m.date.startsWith(latestMayoralYear),
        );
        const partyTotals = new Map<string, number>();
        for (const w of winners) {
          const party = w.party_name || "無黨籍";
          partyTotals.set(party, (partyTotals.get(party) || 0) + 1);
        }
        const sortedTotals = Array.from(partyTotals.entries()).sort(
          (a, b) => b[1] - a[1],
        );
        return (
          <section className="border-y border-rule bg-rule/20">
            <div className="mx-auto max-w-6xl px-4 sm:px-6 py-16">
              <p className="text-xs tracking-[0.2em] uppercase text-ink-soft mb-3">
                最近一屆縣市長
              </p>
              <h3 className="font-serif text-3xl sm:text-4xl font-bold leading-tight mb-2">
                {latestMayoralYear} 年九合一選舉
              </h3>
              <p className="text-sm text-ink-soft mb-8">
                {winners.length} 個縣市的勝選政黨分佈
              </p>
              <div className="flex flex-wrap gap-3 mb-8">
                {sortedTotals.map(([party, count]) => (
                  <div
                    key={party}
                    className="flex items-baseline gap-2 border border-rule px-4 py-2"
                    style={{
                      borderLeftColor: partyColor(party),
                      borderLeftWidth: 4,
                    }}
                  >
                    <PartyLink name={party} />
                    <span className="font-serif text-2xl font-bold tabular-nums">
                      {count}
                    </span>
                    <span className="text-xs text-ink-soft">席</span>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
                {sortCounties(winners, (m) => m.district || "")
                  .map((w) => {
                    const color = partyColor(w.party_name);
                    return (
                      <div
                        key={w.district}
                        className="border border-rule px-3 py-2"
                        style={{
                          borderLeftColor: color,
                          borderLeftWidth: 3,
                        }}
                      >
                        <div className="text-xs text-ink-soft">
                          {w.district}
                        </div>
                        <PersonLink
                          name={w.candidate_name}
                          color={color}
                          className="font-medium text-sm truncate inline-block max-w-full"
                        />
                      </div>
                    );
                  })}
              </div>
              <div className="mt-6 text-right">
                <Link
                  href="/government/mayors"
                  className="text-sm underline underline-offset-2 hover:text-accent-red"
                >
                  看歷屆縣市長矩陣 →
                </Link>
              </div>
            </div>
          </section>
        );
      })()}

      {/* ── 倡議標語 ── */}
      <section className="mx-auto max-w-3xl px-4 sm:px-6 py-20 text-center">
        <p className="font-serif text-2xl sm:text-3xl leading-relaxed text-ink-soft">
          「希望台灣政治正在往好的路上走。」
        </p>
        <p className="mt-6 text-sm text-ink-soft">
          降低公民參與政治的門檻，是「正至」存在的初衷。
        </p>
      </section>
    </>
  );
}

function daysUntil(dateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr.slice(0, 10) + "T00:00:00");
  const ms = target.getTime() - today.getTime();
  return Math.ceil(ms / (1000 * 60 * 60 * 24));
}

function IncumbentCard({
  role,
  name,
  since,
  stats,
  tracker,
}: {
  role: string;
  name: string;
  since: string;
  stats:
    | {
        party_name: string | null;
        color_hex: string | null;
        photo_path: string | null;
        total: number;
        past: number;
        future: number;
        hasPlatform: boolean;
      }
    | undefined;
  // 兌現追蹤摘要（有被看板追蹤者優先顯示「達標/追蹤」）
  tracker?: { tracked: number; met: number };
}) {
  const color = partyColor(stats?.party_name, stats?.color_hex || undefined);
  const total = stats?.total ?? 0;
  const past = stats?.past ?? 0;
  const future = stats?.future ?? 0;
  const other = Math.max(0, total - past - future);
  const photo = candidatePhotoUrl(stats?.photo_path ?? null);
  return (
    <Link
      prefetch={false} href={`/people/${encodeURIComponent(name)}`}
      className="border border-rule p-4 hover:bg-rule/20 transition group flex items-start gap-3"
    >
      <div
        className="w-1 self-stretch shrink-0"
        style={{ backgroundColor: color }}
      />
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photo}
          alt={name}
          className="bulletin-photo w-12 h-16 object-cover object-top border shrink-0"
          style={{ borderColor: color }}
        />
      ) : (
        <div
          className="w-12 h-16 flex items-center justify-center border shrink-0 font-serif text-2xl"
          style={{ borderColor: color, color, backgroundColor: `${color}10` }}
        >
          {name.slice(0, 1)}
        </div>
      )}
      <div className="flex-1 min-w-0">
        <div className="text-[10px] tracking-[0.2em] text-ink-soft mb-1">
          {role}
        </div>
        <div className="font-serif text-2xl font-bold mb-1 group-hover:text-accent-red transition truncate">
          {name}
        </div>
        <div className="text-xs text-ink-soft mb-2 truncate">
          {stats?.party_name || "—"} · 上任 {daysInOffice(since)} 天
        </div>
        <div className="flex gap-3 text-xs tabular-nums">
          {tracker && tracker.tracked > 0 ? (
            <span
              className={tracker.met === tracker.tracked ? "text-accent-red font-bold" : ""}
              title="兌現追蹤：官方統計對照達標數／追蹤中承諾數"
            >
              ✓ 達標 {tracker.met}／追蹤 {tracker.tracked}
            </span>
          ) : total === 0 ? (
            <span className="text-ink-soft">
              {stats?.hasPlatform ? "— 無量化承諾" : "— 政見未收錄"}
            </span>
          ) : (
            <>
              <span title="已完成政績">📜 {past}</span>
              <span className="text-accent-red" title="未達成承諾">
                🎯 {future}
              </span>
              {other > 0 && (
                <span className="text-ink-soft" title="未分類">
                  ⋯ {other}
                </span>
              )}
            </>
          )}
        </div>
      </div>
    </Link>
  );
}

function FeatureCard({
  number,
  title,
  desc,
  href,
}: {
  number: string;
  title: string;
  desc: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="group block border-t-2 border-ink pt-6 hover:border-accent-red transition-colors"
    >
      <p className="font-serif text-xs text-ink-soft mb-2">{number}</p>
      <h3 className="font-serif text-2xl font-bold mb-3 group-hover:text-accent-red transition-colors">
        {title}
      </h3>
      <p className="text-sm text-ink-soft leading-relaxed">{desc}</p>
    </Link>
  );
}

function CoverageStat({
  label,
  value,
  color,
}: {
  label: string;
  value: string | number;
  color: string;
}) {
  return (
    <div className="bg-paper p-4">
      <p className="text-xs tracking-widest uppercase text-ink-soft mb-2">
        {label}
      </p>
      <p className={`font-serif text-3xl font-bold tabular-nums ${color}`}>
        {value}
      </p>
    </div>
  );
}
