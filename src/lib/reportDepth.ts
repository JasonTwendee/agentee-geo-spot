import type { AuditLevel } from '../types/audit';
import { inferAuditLevel, normalizeAuditLevel } from './auditLevels';

export type AppendixMode = 'none' | 'summary' | 'full';

export interface ReportDepth {
  level: AuditLevel;
  label: string;
  competitorLimit: number;
  recommendationLimit: number;
  appendix: AppendixMode;
  showIab: boolean;
  showTechnicalSection: boolean;
  showTechnicalChecks: boolean;
  showCategoryTable: boolean;
  showQuestionGroupAnalysis: boolean;
  showCompetitorAttributes: boolean;
  showMethodology: boolean;
  pdfEstimate: string;
}

const MAX_RECOMMENDATIONS = Number.MAX_SAFE_INTEGER;

export const REPORT_DEPTHS: Record<AuditLevel, ReportDepth> = {
  low: {
    level: 'low',
    label: 'GEO Snapshot',
    competitorLimit: 3,
    recommendationLimit: 3,
    appendix: 'none',
    showIab: false,
    showTechnicalSection: false,
    showTechnicalChecks: false,
    showCategoryTable: false,
    showQuestionGroupAnalysis: false,
    showCompetitorAttributes: false,
    showMethodology: false,
    pdfEstimate: '3–4 trang',
  },
  medium: {
    level: 'medium',
    label: 'GEO Competitive Report',
    competitorLimit: 5,
    recommendationLimit: 10,
    appendix: 'summary',
    showIab: true,
    showTechnicalSection: true,
    showTechnicalChecks: true,
    showCategoryTable: true,
    showQuestionGroupAnalysis: false,
    showCompetitorAttributes: true,
    showMethodology: true,
    pdfEstimate: '7–9 trang',
  },
  high: {
    level: 'high',
    label: 'GEO Strategy Audit',
    competitorLimit: 10,
    recommendationLimit: MAX_RECOMMENDATIONS,
    appendix: 'full',
    showIab: true,
    showTechnicalSection: true,
    showTechnicalChecks: true,
    showCategoryTable: true,
    showQuestionGroupAnalysis: true,
    showCompetitorAttributes: true,
    showMethodology: true,
    pdfEstimate: '10–14 trang',
  },
};

export function getReportDepth(level?: AuditLevel | string | null): ReportDepth {
  return REPORT_DEPTHS[normalizeAuditLevel(level)];
}

export function getReportDepthForConfig(config: {
  audit_level?: AuditLevel;
  question_count?: number;
  repeat_count?: number;
}): ReportDepth {
  return REPORT_DEPTHS[inferAuditLevel(config)];
}
