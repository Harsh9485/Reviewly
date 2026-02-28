/**
 * Scoring Engine Module
 * 
 * Implements the comprehensive scoring system for PR quality assessment.
 * Scores different aspects: time, contributor, documentation, code, commits, relevance.
 */

/**
 * Individual scoring component
 */
export interface ScoreComponent {
  name: string;
  score: number; // -5 to +5
  reason: string;
  weight: number; // 0-1
}

/**
 * Scoring context with all PR information
 */
export interface ScoringContext {
  // Timing
  submittedAt: Date;
  issueCreatedAt: Date;
  issueDifficulty: "easy" | "medium" | "hard";

  // Contributor
  authorPreviousContributions: number;
  isFirstTimeContributor: boolean;

  // Documentation
  hasScreenshots: boolean;
  hasVideos: boolean;
  prDescriptionQuality: number; // 0-10

  // Code
  filesChanged: number;
  linesAdded: number;
  linesRemoved: number;
  aiSloppiness: number; // 0-1

  // Commits
  commitCount: number;
  commitMessageQuality: number; // 0-10

  // Relevance
  relatedIssueFound: boolean;
  changedFilesRelevantToIssue: number; // 0-100 percentage
  prDescriptionMentionsIssue: boolean;
  codeChangesRelevantToIssue: number; // 0-100 percentage
}

/**
 * Final scoring result
 */
export interface ScoringResult {
  overallScore: number; // 0-100
  components: ScoreComponent[];
  riskLevel: "low" | "medium" | "high";
  qualityLabel: string;
  recommendations: string[];
  estimatedReviewTime: number; // minutes
}

/**
 * Score the speed of PR submission
 * 
 * @param submittedAt PR submission time
 * @param issueCreatedAt Issue creation time
 * @param difficulty Issue difficulty level
 * @returns Score component
 */
function scoreSubmissionSpeed(
  submittedAt: Date,
  issueCreatedAt: Date,
  difficulty: "easy" | "medium" | "hard"
): ScoreComponent {
  const timeDiff = submittedAt.getTime() - issueCreatedAt.getTime();
  const minutesDiff = timeDiff / (1000 * 60);

  let score = 0;
  let reason = "";

  if (difficulty === "hard") {
    if (minutesDiff < 5) {
      score = -3;
      reason = "Hard issue solved in < 5 min (likely AI slop, no real work)";
    } else if (minutesDiff < 15) {
      score = -1;
      reason = "Hard issue solved very quickly (suspicious)";
    } else if (minutesDiff < 60) {
      score = 1;
      reason = "Hard issue solved quickly (reasonable)";
    } else {
      score = 3;
      reason = "Hard issue solved with reasonable time investment";
    }
  } else if (difficulty === "medium") {
    if (minutesDiff < 2) {
      score = -2;
      reason = "Medium issue solved in < 2 min (likely AI slop)";
    } else if (minutesDiff < 10) {
      score = 0;
      reason = "Medium issue solved quickly";
    } else {
      score = 1;
      reason = "Medium issue solved with adequate time";
    }
  } else {
    // Easy
    if (minutesDiff > 30) {
      score = 0;
      reason = "Easy issue with reasonable effort";
    } else {
      score = 1;
      reason = "Easy issue solved quickly";
    }
  }

  return {
    name: "submission_speed",
    score,
    reason,
    weight: difficulty === "hard" ? 0.15 : 0.1,
  };
}

/**
 * Score contributor experience/history
 * 
 * @param previousContributions Number of previous contributions
 * @param isFirstTime Is this first contribution
 * @returns Score component
 */
function scoreContributorExperience(
  previousContributions: number,
  isFirstTime: boolean
): ScoreComponent {
  let score = 0;
  let reason = "";

  if (isFirstTime) {
    score = -1;
    reason = "First-time contributor (higher risk of AI slop)";
  } else if (previousContributions === 0) {
    score = 0;
    reason = "No previous contributions to this repo";
  } else if (previousContributions < 3) {
    score = 1;
    reason = "Limited contribution history";
  } else if (previousContributions < 10) {
    score = 2;
    reason = "Known contributor with some history";
  } else {
    score = 3;
    reason = "Experienced contributor (trusted)";
  }

  return {
    name: "contributor_experience",
    score,
    reason,
    weight: 0.12,
  };
}

/**
 * Score documentation quality
 * 
 * @param hasScreenshots PR includes screenshots
 * @param hasVideos PR includes videos
 * @param descriptionQuality 0-10 description quality score
 * @returns Score component
 */
