/**
 * Zod schemas for input validation
 */

import { z } from "zod";

/**
 * Schema for analyze_pr tool input validation
 *
 * Validates:
 * - owner: GitHub repository owner (required)
 * - repo: GitHub repository name (required)
 * - pr_number: Pull request number (required, positive integer)
 * - post_comment: Whether to post analysis as a comment (optional boolean)
 */
export const analyzePrInputSchema = z.object({
  owner: z
    .string()
    .min(1, "Owner must not be empty")
    .max(255, "Owner must be <= 255 characters"),
  repo: z
    .string()
    .min(1, "Repository name must not be empty")
    .max(255, "Repository name must be <= 255 characters"),
  pr_number: z
    .number()
    .int("PR number must be an integer")
    .positive("PR number must be positive"),
  post_comment: z
    .boolean()
    .optional()
    .default(false),
});

/**
 * Inferred TypeScript type from the schema
 * Used for type safety throughout the application
 */
export type AnalyzePrInput = z.infer<typeof analyzePrInputSchema>;
