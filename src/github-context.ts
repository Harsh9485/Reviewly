/**
 * GitHub Context Module
 * 
 * Retrieves project and user context from environment variables.
 * Requires GITHUB_TOKEN to be set in .env file or environment.
 */

import * as dotenv from "dotenv";

// Load environment variables from .env file
dotenv.config();

/**
 * GitHub context information
 */
export interface GitHubContext {
  userId: string;
  username: string;
  projectName: string;
  owner: string;
  repo: string;
  branch: string;
  token: string;
}

/**
 * Attempt to get GitHub context from multiple sources
 * 
 * Priority order:
 * 1. Environment variables (GITHUB_ACTOR, GITHUB_REPOSITORY, GITHUB_REF)
 * 2. GitHub Copilot extension context (if available)
 * 3. Manual configuration
 * 
 * @returns GitHub context object
 * @throws Error if sufficient context cannot be determined
 */
export function getGitHubContext(): GitHubContext {
  // Get from environment variables (from .env file or system environment)
  const ghActor = process.env.GITHUB_ACTOR || "unknown";
  const ghRepository = process.env.GITHUB_REPOSITORY || "";
  const ghRef = process.env.GITHUB_REF || "refs/heads/main";
  const ghToken = process.env.GITHUB_TOKEN;

  // Validate required token
  if (!ghToken) {
    throw new Error(
      "GITHUB_TOKEN environment variable is not set. " +
      "Please set it in your .env file or system environment."
    );
  }

  // Parse repository format: "owner/repo"
  const [owner, repo] = ghRepository.split("/");
  
  // Extract branch from ref: "refs/heads/branch-name"
  const branch = ghRef.replace("refs/heads/", "").replace("refs/tags/", "");

  if (!owner || !repo) {
    throw new Error(
      "Unable to determine GitHub context. Set GITHUB_REPOSITORY and GITHUB_TOKEN."
    );
  }

  if (!ghToken) {
    console.warn(
      "Warning: GITHUB_TOKEN not set. API calls will be limited to unauthenticated rate limits (60/hour)."
    );
  }

  return {
    userId: ghActor,
    username: ghActor,
    projectName: repo,
    owner,
    repo,
    branch,
    token: ghToken,
  };
}