function scoreDocumentation(
  hasScreenshots: boolean,
  hasVideos: boolean,
  descriptionQuality: number
): ScoreComponent {
  let score = 0;

  if (hasScreenshots) score += 1;
  if (hasVideos) score += 2;

  // Map quality 0-10 to score -2 to +3
  const qualityScore = (descriptionQuality / 10) * 5 - 2.5;
  score += qualityScore;

  score = Math.min(score, 5); // Cap at 5

  const reasons = [];
  if (hasScreenshots) reasons.push("includes screenshots");
  if (hasVideos) reasons.push("includes videos");
  reasons.push(`description quality: ${descriptionQuality}/10`);

  return {
    name: "documentation",
    score,
    reason: `Good documentation (${reasons.join(", ")})`,
    weight: 0.1,
  };
}

/**
 * Score code quality indicators
 * 
 * @param linesAdded Lines added
 * @param linesRemoved Lines removed
 * @param aiSloppiness AI sloppiness score
 * @returns Score component
 */
function scoreCodeQuality(
  linesAdded: number,
  linesRemoved: number,
  aiSloppiness: number
): ScoreComponent {
  let score = 0;
  const reasons = [];

  // Check code size appropriateness
  if (linesAdded < 3) {
    score -= 2;
    reasons.push("too few lines added");
  } else if (linesAdded > 500) {
    score -= 1;
    reasons.push("very large change (should split)");
  } else if (linesAdded > 100) {
    score -= 0.5;
    reasons.push("large change");
  } else {
    score += 0.5;
    reasons.push("reasonable code size");
  }

  // Check for refactoring
  if (linesRemoved > linesAdded * 0.3) {
    score += 1;
    reasons.push("good refactoring (removed code)");
  }

  // AI sloppiness check
  if (aiSloppiness > 0.7) {
    score -= 3;
    reasons.push("high AI sloppiness detected");
  } else if (aiSloppiness > 0.4) {
    score -= 1;
    reasons.push("moderate AI patterns detected");
  } else if (aiSloppiness < 0.2) {
    score += 1;
    reasons.push("low AI sloppiness (appears manual)");
  }

  score = Math.max(-5, Math.min(score, 5)); // Clamp to -5..5

  return {
    name: "code_quality",
    score,
    reason: `Code quality assessment (${reasons.join(", ")})`,
    weight: 0.2,
  };
}

/**
 * Score commit message quality
 * 
 * @param commitCount Number of commits
 * @param messageQuality Commit message quality 0-10
 * @returns Score component
 */
function scoreCommits(commitCount: number, messageQuality: number): ScoreComponent {
  let score = 0;
  const reasons = [];

  if (commitCount === 1) {
    score = -1;
    reasons.push("single commit (should have logical separation)");
  } else if (commitCount > 10) {
    score = -1;
    reasons.push("too many commits (should squash)");
  } else if (commitCount >= 2 && commitCount <= 5) {
    score = 1;
    reasons.push("good commit separation");
  }

  // Message quality
  if (messageQuality < 3) {
    score -= 2;
    reasons.push("unclear commit messages");
  } else if (messageQuality < 6) {
    score -= 0.5;
    reasons.push("basic commit messages");
  } else if (messageQuality >= 8) {
    score += 2;
    reasons.push("excellent commit messages");
  } else {
    score += 1;
    reasons.push("good commit messages");
  }

  score = Math.max(-5, Math.min(score, 5));

  return {
    name: "commits",
    score,
    reason: `Commit quality (${reasons.join(", ")})`,
    weight: 0.1,
  };
}

/**
 * Score issue relevance
 * 
 * @param relatedIssueFound Related issue found
 * @param filesRelevant Relevant files percentage
 * @param descriptionMentionsIssue Description mentions issue
 * @param codeRelevant Relevant code percentage
 * @returns Score component
 */
