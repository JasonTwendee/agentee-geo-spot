import type { AuditScores, CompetitorSummary } from '../types/audit';
import type { CompetitorAnalysis } from '../types/competitor';

const LEGAL_SUFFIXES =
  /\b(inc|llc|ltd|corp|corporation|co|company|jsc|gmbh|group|software|solutions|agency|consulting|joint stock company)\b\.?/g;

const SOURCE_NAMES = [
  'google',
  'google search',
  'google maps',
  'wikipedia',
  'wikidata',
  'linkedin',
  'facebook',
  'instagram',
  'youtube',
  'reddit',
  'quora',
  'medium',
  'forbes',
  'g2',
  'capterra',
  'clutch',
  'trustpilot',
  'yelp',
  'tripadvisor',
  'glassdoor',
  'crunchbase',
  'bloomberg',
  'reuters',
  'vnexpress',
  'cafef',
  'top10',
  'top 10',
  'directory',
  'danh ba',
];

const GENERIC_NAMES = new Set([
  'ai',
  'chatgpt',
  'gemini',
  'claude',
  'deepseek',
  'openai',
  'anthropic',
  'microsoft',
  'apple',
  'amazon',
  'nha cung cap',
  'cong ty',
  'doanh nghiep',
  'thuong hieu',
]);

export function normalizeCompetitorName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(LEGAL_SUFFIXES, ' ')
    .replace(/\b(vietnam|viet nam|vn)\b/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isSourceOrPlatform(name: string): boolean {
  const key = normalizeCompetitorName(name);
  if (!key) return false;
  return SOURCE_NAMES.some(
    (source) => key === source || key.startsWith(`${source} `) || key.includes(` ${source} `)
  );
}

export function isGenericProviderName(name: string): boolean {
  const key = normalizeCompetitorName(name);
  return !key || GENERIC_NAMES.has(key);
}

function matchesKnownCompetitor(
  nameKey: string,
  knownKey: string
): boolean {
  if (!nameKey || !knownKey) return false;
  if (nameKey === knownKey) return true;
  if (knownKey.length < 4) return false;
  return (
    nameKey.startsWith(`${knownKey} `) ||
    nameKey.endsWith(` ${knownKey}`) ||
    nameKey.includes(` ${knownKey} `)
  );
}

export function canonicalCompetitor(
  name: string,
  knownCompetitors: string[] = []
): { key: string; displayName: string } {
  const key = normalizeCompetitorName(name);
  for (const known of knownCompetitors) {
    const knownKey = normalizeCompetitorName(known);
    if (matchesKnownCompetitor(key, knownKey)) {
      return { key: knownKey, displayName: known.trim() };
    }
  }
  return { key, displayName: name.trim() };
}

export function isLikelyCompetitor(
  name: string,
  brandName: string,
  brandAliases: string[] = [],
  knownCompetitors: string[] = []
): boolean {
  const key = normalizeCompetitorName(name);
  if (!key || key.length < 2) return false;
  if (isSourceOrPlatform(name) || isGenericProviderName(name)) return false;

  const selfKeys = [brandName, ...brandAliases]
    .map(normalizeCompetitorName)
    .filter((selfKey) => selfKey.length >= 2);
  if (selfKeys.some((selfKey) => key === selfKey || key.includes(selfKey))) {
    return false;
  }

  const knownKeys = knownCompetitors.map(normalizeCompetitorName).filter(Boolean);
  if (knownKeys.some((knownKey) => matchesKnownCompetitor(key, knownKey))) {
    return true;
  }

  return true;
}

function topCompetitor(
  competitors: CompetitorSummary[],
  excludeName?: string
): CompetitorSummary | null {
  return (
    competitors
      .filter((competitor) => !competitor.is_self)
      .filter((competitor) => competitor.name !== excludeName)
      .sort(
        (a, b) =>
          b.recommendations - a.recommendations ||
          b.mentions - a.mentions ||
          (a.avg_position ?? 99) - (b.avg_position ?? 99)
      )[0] ?? null
  );
}

export function buildFallbackCompetitorAnalysis(scores: AuditScores): CompetitorAnalysis {
  const self = scores.competitors.find((competitor) => competitor.is_self);
  const leader = topCompetitor(scores.competitors);
  const rival = topCompetitor(scores.competitors, leader?.name);
  const competitorName = leader?.name ?? 'các đối thủ cùng ngành';
  const why: string[] = [];

  if (leader) {
    why.push(
      `${leader.name} được AI nhắc ${leader.mentions} lần và chủ động khuyên dùng ${leader.recommendations} lần.`
    );
    why.push(
      `${leader.name} xuất hiện thay thế bạn trong ${(leader.win_rate ?? leader.share_of_mentions).toFixed(1)}% câu trả lời.`
    );
    if (leader.avg_position !== null) {
      why.push(`Vị trí trung bình của ${leader.name} trong câu trả lời là #${leader.avg_position.toFixed(1)}.`);
    }
  } else {
    why.push('Chưa đủ dữ liệu để xác định đối thủ dẫn đầu trong các câu trả lời AI.');
  }

  const whereYouWin: string[] = [];
  if (self && self.mentions > 0) {
    whereYouWin.push(
      `Bạn vẫn được AI nhắc trong ${self.mentions} câu và được khuyên dùng trong ${self.recommendations} câu.`
    );
  } else {
    whereYouWin.push('Chưa có câu trả lời nào AI chủ động nhắc hoặc chọn thương hiệu của bạn.');
  }
  if (self && self.avg_position !== null) {
    whereYouWin.push(`Khi xuất hiện, vị trí trung bình của bạn là #${self.avg_position.toFixed(1)}.`);
  }

  return {
    headline: leader
      ? `${competitorName} đang được AI chọn nhiều hơn bạn trong nhóm câu hỏi mua hàng.`
      : 'Chưa đủ dữ liệu để so sánh với đối thủ.',
    leader: leader?.name ?? 'Chưa xác định',
    closest_rival: rival?.name ?? leader?.name ?? 'Chưa xác định',
    why_they_win: why,
    where_you_win: whereYouWin,
    actions: [
      `Bổ sung bằng chứng công khai (đánh giá, chứng nhận, case study) để AI có lý do chọn bạn thay vì ${competitorName}.`,
      'Tạo trang so sánh trực tiếp với đối thủ, nêu rõ điểm khác biệt và bằng chứng kiểm chứng được.',
      'Tăng tần suất xuất hiện trên các nguồn mà AI thường trích dẫn trong ngành.',
    ],
    confidence: leader ? 0.55 : 0.25,
  };
}
