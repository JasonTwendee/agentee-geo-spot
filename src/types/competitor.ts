export interface CompetitorAnalysis {
  headline: string;
  leader: string;
  closest_rival: string;
  why_they_win: string[];
  where_you_win: string[];
  actions: string[];
  confidence: number;
}

export interface CompetitorEvidenceItem {
  question: string;
  answer_type: string;
  brand_visibility: string;
  brand_mentioned: boolean;
  competitors: Array<{
    name: string;
    recommended: boolean;
    position: number | null;
  }>;
  evidence_quote?: string;
}
