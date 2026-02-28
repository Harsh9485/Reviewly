/**
 * Handler functions for MCP tools
 * This module contains the business logic for analyzing pull requests
 * 
 * Complete implementation with:
 * - GitHub API integration (Octokit)
 * - Comprehensive PR analysis
 * - AI pattern detection
 * - Quality scoring
 * - GitHub operations (comments, labels, reactions)
 */

import { Octokit } from "@octokit/rest";
import { AnalyzePrInput, PRAnalysisResult } from "./types.js";
import { analyzePullRequest } from "./pr-analyzer.js";
import { updatePRWithAnalysis } from "./github-ops.js";

// Note: dotenv is loaded in index.ts before this module is imported

/**
 * Comprehensive PR analysis handler
 *
 * This function performs a deep analysis of a GitHub pull request:
 * 1. Retrieves PR metadata and related issues
 * 2. Analyzes code diff for AI generation patterns
 * 3. Checks commit message quality
 * 4. Evaluates contributor history
 * 5. Assesses relevance to related issues
 * 6. Generates quality score and recommendations
 * 7. Posts analysis to GitHub (optional)
 *
 * @param input - PR analysis parameters (owner, repo, pr_number, post_comment)
 * @returns Structured analysis results with quality metrics and recommendations
 * @throws Error if GitHub API fails or validation fails
 */
export async function analyzePr(input: AnalyzePrInput): Promise<PRAnalysisResult> {
  const { owner, repo, pr_number, post_comment } = input;

  console.log(
    `[PR Analysis] Starting comprehensive analysis for ${owner}/${repo}#${pr_number}`
  );

  // Get GitHub token from environment
  const token = process.env.GITHUB_TOKEN;
  
  if (!token) {
    throw new Error(
      "GITHUB_TOKEN environment variable is not set. " +
      "Please set it in your .env file or system environment."
    );
  }

  // Initialize GitHub API client
  const octokit = new Octokit({
    auth: token || undefined,
  });

  try {
    // Perform comprehensive PR analysis
    console.log(`[PR Analysis] Analyzing PR structure and code...`);
    const analysis = await analyzePullRequest(octokit, owner, repo, pr_number);

    console.log(`[PR Analysis] Analysis complete:
      - Quality Score: ${analysis.scoring.overallScore.toFixed(0)}/100
      - Risk Level: ${analysis.scoring.riskLevel}
      - AI Slop Probability: ${(analysis.aiDetection.probability * 100).toFixed(0)}%
      - Estimated Review Time: ${analysis.scoring.estimatedReviewTime} min`);

    // Post analysis to GitHub if requested
    if (post_comment) {
      console.log(`[PR Analysis] Posting analysis to GitHub PR #${pr_number}...`);
      try {
        await updatePRWithAnalysis(octokit, owner, repo, pr_number, analysis, true);
        console.log(`[PR Analysis] Successfully posted analysis to PR #${pr_number}`);
      } catch (postError) {
        console.error(`[PR Analysis] Failed to post analysis:`, postError);
        // Don't throw - still return analysis even if posting fails
      }
    }

    // Format response for MCP client
    const results: PRAnalysisResult = {
      quality_score: analysis.scoring.overallScore,
      ai_slop_probability: analysis.aiDetection.probability,
      estimated_review_time_minutes: analysis.scoring.estimatedReviewTime,
      risk_level: analysis.scoring.riskLevel,
      summary: analysis.report,
      recommendation: formatRecommendations(analysis.scoring.recommendations),
    };

    return results;
  } catch (error) {
    console.error(`[PR Analysis] Error analyzing PR:`, error);

    // Return error result
    throw new Error(
      `Failed to analyze PR ${owner}/${repo}#${pr_number}: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
}

/**
 * Format array of recommendations into single string
 * 
 * @param recommendations Array of recommendation strings
 * @returns Formatted string
 */
function formatRecommendations(recommendations: string[]): string {
  if (recommendations.length === 0) {
    return "No major issues detected. PR is ready for review.";
  }

  return "Issues and recommendations:\n" + recommendations.join("\n");
}
