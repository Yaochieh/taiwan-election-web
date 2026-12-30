// 排行可選的項目（server 頁面與 client 表格共用）
export const METRICS: { key: string; label: string; count?: boolean }[] = [
  { key: "deposits", label: "存款" },
  { key: "securities_total", label: "有價證券（面額）" },
  { key: "debts", label: "債務" },
  { key: "business_investment", label: "事業投資" },
  { key: "claims", label: "債權" },
  { key: "cash", label: "現金" },
  { key: "land_count", label: "土地筆數", count: true },
  { key: "building_count", label: "建物筆數", count: true },
  { key: "car_count", label: "汽車數", count: true },
];

export const RANK_KEYS = METRICS.map((m) => m.key);

