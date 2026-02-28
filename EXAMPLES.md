/**
 * Example test cases for the analyze_pr MCP tool
 *
 * These examples show how to use the server in practice.
 * The server expects MCP protocol messages over stdio.
 */

// Example 1: Basic PR analysis request
const example1 = {
  jsonrpc: "2.0",
  id: 1,
  method: "tools/call",
  params: {
    name: "analyze_pr",
    arguments: {
      owner: "microsoft",
      repo: "vscode",
      pr_number: 12345,
    },
  },
};

// Expected response:
// {
//   "quality_score": 78,
//   "ai_slop_probability": 0.2,
//   "estimated_review_time_minutes": 12,
//   "risk_level": "medium",
//   "summary": "PR #12345 shows standard complexity...",
//   "recommendation": "Recommend detailed review. Focus on algorithm logic and edge cases."
// }

// Example 2: PR analysis with comment posting
const example2 = {
  jsonrpc: "2.0",
  id: 2,
  method: "tools/call",
  params: {
    name: "analyze_pr",
    arguments: {
      owner: "torvalds",
      repo: "linux",
      pr_number: 98765,
      post_comment: true,
    },
  },
};

// Example 3: High-risk PR that triggers warnings
const example3 = {
  jsonrpc: "2.0",
  id: 3,
  method: "tools/call",
  params: {
    name: "analyze_pr",
    arguments: {
      owner: "google",
      repo: "tensorflow",
      pr_number: 55999,
    },
  },
};

// Expected response (high-risk example):
// {
//   "quality_score": 62,
//   "ai_slop_probability": 0.7,
//   "estimated_review_time_minutes": 25,
//   "risk_level": "high",
//   "summary": "PR #55999 shows elevated complexity with moderate code structure...",
//   "recommendation": "Flagged for thorough review. Verify all logic manually before approval."
// }

export { example1, example2, example3 };
