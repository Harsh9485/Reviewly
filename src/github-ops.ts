/**
 * GitHub Operations Module
 * 
 * Handles all GitHub write operations:
 * - Posting analysis comments
 * - Adding labels
 * - Adding reactions (star emoji)
 * - Creating check runs
 */

import { Octokit } from "@octokit/rest";
import { CompletePRAnalysis } from "./pr-analyzer.js";
import { getStarRating } from "./scoring-engine.js";

/**
 * Post analysis as a PR comment
 * 
 * @param octokit GitHub API client
 * @param owner Repository owner
 * @param repo Repository name
 * @param prNumber PR number
 * @param analysis Complete PR analysis
 * @returns Comment ID
 */
export async function postAnalysisComment(
  octokit: Octokit,
  owner: string,
  repo: string,
  prNumber: number,
  analysis: CompletePRAnalysis
): Promise<number> {
  const body = formatAnalysisComment(analysis);

  const { data: comment } = await octokit.rest.issues.createComment({
    owner,
    repo,
    issue_number: prNumber,
    body,
  });

  return comment.id;
}

/**
 * Add quality labels to PR
 * 
 * @param octokit GitHub API client
 * @param owner Repository owner
 * @param repo Repository name
 * @param prNumber PR number
 * @param score Overall quality score
 * @param riskLevel Risk level
 * @param aiProbability AI slop probability
 */
export async function addQualityLabels(
  octokit: Octokit,
  owner: string,
  repo: string,
  prNumber: number,
  score: number,
  riskLevel: "low" | "medium" | "high",
  aiProbability: number
): Promise<void> {
  const labels: string[] = [];

  // Quality-based labels
  if (score >= 85) {
    labels.push("⭐ excellent-quality");
  } else if (score >= 70) {
    labels.push("✅ good-quality");
  } else if (score >= 50) {
    labels.push("⚠️ fair-quality");
  } else {
    labels.push("❌ poor-quality");
  }

  // Risk-based labels
  labels.push(`risk/${riskLevel}`);

  // AI slop detection
  if (aiProbability > 0.7) {
    labels.push("🤖 likely-ai-slop");
  } else if (aiProbability > 0.4) {
    labels.push("🤖 possible-ai-slop");
  }

  // Ensure labels exist or create them
  try {
    await octokit.rest.issues.addLabels({
      owner,
      repo,
      issue_number: prNumber,
      labels,
    });
  } catch (error) {
    // Try creating labels that don't exist
    for (const label of labels) {
      try {
        await octokit.rest.issues.createLabel({
          owner,
          repo,
          name: label,
          color: getLabelColor(label),
        });
      } catch (createError) {
        // Label might already exist
        console.error(`Failed to create label ${label}:`, createError);
      }
    }

    // Try adding again
    try {
      await octokit.rest.issues.addLabels({
        owner,
        repo,
        issue_number: prNumber,
        labels,
      });
    } catch (addError) {
      console.error("Failed to add labels:", addError);
    }
  }
}

/**
 * Add reaction to PR (star emoji)
 * 
 * @param octokit GitHub API client
 * @param owner Repository owner
 * @param repo Repository name
 * @param prNumber PR number
 * @param score Quality score
 */
export async function addQualityReaction(
  octokit: Octokit,
  owner: string,
  repo: string,
  prNumber: number,
  score: number
): Promise<void> {
  // Get the PR to get its ID
  const { data: pr } = await octokit.rest.pulls.get({
    owner,
    repo,
    pull_number: prNumber,
  });

  // Determine emoji based on score
  // Unfortunately GitHub reactions are limited to predefined set,
  // we can use comments with emoji instead
  const starEmoji = getStarRating(score);
  
  try {
    // Add star reaction to PR (uses heart instead of star for variety)
    let reaction: "+1" | "-1" | "confused" | "heart" | "laugh" | "hooray" | "rocket" | "eyes" = "+1";
    if (score < 30) reaction = "-1";
    else if (score < 50) reaction = "confused";
    else if (score >= 85) reaction = "heart";

    await octokit.rest.reactions.createForIssue({
      owner,
      repo,
      issue_number: prNumber,
      content: reaction,
    });
  } catch (error) {
    console.error("Failed to add reaction:", error);
  }
}

/**
 * Format analysis as a markdown comment
 * 
 * @param analysis Complete PR analysis
 * @returns Formatted markdown comment
 */
