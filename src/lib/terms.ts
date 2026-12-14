// 任期判斷：用法定就職日，不用選舉年份粗估。
// 縣市長 12/25 就職；總統副總統 5/20；立委 2/1（選舉皆在就職當年或前一個月）。
// 時間一律以臺北時間（UTC+8）比較，Vercel 伺服器跑 UTC。

const START: Record<string, string> = {
  mayoral: "12-25",
  presidential: "05-20",
  legislative: "02-01",
};

const taipei = (ymd: string) => Date.parse(`${ymd}T00:00:00+08:00`);

export type TermStatus = "current" | "elect" | null;

/** 當選人在 now 這一刻是現任（current）、已當選未就職（elect），或都不是。 */
export function termStatus(
  electionType: string,
  electionDate: string,
  now: number = Date.now(),
): TermStatus {
  const md = START[electionType];
  if (!md) return null;
  const y = parseInt(electionDate.slice(0, 4));
  const start = taipei(`${y}-${md}`);
  const end = taipei(`${y + 4}-${md}`);
  if (now < start) return "elect";
  if (now < end) return "current";
  return null;
}

/** 2026 地方選舉當選人就職日（臺北時間）。 */
export const LOCAL_2026_INAUGURATION = taipei("2026-12-25");

export const afterLocal2026Inauguration = (now: number = Date.now()) =>
  now >= LOCAL_2026_INAUGURATION;
