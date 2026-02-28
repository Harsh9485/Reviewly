/**
 * Type definitions for the PR analysis MCP server
 */

/**
 * Risk level classification for a pull request
 */
export type RiskLevel = "low" | "medium" | "high";

/**
 * Input parameters for the analyze_pr tool
 */
export interface AnalyzePrInput {
  owner: string;
  repo: string;
  pr_number: number;
  post_comment?: boolean;
}

/**
 * Output response from the analyze_pr tool analysis
 */
export interface PRAnalysisResult {
  quality_score: number;
  ai_slop_probability: number;
  estimated_review_time_minutes: number;
  risk_level: RiskLevel;
  summary: string;
  recommendation: string;
}
