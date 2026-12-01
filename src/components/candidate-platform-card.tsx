import Link from "next/link";
import {
  getCandidatePlatformImages,
  getCandidatePlatformSources,
  bulletinImageUrl,
  candidatePhotoUrl,
  sourceLocalPathUrl,
} from "@/lib/api";
import type { CandidatePlatformStatus, Platform } from "@/lib/types";
import { partyColor, formatVotes, votePct } from "@/lib/format";
import { PartyLink } from "@/components/entity-links";

export async function CandidatePlatformCard({
  status,
  platforms,
  electionId,
  districtLabel,
  districtTotalVotes,
  runningMate,
}: {
  status: CandidatePlatformStatus;
  platforms: Platform[];
  electionId: number;
  districtLabel: string;
  districtTotalVotes?: number;
  // 總統選舉：同組副手（併入同一張卡）
  runningMate?: { status: CandidatePlatformStatus; platforms: Platform[] };
}) {
  const [images, sources] = await Promise.all([
    status.image_count > 0
      ? getCandidatePlatformImages(status.candidate_id, electionId).catch(() => [])
      : Promise.resolve([]),
    getCandidatePlatformSources(status.candidate_id, electionId).catch(() => []),
  ]);

  const color = partyColor(status.party_name, status.color_hex);
  const elected = status.elected === 1;
  const hasText = status.platform_count > 0;
  const hasImage = status.image_count > 0;
  // 2026：公報有刊登，但政見尚未整理進來（多為印成圖片）——不是「未刊登」
  const pending = !hasText && !hasImage && !!status.bulletin_url;
  const bulletinHref = status.bulletin_url
    ? `${status.bulletin_url}#page=${status.bulletin_page ?? 1}`
    : null;
  const noContent = !hasText && !hasImage && !pending;

  const photoUrl = candidatePhotoUrl(status.photo_path);

  return (
    <article className="border-t-2 border-ink pt-8 relative">
      {/* ── Header ── */}
      <header className="flex gap-4 mb-5">
        {/* 照片 */}
        {photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photoUrl}
            alt={`${status.candidate_name} 大頭照`}
            className="bulletin-photo w-20 h-24 sm:w-24 sm:h-28 object-cover object-top border border-rule shrink-0"
            loading="lazy"
          />
        ) : (
          <div className="w-20 h-24 sm:w-24 sm:h-28 border border-rule shrink-0 bg-rule/30 flex items-center justify-center">
            <span className="font-serif text-3xl text-ink-soft">
              {status.candidate_name.slice(0, 1)}
            </span>
          </div>
        )}
        {/* 文字資訊 */}
        <div className="flex-1 flex flex-wrap items-baseline gap-x-4 gap-y-2 min-w-0">
          {elected && (
            <span className="text-accent-red font-serif text-sm font-bold">
              ★ 當選
            </span>
          )}
          <h2 className="font-serif text-3xl sm:text-4xl font-bold leading-tight">
            <Link
              prefetch={false} href={`/people/${encodeURIComponent(status.candidate_name)}`}
              className="hover:underline underline-offset-4"
              style={{ color }}
            >
              {status.candidate_name}
            </Link>
          </h2>
          <span className="text-sm">
            <PartyLink name={status.party_name} />
          </span>
          {districtLabel && (
            <span className="text-sm text-ink-soft">· {districtLabel}</span>
          )}
          {runningMate && (
            <span className="text-sm text-ink-soft">
              · 副手{" "}
              <Link
                prefetch={false} href={`/people/${encodeURIComponent(runningMate.status.candidate_name)}`}
                className="hover:underline underline-offset-4"
                style={{ color }}
              >
                {runningMate.status.candidate_name}
              </Link>
            </span>
          )}
          {status.votes != null && status.votes > 0 && (
            <span className="text-sm text-ink-soft">
              · 得票 {formatVotes(status.votes)}
              {(() => {
                const pct = votePct(status.votes, districtTotalVotes);
                return pct ? (
                  <span className="ml-1 text-accent-red">（{pct}）</span>
                ) : null;
              })()}
            </span>
          )}
          {/* status pill */}
          <span className="ml-auto text-xs px-2 py-1 border border-rule">
            {hasText
              ? `文字政見 ${status.platform_count} 條`
              : hasImage
                ? `圖片政見 ${status.image_count} 張`
                : pending
                  ? "政見整理中"
                  : "未刊登政見"}
          </span>
        </div>
      </header>

      {/* ── 文字政見 ── */}
      {hasText && <PlatformList platforms={platforms} />}

      {/* ── 副手政見（總統選舉） ── */}
      {runningMate && runningMate.platforms.length > 0 && (
        <div className="mb-6 border-l-2 border-rule pl-4">
          <p className="text-sm font-medium text-ink-soft mb-3">
            副手政見 · {runningMate.status.candidate_name}
          </p>
          <PlatformList platforms={runningMate.platforms} />
        </div>
      )}

      {/* ── 圖片政見 ── */}
      {hasImage && (
        <div className="space-y-4 mb-6">
          {!hasText && (
            <p className="text-sm text-ink-soft italic">
              以下為選舉公報政見欄<strong>原圖</strong>（多為圖片排版，文字無法直接擷取）：
            </p>
          )}
          {images.map((img) => (
            <figure key={img.local_path} className="border border-rule bg-paper max-w-3xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={bulletinImageUrl(img.local_path)}
                alt={`${status.candidate_name} 政見圖檔`}
                className="w-full h-auto p-2"
                loading="lazy"
              />
              {/* 已有經雙通道驗證的文字政見時，不再附較粗糙的 OCR 文字 */}
              {img.ocr_text && !hasText && (
                <details className="border-t border-rule p-3 text-sm group">
                  <summary className="cursor-pointer hover:text-accent-red list-none flex items-baseline gap-2 text-ink-soft">
                    <span className="transition-transform group-open:rotate-90">›</span>
                    <span className="font-medium">展開政見文字</span>
                    <span className="text-xs">
                      （由 OCR 自動辨識，{img.ocr_text.length} 字）
                    </span>
                  </summary>
                  <div className="mt-3 whitespace-pre-wrap leading-[1.85] text-ink">
                    {img.ocr_text}
                  </div>
                  <p className="mt-3 text-xs text-ink-soft border-t border-rule pt-2">
                    ⚠️ 文字由電腦自動辨識，可能有誤。請以上方原圖為準。
                  </p>
                </details>
              )}
            </figure>
          ))}
        </div>
      )}

      {/* ── 公報有刊登、政見整理中 ── */}
      {pending && bulletinHref && (
        <p className="mb-6 p-4 border-l-2 border-rule bg-paper text-ink-soft leading-relaxed">
          此候選人的政見<strong>已刊登於選舉公報</strong>，多為圖片排版，網站仍在整理中。
          請先看{" "}
          <a href={bulletinHref} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-ink">
            公報原檔第 {status.bulletin_page ?? 1} 頁 →
          </a>
        </p>
      )}

      {/* ── 完全未繳 ── */}
      {noContent && (
        <p className="mb-6 p-4 border-l-2 border-accent-red bg-paper text-ink-soft leading-relaxed">
          此候選人<strong>未於中選會選舉公報刊登任何政見內容</strong>。
          公報之政見刊登屬候選人自由意願，民眾可至選舉公報原檔查證。
        </p>
      )}

      {/* ── 資料來源 ── */}
      {sources.length > 0 && (
        <details className="group text-sm text-ink-soft">
          <summary className="cursor-pointer hover:text-ink list-none flex items-center gap-1">
            <span className="transition-transform group-open:rotate-90">›</span>
            資料來源（{sources.length}）
          </summary>
          <ul className="mt-3 space-y-2 pl-4 border-l border-rule">
            {sources.map((s, i) => {
              const href = s.url || (s.local_path ? sourceLocalPathUrl(s.local_path) : null);
              return (
                <li key={i}>
                  {href ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                      className="underline underline-offset-2 hover:text-ink"
                    >
                      {s.description || s.source_type} →
                    </a>
                  ) : (
                    <span>{s.description || s.source_type}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </article>
  );
}

// 文字政見清單（正、副手共用）
function PlatformList({ platforms }: { platforms: Platform[] }) {
  // 可驗證性標注：本政見抽出的量化承諾數（0 = 無法客觀檢驗）
  const targetCount = platforms.reduce((n, p) => n + (p.target_count ?? 0), 0);
  const hasCountInfo = platforms.some((p) => p.target_count != null);
  return (
    <>
      {hasCountInfo && (
        <p className="mb-3 -mt-1">
          {targetCount > 0 ? (
            <span className="inline-block text-[11px] px-2 py-0.5 border border-ink/40 text-ink-soft">
              ✓ 含 {targetCount} 條可驗證承諾（有數字或可查核事實）
            </span>
          ) : (
            <span
              className="inline-block text-[11px] px-2 py-0.5 border border-accent-red/50 text-accent-red/90"
              title="量化抽取未在此政見找到具體數字、期限或可查核事實；此類政見難以客觀追蹤兌現"
            >
              ⚠ 未抽出可驗證承諾——內容無具體數字或期限
            </span>
          )}
        </p>
      )}
      <ol className="space-y-4 mb-6 list-none pl-0">
      {platforms.map((p) => {
        // 若內文本身已是「1. 2. 3.」條列，就不顯示外層 seq 避免重複
        const contentIsNumbered = /^\s*\d+[\.\)、]/.test(p.content || "");
        return (
          <li key={p.seq} className="flex gap-4">
            {!contentIsNumbered && (
              <span className="font-serif text-2xl text-ink-soft tabular-nums shrink-0 min-w-[2ch]">
                {p.seq}.
              </span>
            )}
            <div className="flex-1">
              <p className="leading-[1.85] whitespace-pre-wrap">{p.content}</p>
              {(p.source_url || p.note || p.content_raw) && (() => {
                // 解析 note: 找出 tag (含 [人工潤稿] / [OCR 清理] 等) 與來源說明
                const note = p.note || "";
                const tags = note.match(/\[[^\]]+\]/g) || [];
                // 「來源：」之後當 source text
                const srcMatch = note.match(/來源[：:]\s*(.+?)(?:\s*·\s*\[|$)/);
                const sourceText = srcMatch ? srcMatch[1].trim() : null;
                return (
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink-soft">
                    {tags.map((t, ti) => {
                      const isPolish = t.includes("人工潤稿");
                      const isClean = t.includes("OCR");
                      const isSplit = t.includes("拆條");
                      return (
                        <span
                          key={ti}
                          className={
                            "inline-block px-1.5 py-0.5 text-[10px] " +
                            (isPolish
                              ? "bg-accent-red/15 text-accent-red border border-accent-red/30"
                              : isClean || isSplit
                                ? "bg-rule/60 text-ink"
                                : "bg-rule/40 text-ink-soft")
                          }
                        >
                          {isPolish ? "人工潤稿" : isClean ? "OCR 清理" : isSplit ? "自動拆條" : t.replace(/[\[\]]/g, "")}
                        </span>
                      );
                    })}
                    {sourceText && (
                      <span className="text-ink-soft">來源：{sourceText}</span>
                    )}
                    {p.source_url && (
                      <a
                        href={p.source_url}
                        target="_blank"
                        rel="noopener"
                        className="hover:text-accent-red underline-offset-4 hover:underline"
                      >
                        原始公報 →
                      </a>
                    )}
                  </div>
                );
              })()}
              {p.content_raw && p.content_raw !== p.content && (
                <details className="mt-2">
                  <summary className="text-[11px] text-ink-soft cursor-pointer hover:text-accent-red">
                    顯示原始 OCR
                  </summary>
                  <pre className="mt-1 p-2 bg-rule/30 text-[11px] text-ink-soft whitespace-pre-wrap font-sans leading-relaxed">
                    {p.content_raw}
                  </pre>
                </details>
              )}
            </div>
          </li>
        );
      })}
      </ol>
    </>
  );
}
