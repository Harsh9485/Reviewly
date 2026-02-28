/**
 * PR Analyzer Module
 * 
 * Comprehensive analysis of pull requests including:
 * - Issue relevance checking
 * - Code diff analysis
 * - Commit message quality
 * - File change relevance
 * - AI pattern detection
 * - Overall quality scoring
 */

import { Octokit } from "@octokit/rest";
import { detectAIGeneration } from "./ai-detection.js";
import { calculateQualityScore, ScoringContext, ScoringResult } from "./scoring-engine.js";

/**
 * Complete PR analysis result
 */
export interface CompletePRAnalysis {
  prNumber: number;
  title: string;
  author: string;
  exploredAt: Date;
  
  // Basic info
  createdAt: Date;
  updatedAt: Date;
  mergedAt?: Date;
  
  // Issue analysis
  relatedIssue?: {
    number: number;
    title: string;
    body: string;
    labels: string[];
    difficulty: "easy" | "medium" | "hard";
  };
  
  // Code analysis
  filesChanged: number;
  linesAdded: number;
  linesRemoved: number;
  changedFileNames: string[];
  
  // Commit analysis
  commits: Array<{
    message: string;
    hash: string;
    author: string;
  }>;
  
  // AI Detection
  aiDetection: {
    probability: number;
    indicators: string[];
    confidence: "low" | "medium" | "high";
  };
  
  // Contributor info
  isFirstTimeContributor: boolean;
  previousContributions: number;
  
  // Quality Scoring
  scoring: ScoringResult;
  
  // Generated report
  report: string;
}

/**
 * Analyze a GitHub pull request comprehensively
 * 
 * @param octokit GitHub API client
 * @param owner Repository owner
 * @param repo Repository name
 * @param prNumber Pull request number
 * @returns Complete analysis result
 */
export async function analyzePullRequest(
  octokit: Octokit,
  owner: string,
  repo: string,
  prNumber: number
): Promise<CompletePRAnalysis> {
  // Fetch PR details
  const { data: pr } = await octokit.rest.pulls.get({
    owner,
    repo,
    pull_number: prNumber,
  });

  // Fetch commits
  const { data: commits } = await octokit.rest.pulls.listCommits({
    owner,
    repo,
    pull_number: prNumber,
  });

  // Fetch files changed
  const { data: files } = await octokit.rest.pulls.listFiles({
    owner,
    repo,
    pull_number: prNumber,
  });

  // Fetch PR review comments for relevance check
  const { data: comments } = await octokit.rest.pulls.listReviewComments({
    owner,
    repo,
    pull_number: prNumber,
  });

  // Fetch diff
  const prDiff = await getPRDiff(octokit, owner, repo, prNumber);

  // Detect AI patterns in raw diff 🚩🚩🚩🚩
  const aiDetection = detectAIGeneration(prDiff);

  // Extract information
  const author = pr.user?.login || "unknown";
  const changedFileNames = files.map((f) => f.filename);
  const totalLinesAdded = files.reduce((sum, f) => sum + (f.additions || 0), 0);
  const totalLinesRemoved = files.reduce((sum, f) => sum + (f.deletions || 0), 0);

  // Analyze commits
  const commitList = commits.map((c) => ({
    message: c.commit.message,
    hash: c.sha.slice(0, 7),
    author: c.author?.login || c.commit.author?.name || "unknown",
  }));

  // Check commit message quality
  const commitMessageQuality = analyzeCommitMessageQuality(commitList);

  // Check for related issues
  const relatedIssues = extractIssuesFromPR(pr);
  let relatedIssue = undefined;
  
  if (relatedIssues.length > 0) {
    try {
      const { data: issue } = await octokit.rest.issues.get({
        owner,
        repo,
        issue_number: relatedIssues[0],
      });
      relatedIssue = {
        number: issue.number,
        title: issue.title,
        body: issue.body || "",
        labels: issue.labels.map((l) => typeof l === "string" ? l : l.name).filter((l): l is string => typeof l === "string"),
        difficulty: determineDifficulty(issue),
      };
    } catch (error) {
      console.error("Failed to fetch related issue:", error);
    }
  }

  // Analyze file relevance to issue
  const { fileRelevance, codeRelevance } = analyzeRelevance(
    changedFileNames,
    prDiff,
    relatedIssue?.body || ""
  );

  // Check contributor history
  const previousContributions = await countPreviousContributions(
    octokit,
    owner,
    repo,
    author
  );
  const isFirstTimeContributor = previousContributions === 0;

  // Description quality check
  const descriptionQuality = analyzeDescription(pr.body || "");

  // Build scoring context
  const context: ScoringContext = {
    submittedAt: new Date(pr.created_at),
    issueCreatedAt: relatedIssue
      ? new Date(pr.created_at) // Approximate for now
      : new Date(pr.created_at),
    issueDifficulty: relatedIssue?.difficulty || "medium",

    authorPreviousContributions: previousContributions,
    isFirstTimeContributor,

    hasScreenshots: pr.body?.includes("![") || false,
    hasVideos: pr.body?.includes("http") && pr.body?.includes("mp4|mov|webm") ? true : false,
    prDescriptionQuality: descriptionQuality,

    filesChanged: files.length,
    linesAdded: totalLinesAdded,
    linesRemoved: totalLinesRemoved,
    aiSloppiness: aiDetection.probability,

    commitCount: commits.length,
    commitMessageQuality,

    relatedIssueFound: relatedIssues.length > 0,
    changedFilesRelevantToIssue: fileRelevance,
    prDescriptionMentionsIssue: pr.body?.includes("#") ? true : false,
    codeChangesRelevantToIssue: codeRelevance,
  };

  // Calculate quality score
  const scoring = calculateQualityScore(context);

  // Generate report
  const report = generateReport(
    pr,
    relatedIssue,
    changedFileNames,
    totalLinesAdded,
    totalLinesRemoved,
    aiDetection,
    scoring,
    previousContributions
  );

  return {
    prNumber,
    title: pr.title,
    author,
    exploredAt: new Date(),
    createdAt: new Date(pr.created_at),
    updatedAt: new Date(pr.updated_at),
    mergedAt: pr.merged_at ? new Date(pr.merged_at) : undefined,
    relatedIssue,
    filesChanged: files.length,
    linesAdded: totalLinesAdded,
    linesRemoved: totalLinesRemoved,
    changedFileNames,
    commits: commitList,
    aiDetection: {
      probability: aiDetection.probability,
      indicators: aiDetection.indicators,
      confidence: aiDetection.confidence,
    },
    isFirstTimeContributor,
    previousContributions,
    scoring,
    report,
  };
}