function scoreRelevance(
  relatedIssueFound: boolean,
  filesRelevant: number,
  descriptionMentionsIssue: boolean,
  codeRelevant: number
): ScoreComponent {
  let score = 0;
  const reasons = [];

  if (!relatedIssueFound) {
    score = -3;
    reasons.push("no related issue found");
  } else {
    score = 1;
    reasons.push("addresses related issue");

    if (descriptionMentionsIssue) {
      score += 1;
      reasons.push("description mentions issue");
    }
  }

  // Check file relevance
  if (filesRelevant >= 80) {
    score += 2;
    reasons.push("files highly relevant");
  } else if (filesRelevant >= 50) {
    score += 1;
    reasons.push("files mostly relevant");
  } else if (filesRelevant >= 20) {
    score -= 0.5;
    reasons.push("some unrelated file changes");
  } else {
    score -= 2;
    reasons.push("files not relevant to issue");
  }

  // Check code relevance
  if (codeRelevant >= 80) {
    score += 1.5;
    reasons.push("code directly addresses issue");
  } else if (codeRelevant >= 50) {
    score += 0.5;
    reasons.push("code mostly addresses issue");
  } else {
    score -= 1;
    reasons.push("code change lacks focus");
  }

  score = Math.max(-5, Math.min(score, 5));

  return {
    name: "issue_relevance",
    score,
    reason: `Issue relevance (${reasons.join(", ")})`,
    weight: 0.25,
  };
}

/**
 * Calculate overall quality score from components
 * 
 * @param context Scoring context with PR information
 * @returns Complete scoring result
 */
export function calculateQualityScore(context: ScoringContext): ScoringResult {
  const components: ScoreComponent[] = [];

  // Score all aspects
  components.push(
    scoreSubmissionSpeed(context.submittedAt, context.issueCreatedAt, context.issueDifficulty)
  );
  components.push(
    scoreContributorExperience(context.authorPreviousContributions, context.isFirstTimeContributor)
  );
  components.push(
    scoreDocumentation(context.hasScreenshots, context.hasVideos, context.prDescriptionQuality)
  );
  components.push(
    scoreCodeQuality(context.linesAdded, context.linesRemoved, context.aiSloppiness)
  );
  components.push(scoreCommits(context.commitCount, context.commitMessageQuality));
  components.push(
    scoreRelevance(
      context.relatedIssueFound,
      context.changedFilesRelevantToIssue,
      context.prDescriptionMentionsIssue,
      context.codeChangesRelevantToIssue
    )
  );

  // Calculate weighted average
  let weightedSum = 0;
  let weightSum = 0;

  for (const component of components) {
    weightedSum += component.score * component.weight;
    weightSum += component.weight;
  }

  // Normalize: score is -5 to +5, convert to 0-100
  const normalizedScore = (weightedSum / weightSum + 5) / 10 * 100;
  const overallScore = Math.max(0, Math.min(100, normalizedScore));

  // Determine risk level
  let riskLevel: "low" | "medium" | "high";
  if (overallScore >= 70) {
    riskLevel = "low";
  } else if (overallScore >= 40) {
    riskLevel = "medium";
  } else {
    riskLevel = "high";
  }

  // Determine quality label
  let qualityLabel = "";
  if (overallScore >= 85) {
    qualityLabel = "🌟 Excellent";
  } else if (overallScore >= 70) {
    qualityLabel = "✅ Good";
  } else if (overallScore >= 50) {
    qualityLabel = "⚠️ Fair";
  } else if (overallScore >= 30) {
    qualityLabel = "❌ Poor";
  } else {
    qualityLabel = "🚫 Very Poor (Likely AI Slop)";
  }

  // Generate recommendations
  const recommendations: string[] = [];

  const lowScoringComponents = components.filter((c) => c.score < 0);
  for (const component of lowScoringComponents) {
    recommendations.push(`• ${component.reason}`);
  }

  if (recommendations.length === 0) {
    recommendations.push("• No major issues detected. Ready to review.");
  }

  // Estimate review time
  const baseTime = 10;
  const sizeMultiplier = Math.max(1, (context.linesAdded + context.linesRemoved) / 50);
  const complexityMultiplier = 1 + (1 - context.aiSloppiness) * 0.5;
  const estimatedReviewTime = Math.ceil(baseTime * sizeMultiplier * complexityMultiplier);

  return {
    overallScore,
    components,
    riskLevel,
    qualityLabel,
    recommendations,
    estimatedReviewTime,
  };
}

/**
 * Get star rating based on overall score
 * 
 * @param score 0-100 score
 * @returns Star emoji representation
 */
export function getStarRating(score: number): string {
  if (score >= 90) return "⭐⭐⭐⭐⭐";
  if (score >= 75) return "⭐⭐⭐⭐";
  if (score >= 60) return "⭐⭐⭐";
  if (score >= 45) return "⭐⭐";
  return "⭐";
}
