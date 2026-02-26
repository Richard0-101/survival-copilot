/**
 * localStorage persistence for analyses (client-side only)
 */

export interface StoredAnalysis {
  id: string;
  createdAt: string;
  baseline: {
    revenue: number;
    cogs: number;
    fixedCosts: number;
    variableCosts: number;
    cashOnHand: number;
  };
  baselineUnit?: "monthly" | "weekly";
  scenario?: {
    priceChangePct: number;
    conversionChangePct: number;
    cogsChangePct: number;
    marketingDelta: number;
    headcountDelta: number;
  };
  context?: {
    industry?: string; // legacy
    industryPreset?: string;
    industryKeywords?: string;
    riskTolerance: string;
    timeHorizon: string;
    decisionStatement: string;
  };
  decisionBrief?: unknown;
  briefEvidence?: unknown;
  macro?: unknown;
  news?: unknown;
  fx?: unknown;
}

const STORAGE_KEY = "decision-copilot-analyses";

export function getAnalyses(): StoredAnalysis[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAnalysis(analysis: Omit<StoredAnalysis, "id" | "createdAt">): StoredAnalysis {
  const stored: StoredAnalysis = {
    ...analysis,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  const analyses = getAnalyses();
  analyses.unshift(stored);
  if (analyses.length > 50) analyses.length = 50;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(analyses));
  } catch {
    // quota exceeded - drop oldest
    analyses.pop();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(analyses));
  }
  return stored;
}

export function getAnalysisById(id: string): StoredAnalysis | null {
  return getAnalyses().find((a) => a.id === id) ?? null;
}

export function deleteAnalysis(id: string): void {
  const analyses = getAnalyses().filter((a) => a.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(analyses));
  } catch {
    // ignore
  }
}

export function clearAllAnalyses(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function updateAnalysis(
  id: string,
  updates: Partial<Omit<StoredAnalysis, "id" | "createdAt">>
): StoredAnalysis | null {
  const analyses = getAnalyses();
  const idx = analyses.findIndex((a) => a.id === id);
  if (idx < 0) return null;
  analyses[idx] = { ...analyses[idx], ...updates };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(analyses));
    return analyses[idx];
  } catch {
    return null;
  }
}
