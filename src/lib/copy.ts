const REPLACEMENTS: Array<[RegExp, string]> = [
  // Review counts are intentionally hidden; only the star rating is shown.
  [/\(\s*\d[\d.,]*\s+(?:Google\s+)?reviews?\s*\)/gi, ''],
  [/\b\d[\d.,]*\s+(?:Google\s+)?reviews?\b/gi, ''],

  [/\bcase studies\b/gi, 'nghiên cứu điển hình'],
  [/\bcase study\b/gi, 'nghiên cứu điển hình'],
  [/\bnhắc tới tới\b/gi, 'nhắc tới'],
  [/\bđược nhắc tới tới\b/gi, 'được nhắc tới'],

  [/\bBranded\b/gi, 'Người dùng đã biết đến thương hiệu'],
  [/\bUnbranded\b/gi, 'Người dùng chưa biết đến thương hiệu'],
  [/\bGEO Total Score\b/gi, 'Điểm GEO'],
  [/\bGEO Total\b/gi, 'Điểm GEO'],
  [/\bVisibility Score\b/gi, 'Mức độ hiển thị trên AI'],
  [/\bAI Visibility\b/gi, 'Mức độ hiển thị trên AI'],
  [/\bTechnical Readiness\b/gi, 'Điểm kỹ thuật'],
  [/\bAction Plan\b/gi, 'Kế hoạch hành động'],
  [/\bVisibility\b/gi, 'Mức độ hiển thị'],

  // Segment wording: dùng "người dùng / thương hiệu", không dùng "biết tên".
  [/Khi khách đã biết tên/g, 'Khi người dùng đã biết đến thương hiệu'],
  [/Khi khách chưa biết tên/g, 'Khi người dùng chưa biết đến thương hiệu'],
  [/Khách đã biết tên/g, 'Người dùng đã biết đến thương hiệu'],
  [/khách đã biết tên/g, 'người dùng đã biết đến thương hiệu'],
  [/Khách chưa biết tên/g, 'Người dùng chưa biết đến thương hiệu'],
  [/khách chưa biết tên/g, 'người dùng chưa biết đến thương hiệu'],
  [/Đã biết tên/g, 'Đã biết thương hiệu'],
  [/đã biết tên/g, 'đã biết thương hiệu'],
  [/Chưa biết tên/g, 'Chưa biết thương hiệu'],
  [/chưa biết tên/g, 'chưa biết thương hiệu'],
  [/biết tên thương hiệu/gi, 'biết đến thương hiệu'],

  // Recommendation / mention wording.
  [/chủ động khuyên dùng/gi, 'chủ động gợi ý'],
  [/lần khuyên dùng/gi, 'lượt gợi ý'],
  [/tỷ lệ khuyên dùng/gi, 'tỷ lệ gợi ý'],
  [/Khuyên dùng/g, 'Được gợi ý'],
  [/khuyên dùng/g, 'gợi ý'],
  [/Khuyến nghị/g, 'Gợi ý'],
  [/khuyến nghị/g, 'gợi ý'],
  [/Được nhắc/g, 'Được nhắc tới'],
  [/được nhắc(?!\s+tới)/g, 'được nhắc tới'],
  [/AI nhắc/gi, 'AI nhắc tới'],
  [/chỉ nhắc/gi, 'chỉ nhắc tới'],
  [/có nhắc/gi, 'có nhắc tới'],
  [/Nhắc tên/g, 'Nhắc tới'],
  [/nhắc tên/g, 'nhắc tới'],
  [/Số lần nhắc/g, 'Lượt nhắc tới'],
  [/số lần nhắc/g, 'lượt nhắc tới'],
  [/lần nhắc/g, 'lượt nhắc tới'],
  [/Đối thủ cạnh tranh/g, 'Đối thủ'],
  [/đối thủ cạnh tranh/g, 'đối thủ'],

  [/\bmục (D\d)[–-]\d+\b/gi, 'phần kỹ thuật $1'],
  [/\b(D\d)[–-]\d+\b/g, 'phần kỹ thuật $1'],
  [/\bCITABLE Score\b/gi, 'Điểm trích dẫn'],
  [/\bEntity & Brand Signals\b/gi, 'Tín hiệu thương hiệu'],
  [/dữ liệu có cấu trúc\s*\(schema\)/gi, 'dữ liệu có cấu trúc'],
  [/\bStructured Data\s*\(schema\)/gi, 'dữ liệu có cấu trúc'],
  [/\bJSON-LD\s*\(schema\)/gi, 'dữ liệu có cấu trúc'],
  [/\b(?:schema\s+)?Organization\s*\/\s*WebSite\s*\/\s*Author\b/gi, 'hồ sơ doanh nghiệp'],
  [/\b(?:schema\s+)?Service\s*,\s*Offer\s*(?:,\s*)?AggregateRating(?:\s+schema)?\b/gi, 'thông tin dịch vụ, giá và đánh giá'],
  [/\b(?:schema\s+)?Service\s+và\s+AggregateRating\b/gi, 'thông tin dịch vụ và đánh giá'],
  [/\b(?:schema\s+)?Service\s*,\s*Offer\s+và\s+AggregateRating\b/gi, 'thông tin dịch vụ, giá và đánh giá'],
  [/\b(?:schema\s+)?Service\s*\/\s*AggregateRating\b/gi, 'thông tin dịch vụ và đánh giá'],
  [/\bAggregateRating\b/gi, 'dữ liệu đánh giá'],
  [/\bReview platforms?\b/gi, 'các nền tảng đánh giá'],
  [/\bJSON-LD\b/gi, 'dữ liệu có cấu trúc'],
  [/\bFAQPage\b/gi, 'mục hỏi–đáp'],
  [/\bStructured Data\b/gi, 'dữ liệu có cấu trúc'],
  [/\bBLUF\b/gi, 'mở đầu trả lời thẳng'],
  [/\bRAG\b/gi, 'khả năng AI đọc và trích nội dung'],
  [/\bSchema\b/gi, 'dữ liệu có cấu trúc'],
  [/\bNo official website found\b/gi, 'Không tìm thấy website chính thức'],
  [/\bNo official website or price list found\b/gi, 'Không tìm thấy website chính thức hoặc bảng giá'],
  [/\bNo price list found\b/gi, 'Không tìm thấy bảng giá'],
  [/\bDirectory listings are inconsistent\b/gi, 'Thông tin danh bạ không nhất quán'],
  [/\bNot a top-tier name in most 2026 rankings\b/gi, 'Không thuộc nhóm dẫn đầu trong hầu hết bảng xếp hạng 2026'],
  [/\bNo price list found\b/gi, 'Không tìm thấy bảng giá'],
  [/\bNo official website found\b/gi, 'Không tìm thấy website chính thức'],
  [/\bDirectory listings are inconsistent\b/gi, 'Thông tin danh bạ không nhất quán'],
  [/\binconsistent company size reporting\b/gi, 'Thông tin quy mô công ty không nhất quán'],
  [/\bless track record\b/gi, 'Ít thành tích được ghi nhận'],
  [/\bless published evidence\b/gi, 'Ít bằng chứng công khai'],
  [/\bsmaller player\b/gi, 'Thương hiệu nhỏ hơn'],
  [/\bless scale\b/gi, 'Quy mô nhỏ hơn'],
  [/\bcheapest\b/gi, 'Rẻ nhất'],
  [/\bspecific reviews for bridal nail art are limited\b/gi, 'Ít đánh giá cụ thể cho dịch vụ nail cô dâu'],
  [/\bno complete official service menu\b/gi, 'Chưa có menu dịch vụ chính thức đầy đủ'],
  [/\bno prices\b/gi, 'Chưa có giá'],
  [/\bTiệm nail\b/gi, 'Tiệm làm móng'],
  [/\bNail salon\b/gi, 'Tiệm làm móng'],
  [/\bNail & Beauty Salon\b/gi, 'Tiệm làm móng & làm đẹp'],
  [/\bNail and Beauty Services\b/gi, 'Dịch vụ làm móng và làm đẹp'],
  [/\bTiệm làm móng & Beauty\b/gi, 'Tiệm làm móng & làm đẹp'],
];