/**
 * Fetch raw PR diff
 * 
 * @param octokit GitHub API client
 * @param owner Repository owner
 * @param repo Repository name
 * @param prNumber PR number
 * @returns Raw diff content
 */
async function getPRDiff(
  octokit: Octokit,
  owner: string,
  repo: string,
  prNumber: number
): Promise<string> {
  const response = await octokit.rest.pulls.get({
    owner,
    repo,
    pull_number: prNumber,
    headers: {
      Accept: "application/vnd.github.v3.diff",
    },
  });

  return response.data as any;
}

/**
 * Extract issue numbers mentioned in PR
 * 
 * @param pr PR object
 * @returns Issue numbers
 */
function extractIssuesFromPR(pr: any): number[] {
  const issueRegex = /#(\d+)/g;
  const issues = new Set<number>();
  
  const text = (pr.body || "") + " " + (pr.title || "");
  let match;
  while ((match = issueRegex.exec(text)) !== null) {
    issues.add(parseInt(match[1]));
  }
  
  return Array.from(issues);
}

/**
 * Determine issue difficulty from labels or body
 * 
 * @param issue Issue object
 * @returns Difficulty level
 */
function determineDifficulty(issue: any): "easy" | "medium" | "hard" {
  const labels = issue.labels.map((l: any) => typeof l === "string" ? l : l.name).join(" ").toLowerCase();
  
  if (labels.includes("hard") || labels.includes("difficulty-hard")) return "hard";
  if (labels.includes("easy") || labels.includes("difficulty-easy")) return "easy";
  
  return "medium";
}

/**
 * Analyze relevance of changed files and code to issue
 * 
 * @param fileNames Changed files
 * @param diff PR diff
 * @param issueBody Issue description
 * @returns File and code relevance percentages
 */
function analyzeRelevance(fileNames: string[], diff: string, issueBody: string): { fileRelevance: number; codeRelevance: number } {
  // Extract keywords from issue
  const issueKeywords = new Set(
    issueBody
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 3)
  );

  // Check file names
  let relevantFiles = 0;
  for (const fileName of fileNames) {
    const nameKeywords = fileName.toLowerCase().split(/[\/\-_\.]/);
    const matches = nameKeywords.filter((k) => issueKeywords.has(k)).length;
    if (matches > 0) {
      relevantFiles++;
    }
  }

  const fileRelevance = fileNames.length > 0 ? (relevantFiles / fileNames.length) * 100 : 50;

  // Check code relevance (simple heuristic: common terms)
  const diffLines = diff.toLowerCase();
  let relevantLines = 0;
  let totalAddedLines = 0;

  for (const keyword of Array.from(issueKeywords)) {
    const count = (diffLines.match(new RegExp(keyword, "g")) || []).length;
    relevantLines += count;
  }

  // Count total added lines
  const addedLineCount = (diff.match(/^\+(?!\+\+)/gm) || []).length;
  totalAddedLines = addedLineCount || 1;

  const codeRelevance = Math.min(100, (relevantLines / totalAddedLines) * 100 * 2);

  return {
    fileRelevance: Math.min(100, fileRelevance),
    codeRelevance: Math.min(100, codeRelevance),
  };
}

