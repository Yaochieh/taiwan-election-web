// 與 FastAPI 端點對應的 TypeScript 型別

export interface Election {
  election_id: number;
  name: string;
  type: "presidential" | "legislative" | "mayoral" | "council" | string;
  date: string;
  status: string;
  description: string | null;
  theme_id: string | null;
  // 開票結果非審定版時的來源（例：2026 開票當晚中選會計票資訊）
  results_source_url?: string | null;
  results_data_time?: string | null;
  results_note?: string | null;
}

// 罷免投票結果
export interface RecallResult {
  election_id: number;
  election_name: string;
  date: string;
  target_name: string;
  target_office: string;
  party: string | null;
  district: string | null;
  electors: number | null;
  threshold_votes: number | null;
  agree_votes: number;
  disagree_votes: number;
  valid_votes: number | null;
  invalid_votes: number | null;
  total_votes: number | null;
  threshold_met: number;
  passed: number;
  note: string | null;
  source_url: string;
}

// 全國性公投結果
export interface ReferendumArea {
  area_name: string;
  votable_population: number | null;
  vote_ticket: number | null;
  valid_ticket: number | null;
  invalid_ticket: number | null;
  agree_ticket: number | null;
  disagree_ticket: number | null;
  turnout_pct: number | null;
  agree_pct: number | null;
  agree_to_votable_pct: number | null;
  area_result: string | null;
}

export interface ReferendumResult {
  ref_id: number;
  case_type: string;
  case_no: number;
  topic: string;
  vote_date: string;
  passed: number;
  votable_population: number | null;
  vote_ticket: number | null;
  valid_ticket: number | null;
  invalid_ticket: number | null;
  agree_ticket: number | null;
  disagree_ticket: number | null;
  turnout_pct: number | null;
  agree_to_votable_pct: number | null;
  national_derived: number;
  source_url: string;
  fetched_at: string;
  areas: ReferendumArea[];
}

// 選舉時程里程碑（中選會工作進行程序表）
export interface ElectionMilestone {
  vote_date: string;
  date: string;
  date_end: string | null;
  label: string;
  note: string | null;
  source_url: string;
}

export interface Party {
  party_id: number;
  name: string;
  abbreviation: string | null;
  color_hex: string | null;
}

export interface Candidate {
  candidate_id: number;
  name: string;
  party_name: string | null;
  abbreviation: string | null;
  color_hex: string | null;
  district: string | null;
  votes: number | null;
  elected: number | null;
  photo_path?: string | null;
  ballot_no?: number | null;
  background?: string | null;
  /** 上一屆同類型選舉中，同縣市同名者當選的年份（例 "2022"） */
  prev_win_year?: string | null;
}

/** 選舉公報刊登的候選人資料（原文照抄，source_url 為公報 PDF） */
export interface BulletinProfile {
  ballot_no: number | null;
  gender: string | null;
  birth_date_raw: string | null;
  birthplace: string | null;
  party_raw: string | null;
  education: string[];
  career: string[];
  source_url: string;
  source_page: number | null;
}

export interface CandidateDetail extends Candidate {
  background: string | null;
  platform: string | null;
}

export interface CandidateSearchResult {
  name: string;
  district: string | null;
  role: string | null;
  date: string;
  election_name: string;
  election_type: string;
  party_name: string | null;
  votes: number | null;
  elected: number | null;
}

export interface ElectionResult {
  district: string | null;
  candidate_name: string;
  background?: string | null;
  party_name: string | null;
  color_hex: string | null;
  votes: number;
  elected: number;
}

export interface District {
  district: string;
}

export interface Platform {
  seq: number;
  content: string;
  candidate_id?: number | null;
  candidate_name?: string | null;
  party_name?: string | null;
  color_hex?: string | null;
  source_url?: string | null;
  note?: string | null;
  content_raw?: string | null;
  // 由本政見抽出的量化承諾數；0 = 無可客觀檢驗的承諾
  target_count?: number | null;
}

export interface PlatformSource {
  source_type: string;
  url: string | null;
  local_path: string | null;
  description: string | null;
  fetched_at: string | null;
}

export interface PlatformImage {
  local_path: string;
  url: string | null;
  description: string | null;
  ocr_text: string | null;
}

export interface CandidatePlatformStatus {
  candidate_id: number;
  candidate_name: string;
  party_name: string | null;
  color_hex: string | null;
  district: string | null;
  background: string | null; // 總統選舉區分 正總統 / 副總統
  votes: number | null;
  elected: number | null;
  photo_path: string | null;
  platform_count: number;
  image_count: number;
  bulletin_url?: string | null; // 2026：有刊登於選舉公報
  bulletin_page?: number | null;
}

export interface PresidentialTrend {
  date: string;
  candidate_name: string;
  party_name: string | null;
  votes: number;
}

export interface PartyListTrend {
  date: string;
  party_name: string;
  votes: number;
  elected: number | null;
}

export interface MayoralHistory {
  date: string;
  district: string | null;
  candidate_name: string;
  party_name: string | null;
  votes: number;
  election_note?: string | null;
}