/**
 * Rewrites internal/technical wording into customer-friendly Vietnamese.
 * Proper nouns and standard acronyms (GEO, AI, SEO, robots.txt, sitemap) stay as-is.
 */
export function friendlyCopy(text: string): string {
  return REPLACEMENTS.reduce(
    (value, [pattern, replacement]) => value.replace(pattern, replacement),
    text
  )
    .replace(
      /dữ liệu có cấu trúc\s*\(dữ liệu có cấu trúc(?:\s*\(schema\))?\)/gi,
      'dữ liệu có cấu trúc'
    )
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function marketLabel(market: string): string {
  return market
    .replace(/\bEnglish\b/gi, 'Tiếng Anh')
    .replace(/\bVietnamese\b/gi, 'Tiếng Việt')
    .replace(/\bGlobal\b/gi, 'Toàn cầu');
}

/** Vietnamese-first labels for the six technical dimensions; English term stays in parentheses. */
export const TECHNICAL_DIMENSION_LABELS: Record<string, string> = {
  D1: 'Nền tảng kỹ thuật cho AI (Technical AI Readiness)',
  D2: 'Cấu trúc nội dung cho RAG (Content Architecture for RAG)',
  D3: 'Điểm trích dẫn (CITABLE Score)',
  D4: 'Mật độ dữ liệu & giá trị thông tin (Data Density & Information Gain)',
  D5: 'Tín hiệu thực thể & thương hiệu (Entity & Brand Signals)',
  D6: 'Độ mới nội dung (Content Freshness)',
};

/** Compact labels for the PDF chart, where long labels would overflow. */
export const TECHNICAL_DIMENSION_SHORT_LABELS: Record<string, string> = {
  D1: 'Nền tảng kỹ thuật AI',
  D2: 'Cấu trúc nội dung RAG',
  D3: 'Điểm trích dẫn',
  D4: 'Mật độ dữ liệu',
  D5: 'Tín hiệu thương hiệu',
  D6: 'Độ mới nội dung',
};

export function technicalDimensionLabel(code: string, fallback: string): string {
  return TECHNICAL_DIMENSION_LABELS[code] ?? fallback;
}

export function technicalDimensionShortLabel(code: string, fallback: string): string {
  return TECHNICAL_DIMENSION_SHORT_LABELS[code] ?? fallback;
}