/**
 * Analyze commit message quality
 * 
 * @param commits Commit list
 * @returns Quality score 0-10
 */
function analyzeCommitMessageQuality(commits: Array<{ message: string }>): number {
  if (commits.length === 0) return 0;

  let score = 0;
  let count = 0;

  for (const commit of commits) {
    const msg = commit.message.split("\n")[0]; // First line only
    
    // Check message length (50-72 chars is ideal)
    if (msg.length >= 30 && msg.length <= 100) score += 2;
    else if (msg.length > 10) score += 1;
    
    // Check for imperative mood (starts with verb)
    if (/^(add|fix|remove|refactor|update|implement|change|improve)/i.test(msg)) {
      score += 2;
    }
    
    // Check for clarity (no generic messages)
    if (!msg.match(/^(.*|fix|update|changes|misc)/i)) {
      score += 1;
    }
    
    count++;
  }

  return Math.min(10, (score / count) * 2);
}

/**
 * Analyze PR description quality
 * 
 * @param description PR description
 * @returns Quality score 0-10
 */
function analyzeDescription(description: string): number {
  if (!description) return 0;

  let score = 0;

  // Length check
  if (description.length > 100) score += 2;
  else if (description.length > 20) score += 1;

  // Structure check
  if (description.includes("\n")) score += 1; // Multiple paragraphs
  if (description.includes("-") || description.includes("•")) score += 1; // Lists

  // Content check
  if (description.includes("fix") || description.includes("implement")) score += 1;
  if (description.includes("why") || description.includes("motivation")) score += 1;
  if (description.includes("test")) score += 1;
  if (description.includes("break")) score += 1; // Breaking changes

  return Math.min(10, score);
}

/**
 * Count previous contributions by author
 * 
 * @param octokit GitHub API client
 * @param owner Repository owner
 * @param repo Repository name
 * @param author Author username
 * @returns Number of previous contributions
 */
async function countPreviousContributions(
  octokit: Octokit,
  owner: string,
  repo: string,
  author: string
): Promise<number> {
  try {
    const { data } = await octokit.rest.repos.listContributors({
      owner,
      repo,
      per_page: 100,
    });

    const contributor = data.find((c) => c.login === author);
    return contributor?.contributions || 0;
  } catch (error) {
    console.error("Failed to count contributions:", error);
    return 0;
  }
}

/**
 * Generate human-readable analysis report
 * 
 * @param pr PR object
 * @param issue Related issue
 * @param files Changed files
 * @param added Lines added
 * @param removed Lines removed
 * @param aiDetection AI detection result
 * @param scoring Scoring result
 * @param contributions Contributor contributions
 * @returns Markdown report
 */
function generateReport(
  pr: any,
  issue: any,
  files: string[],
  added: number,
  removed: number,
  aiDetection: any,
  scoring: any,
  contributions: number
): string {
  const stars = "⭐".repeat(Math.ceil(scoring.overallScore / 20));
  const timestamp = new Date().toISOString().split("T")[0];

  let report = `# PR Analysis Report #${pr.number}\n\n`;
  report += `**${scoring.qualityLabel}** ${stars}\n`;
  report += `**Overall Score**: ${scoring.overallScore.toFixed(0)}/100\n`;
  report += `**Risk Level**: ${scoring.riskLevel.toUpperCase()}\n`;
  report += `**Estimated Review Time**: ${scoring.estimatedReviewTime} minutes\n\n`;

  report += `## PR Details\n`;
  report += `- **Author**: @${pr.user?.login}\n`;
  report += `- **Created**: ${new Date(pr.created_at).toLocaleDateString()}\n`;
  report += `- **Files Changed**: ${files.length}\n`;
  report += `- **Lines Added/Removed**: +${added}/-${removed}\n`;
  report += `- **Contributor Status**: ${contributions > 0 ? `Known contributor (${contributions} contributions)` : "First-time contributor"}\n\n`;

  if (issue) {
    report += `## Related Issue\n`;
    report += `- **Issue**: #${issue.number}\n`;
    report += `- **Title**: ${issue.title}\n`;
    report += `- **Difficulty**: ${issue.difficulty}\n\n`;
  }

  report += `## Code Quality Analysis\n`;
  report += `- **AI Sloppiness**: ${(aiDetection.probability * 100).toFixed(0)}%\n`;
  report += `- **Confidence**: ${aiDetection.confidence}\n`;
  
  if (aiDetection.indicators.length > 0) {
    report += `- **Indicators**: ${aiDetection.indicators.join(", ")}\n`;
  }
  report += `\n`;

  report += `## Recommendations\n`;
  for (const rec of scoring.recommendations) {
    report += `${rec}\n`;
  }

  report += `\n---\n`;
  report += `*Analysis generated on ${timestamp} by PR Quality Analyzer*\n`;

  return report;
}