function formatAnalysisComment(analysis: CompletePRAnalysis): string {
  const stars = getStarRating(analysis.scoring.overallScore);
  const { scoring } = analysis;

  let comment = `## ${scoring.qualityLabel} ${stars}\n\n`;

  // Quick metrics
  comment += `| Metric | Value | Risk |\n`;
  comment += `|--------|-------|------|\n`;
  comment += `| Overall Score | ${scoring.overallScore.toFixed(0)}/100 | ${scoring.riskLevel} |\n`;
  comment += `| Review Time | ~${scoring.estimatedReviewTime} min | - |\n`;
  comment += `| AI Slop Probability | ${(analysis.aiDetection.probability * 100).toFixed(0)}% | ${analysis.aiDetection.confidence} |\n`;
  comment += `| Files Changed | ${analysis.filesChanged} | - |\n`;
  comment += `| Code Changes | +${analysis.linesAdded} / -${analysis.linesRemoved} | - |\n\n`;

  // Issue relevance
  if (analysis.relatedIssue) {
    comment += `### Related Issue\n`;
    comment += `- **#${analysis.relatedIssue.number}**: ${analysis.relatedIssue.title}\n`;
    comment += `- **Difficulty**: ${analysis.relatedIssue.difficulty}\n\n`;
  }

  // Contributor info
  comment += `### Contributor\n`;
  if (analysis.isFirstTimeContributor) {
    comment += `⚠️ **First-time contributor** - Requires extra review\n\n`;
  } else {
    comment += `✅ Known contributor with ${analysis.previousContributions} contributions\n\n`;
  }

  // AI Detection details
  if (analysis.aiDetection.indicators.length > 0) {
    comment += `### AI Pattern Detection\n`;
    comment += `**Probability**: ${(analysis.aiDetection.probability * 100).toFixed(0)}% (${analysis.aiDetection.confidence})\n\n`;
    comment += `**Detected Patterns**:\n`;
    for (const indicator of analysis.aiDetection.indicators) {
      comment += `- ${indicator}\n`;
    }
    comment += `\n`;
  }

  // Scoring breakdown
  comment += `### Quality Breakdown\n`;
  for (const component of scoring.components) {
    const scoreDisplay = component.score > 0 ? `+${component.score}` : component.score.toString();
    const icon = component.score > 0 ? "✅" : component.score < 0 ? "❌" : "➖";
    comment += `${icon} **${component.name}** (${scoreDisplay}): ${component.reason}\n`;
  }
  comment += `\n`;

  // Recommendations
  comment += `### Recommendations\n`;
  if (scoring.recommendations.length > 0) {
    for (const rec of scoring.recommendations) {
      comment += `${rec}\n`;
    }
  } else {
    comment += `✅ No major issues detected.\n`;
  }
  comment += `\n`;

  // Footer
  comment += `<details>\n`;
  comment += `<summary>📊 Full Analysis Report</summary>\n\n`;
  comment += `${analysis.report}\n`;
  comment += `</details>\n\n`;

  comment += `---\n`;
  comment += `*Generated by [PR Quality Analyzer](https://github.com/copilot/pr-analyzer) | [Dismiss Review](javascript:void(0))*\n`;

  return comment;
}

/**
 * Get label color based on label name
 * 
 * @param label Label name
 * @returns Hex color code
 */
function getLabelColor(label: string): string {
  if (label.includes("excellent")) return "28a745"; // Green
  if (label.includes("good")) return "32cd32"; // Green-yellow
  if (label.includes("fair")) return "ffa500"; // Orange
  if (label.includes("poor")) return "ff6b6b"; // Red
  if (label.includes("risk")) return "0366d6"; // Blue
  if (label.includes("ai-slop")) return "ff00ff"; // Magenta
  if (label.includes("high")) return "d73a49"; // Dark red
  return "cccccc"; // Gray default
}

/**
 * Create a check run for the PR
 * Useful for GitHub's PR check interface
 * 
 * @param octokit GitHub API client
 * @param owner Repository owner
 * @param repo Repository name
 * @param prNumber PR number
 * @param analysis PR analysis
 */
export async function createCheckRun(
  octokit: Octokit,
  owner: string,
  repo: string,
  prNumber: number,
  analysis: CompletePRAnalysis
): Promise<void> {
  try {
    // Get the head commit SHA
    const { data: pr } = await octokit.rest.pulls.get({
      owner,
      repo,
      pull_number: prNumber,
    });

    const conclusion = 
      analysis.scoring.riskLevel === "low" ? "success" :
      analysis.scoring.riskLevel === "medium" ? "neutral" :
      "failure";

    const summary = `
**Quality Score**: ${analysis.scoring.overallScore.toFixed(0)}/100
**AI Slop Probability**: ${(analysis.aiDetection.probability * 100).toFixed(0)}%
**Review Time**: ~${analysis.scoring.estimatedReviewTime} minutes
**Risk Level**: ${analysis.scoring.riskLevel}
    `.trim();

    // Create check run
    await octokit.rest.checks.create({
      owner,
      repo,
      name: "PR Quality Analysis",
      head_sha: pr.head.sha,
      status: "completed",
      conclusion: conclusion as "success" | "failure" | "neutral" | "skipped" | "stale" | "timed_out" | "action_required",
      output: {
        title: analysis.scoring.qualityLabel,
        summary,
        text: analysis.report,
      },
    });
  } catch (error) {
    console.error("Failed to create check run:", error);
    // Silently fail - check runs might not be available
  }
}

/**
 * Update PR with analysis results
 * Comprehensive operation that posts comment, adds labels, and reactions
 * 
 * @param octokit GitHub API client
 * @param owner Repository owner
 * @param repo Repository name
 * @param prNumber PR number
 * @param analysis Complete PR analysis
 * @param postComment Whether to post analysis comment
 */
export async function updatePRWithAnalysis(
  octokit: Octokit,
  owner: string,
  repo: string,
  prNumber: number,
  analysis: CompletePRAnalysis,
  postComment: boolean = true
): Promise<void> {
  try {
    // Post comment
    if (postComment) {
      await postAnalysisComment(octokit, owner, repo, prNumber, analysis);
      console.log(`Posted analysis comment on PR #${prNumber}`);
    }

    // Add labels
    await addQualityLabels(
      octokit,
      owner,
      repo,
      prNumber,
      analysis.scoring.overallScore,
      analysis.scoring.riskLevel,
      analysis.aiDetection.probability
    );
    console.log(`Added quality labels to PR #${prNumber}`);

    // Add reaction
    await addQualityReaction(octokit, owner, repo, prNumber, analysis.scoring.overallScore);
    console.log(`Added reaction to PR #${prNumber}`);

    // Create check run
    await createCheckRun(octokit, owner, repo, prNumber, analysis);
    console.log(`Created check run for PR #${prNumber}`);
  } catch (error) {
    console.error("Error updating PR with analysis:", error);
    throw error;
  }
}
