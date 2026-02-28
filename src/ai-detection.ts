/**
 * AI Detection Module
 * 
 * Detects patterns that suggest AI-generated code (GPT, Claude, etc.)
 * Analyzes code characteristics that are typical of AI slop.
 */

/**
 * AI detection score and reasoning
 */
export interface AIDetectionResult {
  probability: number; // 0-1 probability
  indicators: string[]; // List of detected indicators
  suspiciousPatterns: string[]; // Specific patterns found
  confidence: "low" | "medium" | "high";
}

/**
 * Patterns typical of AI-generated code
 */
const AI_GENERATION_PATTERNS = {
  // Over-commenting
  EXCESSIVE_COMMENTS: /\/\/\s+\w+.*\n\s*\/\/\s+\w+.*\n\s*\/\/\s+\w+/g,

  // Generic variable names
  GENERIC_NAMES: /\b(temp|tmp|data|value|result|item|thing|stuff)\b/gi,

  // Repetitive structure
  CODE_DUPLICATION: /(\{[\s\S]{20,100}\})\s*\1/g,

  // Overly verbose comments for simple code
  VERBOSE_SIMPLE: /\/\/\s+.{50,}/g,

  // Placeholder comments
  TODO_FIXME: /\/\/\s*(TODO|FIXME|XXX|HACK|NOTE|BUG):/g,

  // Generic error handling
  GENERIC_ERROR: /catch\s*\(\w+\)\s*\{\s*console\.(log|error)/gi,

  // Unnecessary type conversions
  TYPE_CONVERSIONS: /String\(|Number\(|Boolean\(/g,

  // Obvious null checks
  OBVIOUS_NULL_CHECKS:
    /if\s*\(\w+\s*(!==|!=)\s*(null|undefined|"")\)\s*\{\s*\/\//g,
};

/**
 * Detect AI-generated code patterns in raw diff content
 * 
 * @param diffContent Raw diff string
 * @returns AI detection result with probability and indicators
 */
export function detectAIGeneration(diffContent: string): AIDetectionResult {
  const indicators: string[] = [];
  const suspiciousPatterns: string[] = [];
  let totalScore = 0;

  // Only analyze added lines
  const addedLines = diffContent
    .split("\n")
    .filter((l) => l.startsWith("+") && !l.startsWith("++"));
  const content = addedLines.join("\n");

  // Check for excessive comments
  const commentMatches = content.match(AI_GENERATION_PATTERNS.EXCESSIVE_COMMENTS);
  if (commentMatches && commentMatches.length > 0) {
    indicators.push("excessive_comments");
    suspiciousPatterns.push(
      `Found ${commentMatches.length} patterns of excessive commenting`
    );
    totalScore += 0.15;
  }

  // Check for generic variable names
  const genericMatches = content.match(AI_GENERATION_PATTERNS.GENERIC_NAMES);
  if (genericMatches && genericMatches.length > 3) {
    indicators.push("generic_variable_names");
    suspiciousPatterns.push(
      `Found ${genericMatches.length} generic variable names`
    );
    totalScore += 0.1;
  }

  // Check for code duplication
  const dupMatches = content.match(AI_GENERATION_PATTERNS.CODE_DUPLICATION);
  if (dupMatches && dupMatches.length > 0) {
    indicators.push("code_duplication");
    suspiciousPatterns.push(
      `Found ${dupMatches.length} instances of duplicated code blocks`
    );
    totalScore += 0.2;
  }

  // Check for generic error handling
  const errorMatches = content.match(AI_GENERATION_PATTERNS.GENERIC_ERROR);
  if (errorMatches && errorMatches.length > 0) {
    indicators.push("generic_error_handling");
    suspiciousPatterns.push(
      `Found ${errorMatches.length} generic error handlers`
    );
    totalScore += 0.12;
  }

  // Check for obvious null checks
  const nullMatches = content.match(AI_GENERATION_PATTERNS.OBVIOUS_NULL_CHECKS);
  if (nullMatches && nullMatches.length > 0) {
    indicators.push("obvious_null_checks");
    suspiciousPatterns.push(
      `Found ${nullMatches.length} obvious null check patterns`
    );
    totalScore += 0.08;
  }

  // Check for unnecessary type conversions
  const typeMatches = content.match(AI_GENERATION_PATTERNS.TYPE_CONVERSIONS);
  if (typeMatches && typeMatches.length > 2) {
    indicators.push("type_conversions");
    suspiciousPatterns.push(
      `Found ${typeMatches.length} unnecessary type conversions`
    );
    totalScore += 0.1;
  }

  // Normalize score to 0-1 range
  const probability = Math.min(totalScore, 1);

  let confidence: "low" | "medium" | "high";
  if (probability < 0.2) {
    confidence = "low";
  } else if (probability < 0.6) {
    confidence = "medium";
  } else {
    confidence = "high";
  }

  // Remove duplicates
  const uniqueIndicators = [...new Set(indicators)];

  return {
    probability,
    indicators: uniqueIndicators,
    suspiciousPatterns,
    confidence,
  };
}

/**
 * Check if lines of code seem too large for AI slop
 * 
 * @param additions Lines added
 * @returns True if LOC seems suspiciously large or small
 */
export function detectSuspiciousLineCount(additions: number): boolean {
  // Suspiciously small PR (< 5 lines = likely incomplete)
  if (additions < 5) {
    return true;
  }

  // Suspiciously large PR (> 500 lines = should be split)
  if (additions > 500) {
    return true;
  }

  return false;
}

/**
 * Analyze code style consistency
 * Inconsistent style often indicates AI generation or multiple authors
 * 
 * @param diff Raw diff content
 * @returns Consistency score (0-1)
 */
export function analyzeCodeConsistency(diff: string): number {
  // Count different indentation patterns
  const indentPatterns = new Map<string, number>();
  const lines = diff.split("\n");

  for (const line of lines) {
    if (line.startsWith("+") && !line.startsWith("++")) {
      const match = line.match(/^\+(\s*)/);
      if (match) {
        const indent = match[1];
        indentPatterns.set(indent, (indentPatterns.get(indent) || 0) + 1);
      }
    }
  }

  // If too many different indentation patterns, style is inconsistent
  const patternCount = indentPatterns.size;
  const consistencyScore = Math.max(0, 1 - patternCount / 10);

  return consistencyScore;
}
