#!/usr/bin/env node

/**
 * MCP Server for PR Analysis
 *
 * This server provides tools for analyzing GitHub pull requests
 * for code quality and AI-generated content detection.
 *
 * Exposed Tools:
 * - analyze_pr: Analyzes a PR and returns quality metrics, AI detection, and recommendations
 */

import * as dotenv from "dotenv";

// Load environment variables from .env file
// Suppress dotenv logging to stderr to prevent MCP parsing warnings
const originalStderr = console.error;
console.error = () => {};
try {
  dotenv.config();
} finally {
  console.error = originalStderr;
}

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { analyzePrInputSchema } from "./schemas.js";
import { analyzePr } from "./handlers.js";

/**
 * Initialize the MCP server with name and version
 */
const server = new McpServer({
  name: "analyze-pr",
  version: "1.0.0",
});

/**
 * Register the analyze_pr tool
 *
 * This tool analyzes GitHub pull requests for code quality, AI-generated content,
 * and provides review recommendations with risk assessment.
 */
server.registerTool(
  "analyze_pr",
  {
    description:
      "Analyzes a GitHub pull request for code quality, AI-generated content probability, " +
      "and provides review recommendations. Returns quality metrics and risk assessment. " +
      "Detects AI slop patterns, checks issue relevance, evaluates contributor history, " +
      "and can post detailed analysis to the PR.",
    inputSchema: {
      owner: z
        .string()
        .min(1, "Owner must not be empty")
        .max(255, "Owner must be <= 255 characters")
        .describe("GitHub repository owner (username or organization)"),
      repo: z
        .string()
        .min(1, "Repository name must not be empty")
        .max(255, "Repository name must be <= 255 characters")
        .describe("GitHub repository name"),
      pr_number: z
        .number()
        .int("PR number must be an integer")
        .positive("PR number must be positive")
        .describe("Pull request number"),
      post_comment: z
        .boolean()
        .optional()
        .default(false)
        .describe(
          "Whether to post the analysis results as a comment on the PR with labels and reactions (default: false)"
        ),
    },
  },
  async (input) => {
    try {
      // Validate input against schema
      const validatedInput = analyzePrInputSchema.parse(input);

      // Call the analyze_pr handler with validated input
      const result = await analyzePr(validatedInput);

      // Return result as structured content
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    } catch (error) {
      // Handle validation or execution errors
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      
      // Log the error for debugging
      console.error(`Tool execution error:`, errorMessage);
      
      // Return error to MCP client
      throw new Error(`Failed to analyze PR: ${errorMessage}`);
    }
  }
);

/**
 * Start the server with stdio transport
 * This allows communication via standard input/output
 */
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("PR Analysis MCP Server started");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});