export interface LegislatorMember {
  kind: "regional" | "highland" | "lowland" | "party_list";
  district: string;
  candidate: string;
  party: string;
  color_hex: string | null;
  votes: number;
}

export interface LegislaturePartyTotal {
  name: string;
  color_hex: string | null;
  regional: number;
  aboriginal: number;
  party_list: number;
  total: number;
}

export interface LegislatureComposition {
  year: string;
  total_seats: number;
  parties: LegislaturePartyTotal[];
  members: LegislatorMember[];
}

export interface SearchResult {
  query: string;
  total: number;
  candidates: SearchCandidate[];
  parties: SearchParty[];
  elections: Election[];
  platforms: SearchPlatform[];
  ocr: SearchOcr[];
}

export interface SearchCandidate {
  name: string;
  election_count: number;
  sample_election_id: number;
  ever_elected: number;
  parties: string | null;
}

export interface SearchParty {
  party_id: number;
  name: string;
  abbreviation: string | null;
  color_hex: string | null;
}

export interface SearchPlatform {
  platform_id: number;
  candidate_id: number;
  election_id: number;
  candidate_name: string;
  party_name: string | null;
  color_hex: string | null;
  election_name: string;
  election_date: string;
  content: string;
  snippet: string;
}

export interface SearchOcr {
  candidate_id: number;
  election_id: number;
  candidate_name: string;
  party_name: string | null;
  color_hex: string | null;
  election_name: string;
  election_date: string;
  local_path: string;
  snippet: string;
}

export interface PersonProfile {
  name: string;
  photo_path: string | null;
  background: string | null;
  background_source: string | null;
  edu_official: string | null;
  career_official: string | null;
  committees_official: string | null;
  official_source: string | null;
  proposals_count: number | null;
  interpellations_count: number | null;
  votes_count: number | null;
  total_races: number;
  total_wins: number;
  win_rate: number;
  decided_races?: number; // 已開票場次（勝選率分母）
  upcoming_races?: number; // 尚未投票
  races: PersonRace[];
  party_history: PartyHistoryEntry[];
  recalls?: PersonRecall[];
  asset_declarations?: PersonAssetDeclaration[];
  political_donations?: PersonPoliticalDonation[];
  council_questions?: PersonCouncilQuestions[];
}

// 議會書面質詢（議會電子公報檢索系統）
export interface PersonCouncilQuestions {
  council: string;
  term: number;
  count: number;
  first_on: string | null;
  last_on: string | null;
  median_all: number | null;
  n_councillors: number;
  rank: number;
  by_dept: { dept: string; n: number }[];
  recent: { asked_on: string; dept: string; title: string }[];
  source_url: string;
}

// 競選政治獻金會計報告書（監察院政治獻金公開查閱平臺，收支結算表）
export interface PersonPoliticalDonation {
  report_id: number;
  name: string;
  office: string;
  election_name: string;
  county: string;
  inc_individual: number | null;
  inc_business: number | null;
  inc_party: number | null;
  inc_civic_group: number | null;
  inc_anonymous: number | null;
  inc_other: number | null;
  income_total: number | null;
  exp_personnel: number | null;
  exp_publicity: number | null;
  exp_vehicle: number | null;
  exp_office: number | null;
  exp_rally: number | null;
  exp_travel: number | null;
  exp_misc: number | null;
  exp_refund: number | null;
  exp_treasury: number | null;
  exp_pr: number | null;
  expense_total: number | null;
  balance: number | null;
  filed_on: string | null;
  dataset_url: string;
  top_donors: { kind: string; donor_name: string; amount: number; n_tx: number }[];
  n_org_donors: number;
}

// 候選人財產申報（中選會公告 PDF 連結）
export interface PersonAssetDeclaration {
  decl_id: number;
  candidate_id: number;
  election_name: string;
  date: string;
  declared_name: string;
  election_type: string;
  district: string;
  correction_no: number;
  name_variant: number;
  pdf_url: string;
  source_url: string;
  announced_at: string;
  totals?: Record<string, number> | null;
  totals_pages?: Record<string, number> | null;
  totals_note?: string | null;
}

// 跨屆政見對照
export interface PlatformComparison {
  person_name: string;
  election_type: string;
  older: ComparisonSide;
  newer: ComparisonSide;
  topics_continued: string[];
  topics_added: string[];
  topics_dropped: string[];
}
export interface ComparisonSide {
  election_id: number;
  election_name: string;
  date: string;
  content: string;
  elected: number | null;
}

// 個人頁罷免紀錄
export interface PersonRecall {
  election_id: number;
  election_name: string;
  date: string;
  target_office: string;
  district: string | null;
  agree_votes: number;
  disagree_votes: number;
  threshold_votes: number | null;
  threshold_met: number;
  passed: number;
  note: string | null;
  source_url: string;
}

