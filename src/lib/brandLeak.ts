import { detectBrandMention, extractHostname } from './scoring';
import type { QuestionCategory } from '../types/audit';

export interface BrandScopeInput {
  brandName: string;
  brandAliases?: string[];
  websiteUrl?: string;
  ownedProducts?: string[];
}

export interface BrandLeakResult {
  hasBrand: boolean;
  matchedTerms: string[];
}

export interface QuestionBrandScopeResult {
  hasBrandName: boolean;
  flags: string[];
}

function buildBrandTerms(input: BrandScopeInput): string[] {
  const terms = new Set<string>();
  const add = (value?: string) => {
    const trimmed = value?.trim();
    if (trimmed && trimmed.length >= 2) terms.add(trimmed);
  };

  add(input.brandName);
  for (const alias of input.brandAliases ?? []) add(alias);
  for (const product of input.ownedProducts ?? []) add(product);

  const host = extractHostname(input.websiteUrl ?? '');
  if (host) {
    add(host);
    add(host.split('.')[0]);
  }

  return [...terms];
}

/**
 * Detects whether a question text mentions the audited brand or any of its
 * aliases, domains, or owned products. Used to keep "unbranded" questions
 * genuinely unbranded before they are sent to an AI platform.
 */
export function detectBrandInText(text: string, input: BrandScopeInput): BrandLeakResult {
  const matchedTerms: string[] = [];
  for (const term of buildBrandTerms(input)) {
    if (detectBrandMention(text, term)) matchedTerms.push(term);
  }
  return { hasBrand: matchedTerms.length > 0, matchedTerms };
}

export function validateQuestionBrandScope(params: {
  text: string;
  category: QuestionCategory;
  brandName: string;
  brandAliases?: string[];
  websiteUrl?: string;
  ownedProducts?: string[];
}): QuestionBrandScopeResult {
  const { text, category, ...brand } = params;
  const detection = detectBrandInText(text, brand);
  const brandedCategory = category === 'brand' || category === 'comparison';
  const flags: string[] = [];

  if (brandedCategory && !detection.hasBrand) flags.push('missing_brand');
  if (!brandedCategory && detection.hasBrand) flags.push('brand_leak');

  return { hasBrandName: detection.hasBrand, flags };
}

const NEGATIVE_ABSENCE_PATTERNS = [
  /(?:không|chưa)\s+(?:được\s+)?(?:liệt\s+kê|nhắc\s+tới|đề\s+cập|bao\s+gồm|xuất\s+hiện\s+trong\s+danh\s+sách|tìm\s+thấy)/i,
  /(?:không|chưa)\s+(?:có\s+)?(?:tên\s+)?trong\s+(?:danh\s+sách|top\s*\d+)/i,
  /(?:không|chưa)\s+(?:có|thấy)\s+(?:tên|thông\s+tin|dữ\s+liệu)\b/i,
  /\b(?:not|no)\s+(?:listed|found|mentioned|included|present|in\s+the\s+list)\b/i,
];

/**
 * Returns true only for an explicit "brand is absent from this answer/list"
 * statement. It deliberately ignores generic negative facts such as
 * "Twendee không có văn phòng tại TP.HCM", which are still a mention.
 */
export function detectNegativeBrandAbsence(
  text: string,
  brandName: string,
  aliases: string[] = []
): boolean {
  if (!text.trim()) return false;
  const terms = [brandName, ...aliases].map((term) => term.trim()).filter((term) => term.length >= 2);
  if (terms.length === 0) return false;

  for (const term of terms) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const brandRegex = new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}([^\\p{L}\\p{N}]|$)`, 'giu');
    let match: RegExpExecArray | null;
    while ((match = brandRegex.exec(text)) !== null) {
      const start = Math.max(0, match.index - 90);
      const end = Math.min(text.length, match.index + match[0].length + 90);
      const window = text.slice(start, end);
      if (NEGATIVE_ABSENCE_PATTERNS.some((pattern) => pattern.test(window))) {
        return true;
      }
    }
  }

  return false;
}
