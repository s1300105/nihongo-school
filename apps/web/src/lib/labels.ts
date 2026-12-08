/** Japanese labels for staff screens. */
export const STATUS_JA: Record<string, { label: string; tone: "stone" | "green" | "amber" | "red" | "blue" }> = {
  scheduled: { label: "予定", tone: "stone" },
  held: { label: "実施済み", tone: "blue" },
  processing: { label: "解析中", tone: "blue" },
  awaiting_approval: { label: "承認待ち", tone: "amber" },
  approved: { label: "承認済み", tone: "green" },
  cancelled: { label: "中止", tone: "red" },
};

export const SET_STATUS_JA: Record<string, string> = {
  draft: "下書き",
  review: "レビュー待ち",
  approved: "承認済み",
  published: "公開中",
  archived: "アーカイブ",
};

export const MISTAKE_TYPE_JA: Record<string, string> = {
  conjugation: "活用",
  particle: "助詞",
  vocabulary: "語彙",
  word_order: "語順",
  unnatural: "不自然",
  other: "その他",
};

export const LEVEL_JA: Record<string, string> = { n5: "N5", n4: "N4", n3: "N3", n2: "N2", n1: "N1" };