export interface PersonRace {
  candidate_id: number;
  election_id: number;
  election_name: string;
  election_type: string;
  election_date: string;
  election_description: string | null;
  district: string | null;
  party_name: string | null;
  color_hex: string | null;
  votes: number | null;
  elected: number | null;
  platform_count: number;
  image_count: number;
  background?: string | null;
  counties_won?: string[];
  counties_total?: number;
  photo_path?: string | null;
  bulletin?: BulletinProfile | null;
}

export interface PartyHistoryEntry {
  party: string;
  color_hex: string | null;
  from_date: string;
}

export interface ProgressSource {
  url: string | null;
  source_type: string | null;
  publisher: string | null;
  authority_level: number | null;
}

export interface TargetProgress {
  recorded_at: string;
  current_value: number | null;
  note: string | null;
  source_url: string | null;
  sources: ProgressSource[];
}

// 政見量化統計（/tracker）
export interface QuantStats {
  funnel: {
    platforms: number;   // 政見總筆數（不可用 parties 加總代替，那只有前 10 大政黨）
    items: number;
    targets: number;
    elected_targets: number;
    with_progress: number;
    met: number;
  };
  parties: {
    party: string;
    platforms: number;
    items: number;
    targets: number;
    with_target: number;
    quantified_pct: number;
  }[];
  years: { year: string; platforms: number; items: number; targets: number }[];
}

// 首頁政見×提案精選
export interface BillMatchHighlights {
  people: number;
  matches: number;
  highlights: {
    person_name: string;
    n: number;
    keyword: string;
    bill_title: string;
  }[];
}

// 立委政見×立院提案 關鍵詞對照（一條政見 → 相關提案）
export interface BillMatchItem {
  item_seq: number;
  item_text: string;
  keywords: string[];
  bills: {
    no: string;
    title: string;
    status: string | null;
    url: string | null;
  }[];
}

// 首頁兌現追蹤看板：旗艦承諾 + 最新進度
export interface FlagshipTarget {
  target_id: number;
  person_name: string;
  title: string;
  category: string | null;
  target_value: number | null;
  metric_unit: string | null;
  baseline_value: number | null;
  target_date: string | null;
  party_name: string | null;
  color_hex: string | null;
  latest_value: number;
  recorded_at: string;
  progress_note: string | null;
  progress_source_url: string | null;
  sources: { url: string; publisher: string; authority_level: number }[];
  progress_pct: number | null;
  // in_progress / achieved / failed(任期結束未兌現，結案)
  status: string;
  verification_status: string | null;
  verification_source: string | null;
  verification_note: string | null;
  // 口徑拆解：官方常把「完工／興建中／待開工／包租代管」加總為單一數字。
  // 有拆解者一併回傳各項，前端分層呈現，避免寬鬆口徑看起來像達標。
  breakdown: ProgressBreakdown[];
  // 已實際交付（完工）的合計；無拆解資料時為 null
  delivered_value: number | null;
  // 已交付佔目標的比例。算法與 progress_pct 不同（不扣 baseline），
  // 因為 baseline 是含包租代管的累計基準，與完工數口徑不可相減。
  delivered_of_target_pct: number | null;
  // 官方數字口徑的異議來源（回饋 R2）：人工審過、引句照抄原文。
  // 只並列給讀者，不算正反比例、不下判決。
  disputes?: TargetDispute[];
  // 政見公布時的官方數值（承諾提出當下已達多少）。高比例代表低標承諾
  announce_value?: number | null;
  announce_date?: string | null;
  announce_source_url?: string | null;
  announce_note?: string | null;
  announce_of_target_pct?: number | null;
}

export interface TargetDispute {
  // oversight=政府監督機構 / factcheck=事實查核 / ngo=倡議團體 / media=媒體查證報導
  source_type: "oversight" | "factcheck" | "ngo" | "media";
  publisher: string;
  title: string | null;
  url: string;
  quote: string;
  published_at: string | null;
}

export interface ProgressBreakdown {
  label: string;
  value: number;
  delivered: number; // 1 = 已實際交付可用
  note: string | null;
}

export interface PlatformTarget {
  target_id: number;
  person_name: string;
  election_id: number | null;
  parent_target_id: number | null;
  category: string | null;
  title: string;
  description: string | null;
  metric_unit: string | null;
  baseline_value: number | null;
  baseline_date: string | null;
  target_value: number | null;
  target_date: string | null;
  status: string;
  data_source_kind: string | null;
  source_url: string | null;
  rank: number;
  election_name: string | null;
  election_date: string | null;
  progress: TargetProgress[];
  progress_pct: number | null;
  latest_value: number | null;
  children: PlatformTarget[];
  tense?: "past" | "future" | "unknown" | null;
  verification_status?:
    | "pending"
    | "verified"
    | "disputed"
    | "not_executed"
    | "in_office"
    | "self_claim"
    | null;
  verification_source?: string | null;
  verification_note?: string | null;
}

// 2026 候選人財產申報合計總覽（/people/assets/overview）
export interface AssetOverviewRow {
  decl_id: number;
  name: string;
  election_type: string;
  district: string;
  party: string | null;
  party_color: string | null;
  elected: boolean;
  has_note: boolean;
  totals: Record<string, number>;
}
