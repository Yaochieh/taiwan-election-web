import { termStatus } from "@/lib/terms";
import Link from "next/link";
import type { PersonCouncilQuestions, PersonPoliticalDonation } from "@/lib/types";
import { notFound } from "next/navigation";
import {
  getPersonComparison,
  getPersonProfile,
  candidatePhotoUrl,
  getPersonTargets,
  getPersonTopicDistribution,
  getPersonBillMatches,
} from "@/lib/api";
import { TopicRadar } from "@/components/topic-radar";
import {
  cleanDistrict,
  formatElectionLabelShort,
  formatVotes,
  partyColor,
} from "@/lib/format";
import { TargetCard } from "@/components/target-card";
import { PartyLink } from "@/components/entity-links";

// 政見追蹤更新頻率較高，5 分鐘快取
export const revalidate = 86400;

// 回傳空陣列＝不在 build 時預先產生，但第一次被請求後就快取（ISR），
// 不加這個的話動態路由每次請求都會重算（build 輸出標 ƒ）。
export function generateStaticParams() {
  return [];
}

const TYPE_ZH: Record<string, string> = {
  presidential: "總統",
  legislative: "立委",
  mayoral: "縣市長",
  council: "議員",
  village_chief: "村里長",
};

export default async function PersonPage({
  params,
}: {
  params: Promise<{ name: string }>;
}) {
  const { name: encodedName } = await params;
  const name = decodeURIComponent(encodedName);

  const [profile, targets, topicDist, billMatches, comparison] = await Promise.all([
    getPersonProfile(name).catch(() => null),
    getPersonTargets(name).catch(() => []),
    getPersonTopicDistribution(name).catch(() => []),
    getPersonBillMatches(name).catch(() => []),
    getPersonComparison(name).catch(() => null),
  ]);
  if (!profile) notFound();

  // 最新政見：優先「最新當選」的參選（= 現任職位的政見，兌現追蹤以此為準）；
  // 全部落選才退回最新有政見者。避免現任市長頁面掛著總統落選政見當「最新」。
  const raceWithPlatform =
    profile.races.find((r) => (r.platform_count || 0) > 0 && r.elected === 1) ??
    profile.races.find((r) => (r.platform_count || 0) > 0);
  const latestPlatforms = raceWithPlatform
    ? await (async () => {
        const { getCandidatePlatforms } = await import("@/lib/api");
        return getCandidatePlatforms(
          raceWithPlatform.candidate_id,
          raceWithPlatform.election_id,
        ).catch(() => []);
      })()
    : [];

  const photoUrl = candidatePhotoUrl(profile.photo_path);
  const latestRace = profile.races[0];
  const winRate = (profile.win_rate * 100).toFixed(0);

  // 現任政黨色作為強調色
  const latestParty = profile.party_history[profile.party_history.length - 1];
  const accent = latestParty
    ? partyColor(latestParty.party, latestParty.color_hex)
    : "#1a1a1a";
  // 用法定就職日判斷，選後到就職前顯示「當選」而不是「現任」
  const termStatuses = profile.races
    .filter((r) => r.elected === 1)
    .map((r) => termStatus(r.election_type, r.election_date));
  const isCurrentlyElected = termStatuses.includes("current");
  const isElect = !isCurrentlyElected && termStatuses.includes("elect");

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-12">
      <header
        className="border-t-4 pb-8 mb-10 pt-6"
        style={{ borderTopColor: accent }}
      >
        <div className="text-sm text-ink-soft mb-4">
          <Link href="/people" className="hover:text-ink">
            ← 政治人物
          </Link>
        </div>
        <div className="flex flex-col sm:flex-row gap-6 items-start">
          {photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photoUrl}
              alt={`${name} 大頭照`}
              className="bulletin-photo w-32 h-40 object-cover object-top border-2 shrink-0"
              style={{ borderColor: accent }}
            />
          ) : (
            <div
              className="w-32 h-40 border-2 flex items-center justify-center shrink-0"
              style={{
                borderColor: accent,
                backgroundColor: `${accent}10`,
              }}
            >
              <span
                className="font-serif text-6xl"
                style={{ color: accent }}
              >
                {name.slice(0, 1)}
              </span>
            </div>
          )}
          <div className="flex-1">
            <div className="flex items-baseline gap-2 mb-2 flex-wrap">
              <p className="text-xs tracking-[0.2em] uppercase text-ink-soft">
                PERSON
              </p>
              {isCurrentlyElected && (
                <span
                  className="text-[10px] px-2 py-0.5 text-paper font-bold tracking-wider"
                  style={{ backgroundColor: accent }}
                >
                  ★ 現任
                </span>
              )}
              {isElect && (
                <span
                  className="text-[10px] px-2 py-0.5 border font-bold tracking-wider"
                  style={{ borderColor: accent, color: accent }}
                >
                  ★ 當選・待就職
                </span>
              )}
            </div>
            <h1
              className="article-title font-serif text-4xl sm:text-5xl font-bold leading-tight mb-3"
              style={{ color: accent }}
            >
              {name}
            </h1>
            {latestRace && (
              <p className="mb-4 text-sm text-ink-soft">
                最新身份：
                {formatElectionLabelShort(
                  latestRace.election_date,
                  latestRace.election_name,
                )}{" "}
                · {latestRace.party_name || "無黨籍"}
                {latestRace.elected === 1 && (
                  <span className="ml-2 text-accent-red font-bold">★</span>
                )}
              </p>
            )}
            <div className="grid grid-cols-3 gap-3 max-w-md">
              <Stat
                label="參選次數"
                value={profile.total_races}
                note={profile.upcoming_races ? `含 ${profile.upcoming_races} 場即將投票` : undefined}
              />
              {profile.decided_races === 0 ? (
                <>
                  <Stat label="當選次數" value="—" />
                  <Stat label="勝選率" value="尚未開票" />
                </>
              ) : (
                <>
                  <Stat label="當選次數" value={profile.total_wins} accent="text-accent-red" />
                  <Stat label="勝選率" value={`${winRate}%`} />
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* ── 選舉公報刊登資料（2026 起；原文照抄）── */}
      {(() => {
        const br = profile.races.find((r) => r.bulletin);
        if (!br || !br.bulletin) return null;
        const b = br.bulletin;
        return (
          <section className="mb-12 border border-rule p-5">
            <h2 className="font-serif text-2xl font-bold mb-1">
              {br.election_date.slice(0, 4)} 選舉公報資料
            </h2>
            <p className="text-xs text-ink-soft mb-4">
              {br.election_name} · {br.district}
              {b.ballot_no != null && <> · 號次 <b className="text-ink">{b.ballot_no}</b></>}
              {b.party_raw && <> · 推薦政黨：{b.party_raw}</>}
            </p>
            <dl className="grid sm:grid-cols-2 gap-x-8 gap-y-4 text-sm">
              {(b.gender || b.birth_date_raw || b.birthplace) && (
                <div className="sm:col-span-2 text-ink-soft">
                  {[b.gender, b.birth_date_raw && `民國 ${b.birth_date_raw} 生`, b.birthplace && `出生地 ${b.birthplace}`]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              )}
              {b.education.length > 0 && (
                <div>
                  <dt className="font-bold mb-1">學歷</dt>
                  <dd><ul className="space-y-0.5">{b.education.map((e, i) => <li key={i}>{e}</li>)}</ul></dd>
                </div>
              )}
              {b.career.length > 0 && (
                <div>
                  <dt className="font-bold mb-1">經歷</dt>
                  <dd><ul className="space-y-0.5">{b.career.map((e, i) => <li key={i}>{e}</li>)}</ul></dd>
                </div>
              )}
            </dl>
            <p className="mt-4 text-xs text-ink-soft">
              候選人自行填報、選委會依法刊登，本站逐字照錄未經改寫。來源：
              <a href={b.source_url} target="_blank" rel="noopener noreferrer" className="underline">
                中選會選舉公報{b.source_page ? `（第 ${b.source_page} 頁）` : ""}
              </a>
            </p>
          </section>
        );
      })()}

      {/* ── 政黨歷程（時間軸）── */}
      {profile.party_history.length > 0 && (
        <section className="mb-12">
          <h2 className="font-serif text-2xl font-bold mb-4">政黨歷程</h2>
          <div className="relative ml-2">
            {/* 垂直線 */}
            <div className="absolute left-1 top-2 bottom-2 w-0.5 bg-rule" />
            <ol className="space-y-4">
              {profile.party_history.map((p, i) => {
                const c = p.color_hex || partyColor(p.party);
                return (
                  <li key={i} className="relative pl-7">
                    <span
                      className="absolute left-0 top-1.5 w-3 h-3 rounded-full border-2 border-paper"
                      style={{ backgroundColor: c }}
                    />
                    <div className="flex items-baseline gap-3 flex-wrap">
                      <span className="text-xs text-ink-soft tabular-nums w-12 shrink-0">
                        {p.from_date.slice(0, 4)}
                      </span>
                      <Link
                        prefetch={false} href={`/parties/${encodeURIComponent(p.party)}`}
                        className="font-medium text-base hover:underline underline-offset-2"
                        style={{ color: c }}
                      >
                        {p.party}
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>
      )}

      {/* ── 政見追蹤 ── */}
      {targets.length > 0 && (() => {
        // 「可追蹤」= 有量化數字、或有進度/子目標的（舊手工資料）
        const trackable = targets.filter(
          (t) =>
            t.target_value != null ||
            (t.children && t.children.length > 0) ||
            t.progress.length > 0,
        );
        // 其餘 = 空泛政見方向（無數字，等同政見原文重述）
        const vague = targets.filter((t) => !trackable.includes(t));

        // trackable 分三類
        const promiseWon = trackable.filter(
          (t) =>
            t.tense !== "past" &&
            t.verification_status !== "not_executed",
        );
        const promiseLost = trackable.filter(
          (t) => t.tense !== "past" && t.verification_status === "not_executed",
        );
        const records = trackable.filter((t) => t.tense === "past");

        const cardGrid = (list: typeof targets) => (
          <div className="grid sm:grid-cols-2 gap-6 mb-3">
            {list.map((t) => (
              <TargetCard key={t.target_id} target={t} />
            ))}
          </div>
        );

        return (
          <section className="mb-12">
            <div className="flex items-baseline justify-between mb-3 gap-4">
              <h2 className="font-serif text-2xl font-bold">政見追蹤</h2>
              <span className="text-xs text-ink-soft px-2 py-1 border border-rule">
                自動抽取 · BETA
              </span>
            </div>
            <p className="text-sm text-ink-soft mb-6 leading-relaxed max-w-3xl">
              聚焦<strong>有量化數字、可追蹤</strong>的承諾與政績。
              承諾依該場選舉是否當選，分「可追蹤」與「未當選未執行」；政績待公開資料查證。
            </p>

            {trackable.length === 0 && (
              <p className="text-sm text-ink-soft border border-rule p-4 mb-6">
                此人政見目前未抽取到具體量化指標（多為原則性主張），詳見下方政見原文。
              </p>
            )}

            {promiseWon.length > 0 && (
              <div className="mb-8">
                <h3 className="font-serif text-lg font-bold mb-3 flex items-baseline gap-3">
                  <span className="text-accent-red">🎯 可追蹤承諾</span>
                  <span className="text-sm text-ink-soft">{promiseWon.length} 項</span>
                </h3>
                {cardGrid(promiseWon)}
              </div>
            )}

            {records.length > 0 && (
              <div className="mb-8">
                <h3 className="font-serif text-lg font-bold mb-3 flex items-baseline gap-3">
                  <span>📜 政績</span>
                  <span className="text-sm text-ink-soft">{records.length} 項</span>
                </h3>
                {cardGrid(records)}
              </div>
            )}

            {promiseLost.length > 0 && (
              <details className="mb-6">
                <summary className="cursor-pointer font-serif text-lg font-bold text-ink-soft hover:text-ink">
                  ✗ 未當選未執行的承諾（{promiseLost.length} 項）
                </summary>
                <div className="mt-3">{cardGrid(promiseLost)}</div>
              </details>
            )}

            {/* 空泛政見方向：收摺、精簡列 */}
            {vague.length > 0 && (
              <details className="mb-2">
                <summary className="cursor-pointer text-sm text-ink-soft hover:text-ink">
                  其他政見方向（{vague.length} 項，無量化數字）
                </summary>
                <ul className="mt-3 grid sm:grid-cols-2 gap-x-6 gap-y-1">
                  {vague.map((t) => (
                    <li
                      key={t.target_id}
                      className="text-sm text-ink-soft border-l-2 border-rule pl-3 py-0.5"
                    >
                      {t.election_date && (
                        <span className="text-[10px] tabular-nums mr-1.5">
                          {t.election_date.slice(0, 4)}
                        </span>
                      )}
                      {t.title}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>
        );
      })()}

      {/* ── 政見 × 立院提案（立委關鍵詞對照） ── */}
      {billMatches.length > 0 && (
        <section className="mb-12">
          <div className="flex items-baseline justify-between mb-3 gap-4">
            <h2 className="font-serif text-2xl font-bold">政見 × 立院提案</h2>
            <span className="text-xs text-ink-soft px-2 py-1 border border-rule">
              關鍵詞自動對照 · BETA
            </span>
          </div>
          <p className="text-sm text-ink-soft mb-6 leading-relaxed max-w-3xl">
            把 2024 競選政見與其第 11 屆立法院<strong>實際提案</strong>做關鍵詞對照
            （資料：立法院開放資料）。「相關提案」代表有在該領域行動，
            <strong>不等於政見已兌現</strong>——請點提案原文自行判讀。
          </p>
          <div className="space-y-5">
            {billMatches.map((m) => (
              <div key={m.item_seq} className="border border-rule p-4 sm:p-5">
                <div className="flex flex-wrap items-baseline gap-2 mb-2">
                  {m.keywords.map((k) => (
                    <span
                      key={k}
                      className="text-[10px] px-1.5 py-0.5 bg-rule/50 text-ink"
                    >
                      {k}
                    </span>
                  ))}
                </div>
                <p className="text-sm leading-relaxed mb-3">
                  <span className="text-ink-soft">政見：</span>
                  {m.item_text.replace(/^\s*\d+[\.、）\)]\s*/, "")}
                </p>
                {m.bills.length === 0 && (
                  <p className="text-sm border-l-2 border-accent-red/60 pl-3 py-1 text-ink-soft">
                    <span className="text-accent-red font-medium">
                      立院尚無相關提案
                    </span>
                    <span className="ml-2 text-xs">
                      （立委職權不只提案——質詢、預算審查、地方爭取不在此對照範圍）
                    </span>
                  </p>
                )}
                <ul className={m.bills.length === 0 ? "hidden" : "space-y-1.5 pl-3 border-l-2 border-rule"}>
                  {m.bills.slice(0, 3).map((b) => (
                    <li key={b.no} className="text-sm flex flex-wrap items-baseline gap-x-2">
                      {b.url ? (
                        <a
                          href={b.url}
                          target="_blank"
                          rel="noreferrer"
                          className="hover:text-accent-red underline-offset-2 hover:underline"
                        >
                          {b.title.replace(/^「|」，請審議案。?$/g, "")}
                        </a>
                      ) : (
                        <span>{b.title.replace(/^「|」，請審議案。?$/g, "")}</span>
                      )}
                      {b.status && (
                        <span className="text-[10px] px-1.5 py-0.5 border border-rule text-ink-soft shrink-0">
                          {b.status}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                {m.bills.length > 3 && (
                  <details className="mt-2 text-xs text-ink-soft">
                    <summary className="cursor-pointer hover:text-accent-red">
                      還有 {m.bills.length - 3} 案
                    </summary>
                    <ul className="mt-1.5 space-y-1 pl-3 border-l border-rule">
                      {m.bills.slice(3).map((b) => (
                        <li key={b.no}>
                          {b.url ? (
                            <a
                              href={b.url}
                              target="_blank"
                              rel="noreferrer"
                              className="hover:text-accent-red underline-offset-2 hover:underline"
                            >
                              {b.title.replace(/^「|」，請審議案。?$/g, "")}
                            </a>
                          ) : (
                            b.title.replace(/^「|」，請審議案。?$/g, "")
                          )}
                          {b.status ? `｜${b.status}` : ""}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── 學經歷（官方立法院資料優先，否則解析公報） ── */}
      {(() => {
        const hasOfficial = !!(profile.edu_official || profile.career_official);
        // 「正總統/副總統」是配對標記不是學經歷；過短者也視為無公報資料
        const bgUsable =
          !!profile.background &&
          profile.background.trim().length >= 20 &&
          !["正總統", "副總統"].includes(profile.background.trim());
        // 維基簡介 fallback（fetch_wiki_background 存於 background_source）
        const wikiBio =
          !hasOfficial && !bgUsable && (profile.background_source || "").length > 50
            ? profile.background_source
            : null;
        if (!hasOfficial && !bgUsable && !wikiBio) return null;
        let edu = "";
        let exp = "";
        let source = "中選會公報";
        if (hasOfficial) {
          // 立法院官方資料：學歷/經歷已乾淨分開
          edu = profile.edu_official || "";
          exp = profile.career_official || "";
          source = profile.official_source || "立法院";
        } else if (bgUsable && profile.background) {
          // fallback：解析亂的公報 OCR
          const text = profile.background
            .replace(/^【.*?】\s*/g, "\n")
            .replace(/^[•．\-]\s*/gm, "");
          const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
          const EDU = /(大學|碩士|博士|學系|學院|高中|中學|小學|科系|系所|學位|EMBA|MBA|專科)/;
          const EXP = /(委員|主任|秘書|律師|醫師|部長|署長|局長|長|議員|市長|縣長|理事|董事|顧問|主席|代表|處長|科長|執行長)/;
          for (const line of lines) {
            if (EDU.test(line) && !EXP.test(line)) edu += (edu ? "\n" : "") + line;
            else exp += (exp ? "\n" : "") + line;
          }
          if (!edu && !exp) exp = profile.background.trim();
        }
        const Block = ({ label, content }: { label: string; content: string }) =>
          content ? (
            <div>
              <p className="text-xs tracking-widest uppercase text-ink-soft mb-1.5">
                {label}
              </p>
              <ul className="text-sm leading-relaxed space-y-1">
                {content
                  .split("\n")
                  .map((l) => l.trim())
                  .filter(Boolean)
                  .map((line, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-ink-soft shrink-0">·</span>
                      <span>{line}</span>
                    </li>
                  ))}
              </ul>
            </div>
          ) : null;
        return (
          <section className="mb-12">
            <h2 className="font-serif text-2xl font-bold mb-4">
              {wikiBio ? "簡介" : "學歷與經歷"}
              {hasOfficial && (
                <span className="ml-3 text-xs font-normal text-green-700 border border-green-600 px-2 py-0.5 align-middle">
                  ✓ 立法院官方
                </span>
              )}
            </h2>
            {wikiBio ? (
              <div className="border border-rule p-5">
                <p className="text-sm leading-[1.9]">{wikiBio}</p>
                <p className="text-xs text-ink-soft mt-3">
                  來源：
                  <a
                    href={`https://zh.wikipedia.org/wiki/${encodeURIComponent(name)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-2 hover:text-accent-red"
                  >
                    中文維基百科 →
                  </a>
                  （自動擷取，官方學經歷待補）
                </p>
              </div>
            ) : (
            <div className="border border-rule p-5 grid sm:grid-cols-2 gap-6">
              <Block label="學歷" content={edu} />
              <Block label="經歷" content={exp} />
            </div>
            )}
            {profile.committees_official && (
              <div className="mt-3 text-xs text-ink-soft">
                <span className="font-medium">所屬委員會：</span>
                {profile.committees_official.split("\n").slice(-2).join("；")}
              </div>
            )}
            {!wikiBio && (
              <p className="text-xs text-ink-soft mt-2">資料來源：{source}</p>
            )}
          </section>
        );
      })()}

      {/* ── 立委問政紀錄 ── */}
      {(profile.proposals_count != null ||
        profile.interpellations_count != null ||
        profile.votes_count != null) && (
        <section className="mb-12">
          <h2 className="font-serif text-2xl font-bold mb-4">
            立委問政紀錄
            <span className="ml-3 text-xs font-normal text-green-700 border border-green-600 px-2 py-0.5 align-middle">
              ✓ 立法院官方
            </span>
          </h2>
          <div className="grid grid-cols-3 gap-4 max-w-2xl">
            {[
              { label: "提案數", value: profile.proposals_count },
              { label: "質詢數", value: profile.interpellations_count },
              { label: "記名表決參與", value: profile.votes_count },
            ].map((s) => (
              <div key={s.label} className="border border-rule p-4">
                <p className="text-xs tracking-widest uppercase text-ink-soft mb-1">
                  {s.label}
                </p>
                <p className="font-serif text-3xl font-bold tabular-nums">
                  {s.value ?? "—"}
                </p>
              </div>
            ))}
          </div>
          <p className="text-xs text-ink-soft mt-2 leading-relaxed">
            本屆任內主導/連署議案、院會質詢、記名表決參與次數。資料來源：立法院開放資料 ly.govapi.tw。
            數量高不代表品質，僅供參考。
          </p>
        </section>
      )}

      {/* ── 人物簡介（維基百科 or 中選會公報） ── */}
      {profile.background_source && (() => {
        const text = profile.background_source;
        const urlMatch = text.match(/https?:\/\/\S+/);
        const url = urlMatch ? urlMatch[0].replace(/\)$/, "") : null;
        const isGazette = text.includes("中選會選舉公報");
        // 取來源說明（公報的「（資料來源：…）」）
        const srcMatch = text.match(/（資料來源：([^）]*)）/);
        const srcText = srcMatch ? srcMatch[1].trim() : null;
        const bodyText = text.replace(/（資料來源：[^）]*）/, "").trim();
        return (
          <section className="mb-12">
            <h2 className="font-serif text-2xl font-bold mb-4">
              {isGazette ? "學歷與經歷" : "維基百科簡介"}
              {isGazette && (
                <span className="ml-3 text-xs font-normal text-green-700 border border-green-600 px-2 py-0.5 align-middle">
                  ✓ 中選會公報
                </span>
              )}
            </h2>
            <div className="border border-rule p-5">
              <p className="leading-[1.85] whitespace-pre-wrap text-sm">
                {bodyText}
              </p>
              <p className="mt-3 text-xs text-ink-soft">
                資料來源：
                {url ? (
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener"
                    className="ml-1 hover:text-accent-red underline-offset-2 hover:underline"
                  >
                    中文維基百科 →
                  </a>
                ) : (
                  <span className="ml-1">{srcText || "中選會選舉公報"}</span>
                )}
              </p>
            </div>
          </section>
        );
      })()}

      {/* ── 最新政見預覽 ── */}
      {latestPlatforms.length > 0 && raceWithPlatform && (
        <section className="mb-12">
          <h2 className="font-serif text-2xl font-bold mb-3 flex items-baseline flex-wrap gap-x-3 gap-y-1">
            {raceWithPlatform.elected === 1 ? "現任職位政見" : "最新參選政見"}
            <span className="text-sm text-ink-soft font-normal">
              {raceWithPlatform.election_date.slice(0, 4)}{" "}
              {raceWithPlatform.election_name}
              {raceWithPlatform.district ? `｜${raceWithPlatform.district}` : ""}
            </span>
            {raceWithPlatform.elected === 1 ? (
              <span className="text-[10px] px-1.5 py-0.5 bg-accent-red text-paper font-bold tracking-wider">
                ★ 當選
              </span>
            ) : (
              <span className="text-[10px] px-1.5 py-0.5 border border-rule text-ink-soft">
                未當選
              </span>
            )}
          </h2>
          <div className="border border-rule p-5 space-y-3 bg-rule/10">
            {latestPlatforms.slice(0, 3).map((p) => (
              <div key={p.seq} className="border-l-2 border-rule pl-3">
                <p className="whitespace-pre-wrap leading-[1.85] text-sm">
                  {(p.content || "").slice(0, 500)}
                  {(p.content || "").length > 500 ? "…" : ""}
                </p>
                {p.note?.includes("人工潤稿") && (
                  <span className="mt-1.5 inline-block bg-accent-red/15 text-accent-red border border-accent-red/30 px-1.5 py-0.5 text-[10px]">
                    人工潤稿
                  </span>
                )}
              </div>
            ))}
            <Link
              href={`/platforms?election=${raceWithPlatform.election_id}${raceWithPlatform.district ? `&district=${encodeURIComponent(raceWithPlatform.district)}` : ""}`}
              className="inline-block text-sm hover:text-accent-red underline-offset-2 hover:underline mt-1"
              style={{ color: accent }}
            >
              查看完整政見 →
            </Link>
          </div>
        </section>
      )}

      {/* ── 政見主題分布（雷達圖） ── */}
      {topicDist.length > 0 && (
        <section className="mb-12">
          <h2 className="font-serif text-2xl font-bold mb-4">
            政見主題分布
            <span className="ml-3 text-sm text-ink-soft font-normal">
              {topicDist.length} 個主題
            </span>
          </h2>
          <div className="border border-rule p-5">
            <TopicRadar data={topicDist} accent={accent} />
          </div>
        </section>
      )}

      {/* ── 跨屆政見對照 ── */}
      {comparison && (
        <section className="mb-12">
          <div className="flex items-baseline justify-between flex-wrap gap-2 mb-2">
            <h2 className="font-serif text-2xl font-bold">跨屆政見對照</h2>
            <p className="text-xs text-ink-soft">
              同類型選舉前後兩屆，政見原文並列＋主題增減
            </p>
          </div>
          {/* 主題增減 */}
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs mb-5 border-y border-rule py-3">
            {comparison.topics_continued.length > 0 && (
              <span>
                <span className="text-ink-soft mr-1.5">延續</span>
                {comparison.topics_continued.map((t) => (
                  <span key={t} className="inline-block mr-1 px-1.5 py-0.5 border border-rule">{t}</span>
                ))}
              </span>
            )}
            {comparison.topics_added.length > 0 && (
              <span>
                <span className="text-accent-red mr-1.5">＋新增</span>
                {comparison.topics_added.map((t) => (
                  <span key={t} className="inline-block mr-1 px-1.5 py-0.5 border border-accent-red/50 text-accent-red">{t}</span>
                ))}
              </span>
            )}
            {comparison.topics_dropped.length > 0 && (
              <span>
                <span className="text-ink-soft mr-1.5">－不再提</span>
                {comparison.topics_dropped.map((t) => (
                  <span key={t} className="inline-block mr-1 px-1.5 py-0.5 border border-rule text-ink-soft line-through decoration-ink-soft/60">{t}</span>
                ))}
              </span>
            )}
          </div>
          <div className="grid md:grid-cols-2 gap-6">
            {[comparison.older, comparison.newer].map((side, i) => (
              <article key={side.election_id} className="border border-rule p-4">
                <div className="flex items-baseline gap-2 mb-3 pb-2 border-b border-rule">
                  <span className="font-serif text-xl font-bold tabular-nums">
                    {side.date.slice(0, 4)}
                  </span>
                  <Link
                    href={`/elections/${side.election_id}`}
                    className="text-sm hover:underline underline-offset-4"
                  >
                    {side.election_name}
                  </Link>
                  <span
                    className={
                      "ml-auto text-xs px-1.5 py-0.5 border " +
                      (side.elected === 1
                        ? "border-accent-red text-accent-red"
                        : "border-rule text-ink-soft")
                    }
                  >
                    {side.elected === 1 ? "★ 當選" : "未當選"}
                  </span>
                </div>
                <p className="text-sm leading-[1.9] whitespace-pre-wrap max-h-[32rem] overflow-y-auto">
                  {side.content}
                </p>
              </article>
            ))}
          </div>
          <p className="mt-2 text-[10px] text-ink-soft">
            主題增減依本站 14 主題關鍵字自動標注，僅供快速比對；請以左右政見原文為準。
          </p>
        </section>
      )}

      {/* ── 財產申報 ── */}
      {(profile.asset_declarations?.length ?? 0) > 0 && (
        <section className="mb-12">
          <h2 className="font-serif text-2xl font-bold mb-1">財產申報</h2>
          <p className="text-xs text-ink-soft mb-4 leading-relaxed">
            參選時依法向中選會申報的財產，原件為掃描 PDF。下表只轉錄申報表各節印好的合計，
            是申報人與配偶、未成年子女合併的數字；股票、債券依法填面額，不是市值。
            縣市長逐欄以人工對照原件；議員以兩套文字辨識讀出相同數字才收錄，手寫或不清的欄位留空。點頁碼可開原件核對。
          </p>
          <div className="border-t-2 border-ink">
            {profile.asset_declarations!.map((ad) => (
              <article key={ad.decl_id} className="py-3 border-b border-rule">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="font-serif text-xl tabular-nums">{ad.date.slice(0, 4)}</span>
                  <span className="font-medium">{ad.election_type}</span>
                  <span className="text-xs text-ink-soft">{ad.district}</span>
                  {ad.correction_no > 0 && (
                    <span className="text-[10px] px-1.5 py-0.5 border border-rule text-ink-soft">
                      第 {ad.correction_no} 次更正
                    </span>
                  )}
                  <a
                    href={ad.pdf_url}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-auto text-sm underline underline-offset-2 hover:text-accent-red"
                  >
                    申報表 PDF →
                  </a>
                </div>
                {ad.totals ? (
                  <>
                    <AssetTotals totals={ad.totals} pages={ad.totals_pages ?? {}} pdf={ad.pdf_url} />
                    {ad.totals_note && (
                      <p className="mt-2 text-xs text-ink-soft">說明：{ad.totals_note}</p>
                    )}
                  </>
                ) : (
                  <p className="mt-1 text-xs text-ink-soft">金額整理中，請先看原件 PDF。</p>
                )}
                <p className="mt-1 text-[11px] text-ink-soft">
                  中選會 {ad.announced_at} 公告 ·{" "}
                  <a
                    href={ad.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-2 hover:text-accent-red"
                  >
                    公告查詢頁
                  </a>
                  {ad.name_variant === 1 &&
                    ` · 申報公告寫作「${ad.declared_name}」，與候選人名冊差一字`}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* ── 議會書面質詢 ── */}
      {(profile.council_questions?.length ?? 0) > 0 && (
        <section className="mb-12">
          <h2 className="font-serif text-2xl font-bold mb-1">議會書面質詢</h2>
          <p className="text-xs text-ink-soft mb-4 leading-relaxed">
            議員以書面向市府提出的質詢，依議會電子公報檢索系統逐筆計數（聯名提出的每位議員各算一件）。
            只計書面質詢，不含大會口頭質詢與提案；件數多寡不等於問政品質，可點來源看題目內容。
          </p>
          <div className="border-t-2 border-ink">
            {profile.council_questions!.map((q) => (
              <CouncilQuestions key={`${q.council}-${q.term}`} q={q} />
            ))}
          </div>
        </section>
      )}

      {/* ── 競選政治獻金 ── */}
      {(profile.political_donations?.length ?? 0) > 0 && (
        <section className="mb-12">
          <h2 className="font-serif text-2xl font-bold mb-1">競選政治獻金</h2>
          <p className="text-xs text-ink-soft mb-4 leading-relaxed">
            參選人依政治獻金法向監察院申報的競選經費收支結算表，數字照申報原樣。
            下方列出營利事業、人民團體與政黨的捐贈；個人捐贈者不列姓名。
            2026 年選舉的報告書依法在投票日後三個月內申報，監察院公開後再補上。
          </p>
          <div className="border-t-2 border-ink">
            {profile.political_donations!.map((pd) => (
              <DonationReport key={pd.report_id} pd={pd} />
            ))}
          </div>
        </section>
      )}

      {/* ── 罷免紀錄 ── */}
      {(profile.recalls?.length ?? 0) > 0 && (
        <section className="mb-12">
          <h2 className="font-serif text-2xl font-bold mb-4">罷免紀錄</h2>
          <div className="border-t-2 border-ink">
            {profile.recalls!.map((rc) => {
              const valid = rc.agree_votes + rc.disagree_votes;
              const agreePct = ((rc.agree_votes / valid) * 100).toFixed(1);
              return (
                <article
                  key={`${rc.election_id}-${rc.date}`}
                  className="py-4 border-b border-rule"
                >
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-1">
                    <span className="font-serif text-xl tabular-nums">
                      {rc.date.slice(0, 4)}
                    </span>
                    <Link
                      href={`/elections/${rc.election_id}`}
                      className="hover:underline underline-offset-4 font-medium"
                    >
                      {rc.election_name}
                    </Link>
                    <span className="text-xs text-ink-soft">
                      {rc.target_office}
                      {rc.district ? ` · ${cleanDistrict(rc.district) || rc.district}` : ""}
                    </span>
                    <span
                      className={
                        "ml-auto text-sm font-bold " +
                        (rc.passed ? "text-accent-red" : "text-ink-soft")
                      }
                    >
                      {rc.passed ? "罷免通過" : "罷免否決"}
                    </span>
                  </div>
                  <p className="text-sm text-ink-soft tabular-nums">
                    同意 {rc.agree_votes.toLocaleString("zh-TW")}（{agreePct}%）／不同意{" "}
                    {rc.disagree_votes.toLocaleString("zh-TW")}
                    {rc.threshold_votes != null &&
                      ` ・門檻 ${rc.threshold_votes.toLocaleString("zh-TW")}`}
                    {rc.threshold_met === 1 && (
                      <span className="ml-2 text-[10px] px-1.5 py-0.5 border border-accent-red text-accent-red">
                        同意達門檻
                      </span>
                    )}
                    <a
                      href={rc.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="ml-2 underline underline-offset-2 hover:text-accent-red"
                    >
                      中選會 →
                    </a>
                  </p>
                  {rc.note && (
                    <p className="mt-1 text-[11px] text-ink-soft">註：{rc.note}</p>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* ── 歷次參選紀錄 ── */}
      <section className="mb-12">
        <h2 className="font-serif text-2xl font-bold mb-4">歷次參選紀錄</h2>
        <div className="border-t-2 border-ink">
          {profile.races.map((r, i) => {
            const districtLabel = cleanDistrict(r.district) || r.district || "";
            const color = partyColor(r.party_name, r.color_hex);
            const elected = r.elected === 1;
            return (
              <article
                key={`${r.election_id}-${i}`}
                className="grid grid-cols-12 gap-3 py-4 border-b border-rule items-baseline"
              >
                <div className="col-span-3 sm:col-span-2 font-serif text-xl tabular-nums">
                  {r.election_date.slice(0, 4)}
                </div>
                <div className="col-span-9 sm:col-span-5">
                  <Link
                    href={`/elections/${r.election_id}`}
                    className="hover:underline underline-offset-4 font-medium"
                  >
                    {TYPE_ZH[r.election_type] || r.election_type}
                    {r.election_description && (
                      <span className="ml-1 text-ink-soft text-xs">
                        ({r.election_description})
                      </span>
                    )}
                  </Link>
                  {districtLabel && (
                    <div className="text-sm text-ink-soft mt-0.5">
                      {districtLabel}
                    </div>
                  )}
                  {r.background &&
                    (r.background.includes("罷免") ||
                      r.background.includes("辭職") ||
                      r.background.includes("撤銷") ||
                      r.background.includes("解職") ||
                      r.background.includes("判刑")) && (
                      <div className="text-xs text-accent-red mt-1">
                        ⚠ {r.background}
                      </div>
                    )}
                  {r.election_type === "presidential" &&
                    r.counties_total &&
                    r.counties_total > 0 && (
                      <details className="text-xs text-ink-soft mt-1">
                        <summary
                          className="cursor-pointer hover:text-ink select-none"
                          style={{ color }}
                        >
                          勝選 {r.counties_won?.length ?? 0} / {r.counties_total}{" "}
                          縣市
                        </summary>
                        <div className="mt-1 leading-relaxed">
                          {(r.counties_won ?? []).join("、") || "—"}
                        </div>
                      </details>
                    )}
                </div>
                <div className="col-span-6 sm:col-span-3 text-sm">
                  <PartyLink name={r.party_name} color={color} />
                  {elected && (
                    <span className="ml-2 text-xs text-accent-red font-bold">
                      ★ 當選
                    </span>
                  )}
                </div>
                <div className="col-span-6 sm:col-span-2 text-sm tabular-nums text-right">
                  {r.votes != null && r.votes > 0
                    ? `${formatVotes(r.votes)} 票`
                    : "—"}
                </div>
                {(r.platform_count > 0 || r.image_count > 0) ? (
                  <div className="col-span-12">
                    <Link
                      href={`/platforms?election=${r.election_id}${
                        r.district
                          ? "&district=" + encodeURIComponent(r.district)
                          : ""
                      }`}
                      className="text-xs underline underline-offset-2 text-ink-soft hover:text-accent-red"
                    >
                      看政見（文字 {r.platform_count} 條 + 圖片 {r.image_count} 張）
                    </Link>
                  </div>
                ) : (
                  <div className="col-span-12 text-xs text-ink-soft">
                    此次未在公報刊登政見（從缺）
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
  accent = "text-ink",
  note,
}: {
  label: string;
  value: number | string;
  accent?: string;
  note?: string;
}) {
  return (
    <div className="border border-rule p-2">
      <p className="text-[10px] tracking-widest uppercase text-ink-soft mb-1 whitespace-nowrap">
        {label}
      </p>
      <p className={`font-serif text-2xl font-bold tabular-nums ${accent}`}>
        {value}
      </p>
      {note && <p className="text-[10px] text-ink-soft mt-0.5">{note}</p>}
    </div>
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ name: string }>;
}) {
  const { name: encodedName } = await params;
  const name = decodeURIComponent(encodedName);
  return { title: `${name} · 正至` };
}

const ASSET_GROUPS: { title: string; rows: { key: string; label: string; count?: boolean; sub?: boolean }[] }[] = [
  {
    title: "不動產與動產（筆數）",
    rows: [
      { key: "land_count", label: "土地", count: true },
      { key: "building_count", label: "建物", count: true },
      { key: "car_count", label: "汽車", count: true },
      { key: "ship_count", label: "船舶", count: true },
      { key: "aircraft_count", label: "航空器", count: true },
    ],
  },
  {
    title: "現金與存款",
    rows: [
      { key: "cash", label: "現金（手邊現鈔、旅行支票）" },
      { key: "deposits", label: "存款（銀行帳戶）" },
    ],
  },
  {
    title: "有價證券",
    rows: [
      { key: "securities_total", label: "有價證券合計" },
      { key: "stocks", label: "股票（面額）", sub: true },
      { key: "bonds", label: "債券（面額）", sub: true },
      { key: "funds", label: "基金受益憑證", sub: true },
      { key: "other_securities", label: "其他有價證券", sub: true },
    ],
  },
  {
    title: "其他財產與債務",
    rows: [
      { key: "valuables", label: "珠寶、古董、字畫等" },
      { key: "insurance_count", label: "保險", count: true },
      { key: "virtual_assets", label: "虛擬資產" },
      { key: "claims", label: "債權" },
      { key: "business_investment", label: "事業投資" },
      { key: "debts", label: "債務" },
    ],
  },
];

const fmtYuan = (v: number) => `${Math.round(v).toLocaleString("zh-TW")} 元`;

function AssetTotals({
  totals,
  pages,
  pdf,
}: {
  totals: Record<string, number>;
  pages: Record<string, number>;
  pdf: string;
}) {
  const head: [string, string][] = [
    ["存款", "deposits"],
    ["有價證券", "securities_total"],
    ["債務", "debts"],
  ];
  return (
    <div className="mt-3">
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2 tabular-nums">
        {head.map(([label, key]) => (
          <div key={key}>
            <dt className="text-[11px] text-ink-soft">{label}</dt>
            <dd className={"font-medium " + (key === "debts" && totals[key] > 0 ? "text-accent-red" : "")}>
              {totals[key] != null ? fmtYuan(totals[key]) : <span className="text-ink-soft text-xs">未填，見下方說明</span>}
            </dd>
          </div>
        ))}
        <div>
          <dt className="text-[11px] text-ink-soft">土地／建物</dt>
          <dd className="font-medium">
            {totals.land_count ?? "—"} 筆／{totals.building_count ?? "—"} 筆
          </dd>
        </div>
      </dl>
      <details className="mt-2 group">
        <summary className="cursor-pointer text-xs text-ink-soft underline underline-offset-2 hover:text-accent-red select-none">
          <span className="group-open:hidden">展開全部 18 項</span>
          <span className="hidden group-open:inline">收合</span>
        </summary>
        <table className="mt-2 w-full text-sm tabular-nums">
          {ASSET_GROUPS.map((g) => (
            <tbody key={g.title}>
              <tr>
                <th colSpan={3} className="pt-3 pb-1 text-left text-[11px] font-medium text-ink-soft">
                  {g.title}
                </th>
              </tr>
              {g.rows.map((r) => {
                const v = totals[r.key];
                return (
                  <tr key={r.key} className="border-b border-rule/60">
                    <td className={"py-1 pr-2 text-ink-soft " + (r.sub ? "pl-4 text-xs" : "")}>{r.label}</td>
                    <td
                      className={
                        "py-1 px-2 text-right " + (r.key === "debts" && v > 0 ? "text-accent-red" : "")
                      }
                    >
                      {v == null ? (
                        <span className="text-xs text-ink-soft">未填</span>
                      ) : r.count ? (
                        `${v} 筆`
                      ) : (
                        fmtYuan(v)
                      )}
                    </td>
                    <td className="py-1 pl-2 text-right text-[11px] w-10">
                      {pages[r.key] != null && (
                        <a
                          href={`${pdf}#page=${pages[r.key]}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-ink-soft underline underline-offset-2 hover:text-accent-red"
                        >
                          p.{pages[r.key]}
                        </a>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      </details>
    </div>
  );
}

const KIND_LABEL: Record<string, string> = {
  business: "營利事業",
  civic_group: "人民團體",
  party: "政黨",
};

function DonationBars({ items, sum }: { items: [string, number | null][]; sum: number }) {
  return (
    <ul className="space-y-1 text-sm tabular-nums">
      {items
        .filter(([, v]) => (v ?? 0) > 0)
        .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
        .map(([label, v]) => (
          <li key={label} className="grid grid-cols-[5.5rem_1fr_6rem] gap-2 items-center">
            <span className="text-ink-soft">{label}</span>
            <span className="bg-rule h-2">
              <span className="block h-2 bg-ink" style={{ width: `${sum ? ((v ?? 0) / sum) * 100 : 0}%` }} />
            </span>
            <span className="text-right">{fmtYuan(v ?? 0)}</span>
          </li>
        ))}
    </ul>
  );
}

function DonationReport({ pd }: { pd: PersonPoliticalDonation }) {
  const income: [string, number | null][] = [
    ["個人", pd.inc_individual],
    ["營利事業", pd.inc_business],
    ["政黨", pd.inc_party],
    ["人民團體", pd.inc_civic_group],
    ["匿名", pd.inc_anonymous],
    ["其他", pd.inc_other],
  ];
  const expense: [string, number | null][] = [
    ["宣傳", pd.exp_publicity],
    ["人事", pd.exp_personnel],
    ["雜支", pd.exp_misc],
    ["集會", pd.exp_rally],
    ["競選辦事處", pd.exp_office],
    ["宣傳車", pd.exp_vehicle],
    ["交通旅運", pd.exp_travel],
    ["公共關係", pd.exp_pr],
    ["返還捐贈", pd.exp_refund],
    ["繳庫", pd.exp_treasury],
  ];
  const total = pd.income_total || 0;
  return (
    <article className="py-4 border-b border-rule">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-3">
        <span className="font-medium">{pd.election_name}</span>
        <a
          href={pd.dataset_url}
          target="_blank"
          rel="noreferrer"
          className="ml-auto text-sm underline underline-offset-2 hover:text-accent-red"
        >
          監察院開放資料 →
        </a>
      </div>
      <div className="grid sm:grid-cols-2 gap-6">
        <div>
          <p className="text-sm mb-2">
            收入 <strong className="tabular-nums">{fmtYuan(total)}</strong>
          </p>
          <DonationBars items={income} sum={total} />
        </div>
        <div>
          <p className="text-sm mb-2">
            支出 <strong className="tabular-nums">{fmtYuan(pd.expense_total ?? 0)}</strong>
          </p>
          <DonationBars items={expense} sum={pd.expense_total ?? 0} />
        </div>
      </div>
      {pd.top_donors.length > 0 && (
        <details className="mt-3">
          <summary className="text-sm cursor-pointer hover:text-accent-red">
            團體捐贈者（共 {pd.n_org_donors} 個，列出金額最高的 {pd.top_donors.length} 個）
          </summary>
          <ul className="mt-2 text-sm tabular-nums divide-y divide-rule">
            {pd.top_donors.map((d) => (
              <li key={`${d.kind}-${d.donor_name}`} className="py-1 flex gap-3">
                <span className="text-xs text-ink-soft w-16 shrink-0">{KIND_LABEL[d.kind] ?? d.kind}</span>
                <span className="flex-1">{d.donor_name}</span>
                <span>{fmtYuan(d.amount)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="mt-2 text-[11px] text-ink-soft">
        申報日期 {pd.filed_on ? `民國 ${pd.filed_on.slice(0, -4)}/${pd.filed_on.slice(-4, -2)}/${pd.filed_on.slice(-2)}` : "—"} · 餘額 {fmtYuan(pd.balance ?? 0)}
      </p>
    </article>
  );
}

function CouncilQuestions({ q }: { q: PersonCouncilQuestions }) {
  const max = q.by_dept[0]?.n ?? 0;
  return (
    <article className="py-4 border-b border-rule">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-3">
        <span className="font-medium">
          {q.council} 第 {q.term} 屆
        </span>
        <a
          href={q.source_url}
          target="_blank"
          rel="noreferrer"
          className="ml-auto text-sm underline underline-offset-2 hover:text-accent-red"
        >
          電子公報檢索 →
        </a>
      </div>
      <p className="text-sm mb-3">
        書面質詢 <strong className="tabular-nums text-lg">{q.count.toLocaleString("zh-TW")}</strong> 件
        {q.count === 0 && (
          <span className="text-ink-soft">
            {" "}· 檢索系統查無此屆以本人名義提出的書面質詢（中途離職、未提出書面質詢，或系統未收錄都有可能）
          </span>
        )}
        {q.count > 0 && (
          <span className="text-ink-soft">
            {" "}· 在 {q.n_councillors} 位有提出書面質詢的議員中排第 {q.rank}
            {q.median_all != null && `（中位數 ${q.median_all} 件）`}
          </span>
        )}
      </p>
      {q.by_dept.length > 0 && (
        <ul className="space-y-1 text-sm tabular-nums mb-3 max-w-md">
          {q.by_dept.map((d) => (
            <li key={d.dept} className="grid grid-cols-[5.5rem_1fr_3rem] gap-2 items-center">
              <span className="text-ink-soft">{d.dept}</span>
              <span className="bg-rule h-2">
                <span className="block h-2 bg-ink" style={{ width: `${max ? (d.n / max) * 100 : 0}%` }} />
              </span>
              <span className="text-right">{d.n}</span>
            </li>
          ))}
        </ul>
      )}
      {q.recent.length > 0 && (
        <details>
          <summary className="text-sm cursor-pointer hover:text-accent-red">最近的質詢題目</summary>
          <ul className="mt-2 text-sm divide-y divide-rule">
            {q.recent.map((r, i) => (
              <li key={i} className="py-1 flex gap-3">
                <span className="text-xs text-ink-soft tabular-nums w-20 shrink-0">{r.asked_on}</span>
                <span className="text-xs text-ink-soft w-16 shrink-0">{r.dept}</span>
                <span>{r.title}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  );
}
