import type { BusinessType } from '../types/audit';

export interface BusinessTypeGuidance {
  label: string;
  thirdPartyPlatforms: string;
  avoid: string;
  proofSignals: string;
}

export const BUSINESS_TYPE_GUIDANCE: Record<BusinessType, BusinessTypeGuidance> = {
  local_service: {
    label: 'Dịch vụ địa phương (local service)',
    thirdPartyPlatforms:
      'Google Business Profile/Google Maps, Yelp, Facebook, Instagram, TikTok, Booksy, Fresha, Treatwell',
    avoid: 'LinkedIn, Wikipedia, Author schema, case study B2B',
    proofSignals: 'review khách hàng, ảnh before/after, menu/giá, quy trình đặt lịch, khu vực phục vụ',
  },
  healthcare: {
    label: 'Y tế / sức khỏe',
    thirdPartyPlatforms:
      'Google Business Profile, Yelp, Healthgrades, Facebook, danh bạ bác sĩ/phòng khám',
    avoid: 'LinkedIn, Wikipedia',
    proofSignals: 'review bệnh nhân, chứng chỉ, quy trình điều trị, bảo hiểm/giá',
  },
  hospitality: {
    label: 'Nhà hàng / khách sạn / du lịch',
    thirdPartyPlatforms:
      'Google Business Profile, Tripadvisor, Booking.com, Yelp, Facebook, Instagram',
    avoid: 'LinkedIn, Wikipedia',
    proofSignals: 'review, menu, ảnh thực tế, giá/giờ mở cửa',
  },
  b2b_software: {
    label: 'Phần mềm / outsourcing B2B',
    thirdPartyPlatforms: 'LinkedIn, Clutch, G2, GoodFirms, Crunchbase, Capterra',
    avoid: 'Google Business Profile (trừ khi có văn phòng local), Wikipedia',
    proofSignals: 'case study, số liệu dự án, chứng nhận đối tác, review B2B',
  },
  saas: {
    label: 'SaaS / phần mềm thuê bao',
    thirdPartyPlatforms: 'G2, Capterra, Trustpilot, Product Hunt, LinkedIn',
    avoid: 'Google Business Profile, Wikipedia',
    proofSignals: 'case study, benchmark, security/compliance, pricing',
  },
  ecommerce: {
    label: 'Thương mại điện tử',
    thirdPartyPlatforms:
      'Google Reviews, Trustpilot, Facebook, Instagram, TikTok Shop, Yelp (nếu có cửa hàng)',
    avoid: 'LinkedIn, Wikipedia',
    proofSignals: 'review sản phẩm, ảnh thực tế, chính sách đổi trả, thông số',
  },
  professional_service: {
    label: 'Dịch vụ chuyên môn',
    thirdPartyPlatforms: 'LinkedIn, Google Business Profile, Clutch, Yelp, Facebook',
    avoid: 'Wikipedia',
    proofSignals: 'case study, chứng chỉ, quy trình, review khách hàng',
  },
  other: {
    label: 'Doanh nghiệp',
    thirdPartyPlatforms: 'Google Business Profile, LinkedIn, Facebook, Instagram, review sites phù hợp',
    avoid: 'Wikipedia nếu chưa có entity',
    proofSignals: 'review, case study, bằng chứng thực tế',
  },
};

export function normalizeBusinessType(value?: string): BusinessType {
  switch (value) {
    case 'local_service':
    case 'healthcare':
    case 'hospitality':
    case 'b2b_software':
    case 'saas':
    case 'ecommerce':
    case 'professional_service':
    case 'other':
      return value;
    default:
      return 'other';
  }
}

export function getBusinessTypeGuidance(value?: string): BusinessTypeGuidance {
  return BUSINESS_TYPE_GUIDANCE[normalizeBusinessType(value)];
}

export function businessTypeLabel(value?: string): string {
  return getBusinessTypeGuidance(value).label;
}

export function isLocalBusinessType(value?: string): boolean {
  const type = normalizeBusinessType(value);
  return type === 'local_service' || type === 'healthcare' || type === 'hospitality';
}

export function inferBusinessType(params: {
  text: string;
  industry?: string;
  url?: string;
}): BusinessType {
  const sample = `${params.text} ${params.industry ?? ''} ${params.url ?? ''}`.toLowerCase();
  const scores: Record<BusinessType, number> = {
    local_service: 0,
    healthcare: 0,
    hospitality: 0,
    b2b_software: 0,
    saas: 0,
    ecommerce: 0,
    professional_service: 0,
    other: 0,
  };

  const count = (pattern: RegExp) => (sample.match(pattern) ?? []).length;
  scores.local_service +=
    count(/\b(nail|salon|spa|beauty|hair|barber|lash|brow|wax|massage|facial|makeup|aesthetic|skincare|tattoo|piercing)\b/g) * 5;
  scores.healthcare +=
    count(/\b(dentist|dental|clinic|doctor|medical|physio|chiropract|healthcare|bệnh viện|phòng khám|nha khoa)\b/g) * 4;
  scores.hospitality +=
    count(/\b(restaurant|cafe|coffee|bakery|hotel|resort|travel|tour|nhà hàng|khách sạn|du lịch)\b/g) * 5;
  scores.saas += count(/\b(saas|software as a service|subscription platform)\b/g) * 6;
  scores.b2b_software +=
    count(/\b(software|outsourcing|erp|ai solutions|digital transformation|it services|development agency|phần mềm|gia công phần mềm)\b/g) * 4;
  scores.ecommerce +=
    count(/\b(ecommerce|e-commerce|shop|store|buy online|cart|checkout|thương mại điện tử)\b/g) * 3;
  scores.professional_service +=
    count(/\b(law|accounting|consulting|agency|marketing|real estate|luật|kế toán|tư vấn)\b/g) * 2;

  const ranked = (Object.entries(scores) as Array<[BusinessType, number]>)
    .filter(([type]) => type !== 'other')
    .sort((a, b) => b[1] - a[1]);

  const [bestType, bestScore] = ranked[0] ?? ['other', 0];
  if (bestScore < 5) return 'other';

  // A software company often mentions industries it serves (healthcare, retail…).
  // Require a clear local/health signal to override a strong software score.
  if (
    (bestType === 'healthcare' || bestType === 'local_service' || bestType === 'hospitality') &&
    scores.b2b_software >= bestScore * 1.5
  ) {
    return 'b2b_software';
  }
  if (bestType === 'healthcare' && scores.local_service > scores.healthcare) {
    return 'local_service';
  }

  return bestType;
}
