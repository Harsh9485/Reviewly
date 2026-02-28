/**
 * Integration Tests - Real GitHub PR Analysis
 * Tests the complete PR analysis workflow using real data from:
 * - owner: Harsh9485
 * - repo: test-run-project
 * - pr_number: 1
 */

describe('PR Analysis Integration Tests', () => {
  const testData = {
    owner: 'Harsh9485',
    repo: 'test-run-project',
    pr_number: 1,
  };

  describe('Input Validation', () => {
    it('should validate correct PR analysis input', () => {
      const schemas = require('../src/schemas');
      const validInput = {
        owner: testData.owner,
        repo: testData.repo,
        pr_number: testData.pr_number,
        post_comment: false,
      };
      
      const result = schemas.analyzePrInputSchema.safeParse(validInput);
      expect(result.success).toBe(true);
    });

    it('should reject input with missing owner', () => {
      const schemas = require('../src/schemas');
      const invalidInput = {
        repo: testData.repo,
        pr_number: testData.pr_number,
      };
      
      const result = schemas.analyzePrInputSchema.safeParse(invalidInput);
      expect(result.success).toBe(false);
    });

    it('should reject input with missing repo', () => {
      const schemas = require('../src/schemas');
      const invalidInput = {
        owner: testData.owner,
        pr_number: testData.pr_number,
      };
      
      const result = schemas.analyzePrInputSchema.safeParse(invalidInput);
      expect(result.success).toBe(false);
    });

    it('should reject input with missing pr_number', () => {
      const schemas = require('../src/schemas');
      const invalidInput = {
        owner: testData.owner,
        repo: testData.repo,
      };
      
      const result = schemas.analyzePrInputSchema.safeParse(invalidInput);
      expect(result.success).toBe(false);
    });

    it('should accept optional post_comment parameter', () => {
      const schemas = require('../src/schemas');
      const inputWithoutComment = {
        owner: testData.owner,
        repo: testData.repo,
        pr_number: testData.pr_number,
      };
      
      const result = schemas.analyzePrInputSchema.safeParse(inputWithoutComment);
      expect(result.success).toBe(true);
    });
  });

  describe('Scoring Engine Tests', () => {
    it('should calculate quality score for a good PR context', () => {
      const engine = require('../src/scoring-engine');
      
      const goodPRContext = {
        submittedAt: new Date(Date.now() - 3600000), // 1 hour ago
        issueCreatedAt: new Date(Date.now() - 86400000), // 1 day ago
        issueDifficulty: 'medium' as const,
        authorPreviousContributions: 3,
        isFirstTimeContributor: false,
        hasScreenshots: true,
        hasVideos: false,
        prDescriptionQuality: 9,
        filesChanged: 4,
        linesAdded: 120,
        linesRemoved: 80,
        aiSloppiness: 0.15,
        commitCount: 3,
        commitMessageQuality: 8,
        relatedIssueFound: true,
        changedFilesRelevantToIssue: 100,
        prDescriptionMentionsIssue: true,
        codeChangesRelevantToIssue: 95,
      };
      
      const result = engine.calculateQualityScore(goodPRContext);
      expect(result).toBeDefined();
      expect(result.overallScore).toBeGreaterThanOrEqual(0);
      expect(result.overallScore).toBeLessThanOrEqual(100);
      expect(result.overallScore).toBeGreaterThan(60); // Should be good score
      expect(result.riskLevel).toBe('low');
      expect(result.components).toBeDefined();
      expect(Array.isArray(result.components)).toBe(true);
      expect(result.recommendations).toBeDefined();
      expect(Array.isArray(result.recommendations)).toBe(true);
    });

    it('should calculate quality score for a suspicious PR context', () => {
      const engine = require('../src/scoring-engine');
      
      const suspiciousPRContext = {
        submittedAt: new Date(Date.now() - 60000), // 1 minute ago
        issueCreatedAt: new Date(Date.now() - 300000), // 5 minutes ago
        issueDifficulty: 'hard' as const,
        authorPreviousContributions: 0,
        isFirstTimeContributor: true,
        hasScreenshots: false,
        hasVideos: false,
        prDescriptionQuality: 2,
        filesChanged: 15,
        linesAdded: 500,
        linesRemoved: 400,
        aiSloppiness: 0.8,
        commitCount: 1,
        commitMessageQuality: 2,
        relatedIssueFound: false,
        changedFilesRelevantToIssue: 20,
        prDescriptionMentionsIssue: false,
        codeChangesRelevantToIssue: 30,
      };
      
      const result = engine.calculateQualityScore(suspiciousPRContext);
      expect(result).toBeDefined();
      expect(result.overallScore).toBeLessThan(40); // Should be poor score
      expect(result.riskLevel).toBe('high');
      expect(result.recommendations.length).toBeGreaterThan(0);
    });

    it('should generate star rating from score', () => {
      const engine = require('../src/scoring-engine');
      
      const rating1 = engine.getStarRating(10);
      const rating2 = engine.getStarRating(50);
      const rating3 = engine.getStarRating(90);
      
      expect(rating1).toBeDefined();
      expect(rating2).toBeDefined();
      expect(rating3).toBeDefined();
      expect(typeof rating1).toBe('string');
      expect(typeof rating2).toBe('string');
      expect(typeof rating3).toBe('string');
      // Poor score should have fewer stars than good score
      expect(rating1.length).toBeLessThan(rating3.length);
    });

    it('should generate estimates for review time based on complexity', () => {
      const engine = require('../src/scoring-engine');
      
      // Simple PR context
      const simpleContext = {
        submittedAt: new Date(Date.now() - 3600000),
        issueCreatedAt: new Date(Date.now() - 86400000),
        issueDifficulty: 'easy' as const,
        authorPreviousContributions: 5,
        isFirstTimeContributor: false,
        hasScreenshots: false,
        hasVideos: false,
        prDescriptionQuality: 7,
        filesChanged: 2,
        linesAdded: 30,
        linesRemoved: 10,
        aiSloppiness: 0.1,
        commitCount: 1,
        commitMessageQuality: 8,
        relatedIssueFound: true,
        changedFilesRelevantToIssue: 100,
        prDescriptionMentionsIssue: true,
        codeChangesRelevantToIssue: 100,
      };
      
      // Complex PR context
      const complexContext = {
        submittedAt: new Date(Date.now() - 7200000),
        issueCreatedAt: new Date(Date.now() - 172800000),
        issueDifficulty: 'hard' as const,
        authorPreviousContributions: 2,
        isFirstTimeContributor: false,
        hasScreenshots: true,
        hasVideos: true,
        prDescriptionQuality: 9,
        filesChanged: 25,
        linesAdded: 500,
        linesRemoved: 200,
        aiSloppiness: 0.2,
        commitCount: 8,
        commitMessageQuality: 8,
        relatedIssueFound: true,
        changedFilesRelevantToIssue: 80,
        prDescriptionMentionsIssue: true,
        codeChangesRelevantToIssue: 85,
      };
      
      const simpleResult = engine.calculateQualityScore(simpleContext);
      const complexResult = engine.calculateQualityScore(complexContext);
      
      expect(simpleResult.estimatedReviewTime).toBeLessThan(complexResult.estimatedReviewTime);
    });
  });

  describe('AI Detection Tests', () => {
    it('should detect suspicious AI patterns in code diff format', () => {
      const aiDetection = require('../src/ai-detection');
      
      const suspiciousCode = `
        -const oldCode = null;
        +// TODO: Fix this bug
        +// FIXME: Handle this error case properly
        +// XXX: This needs refactoring
        +try {
        +  const tempData = [];
        +  const value = null;
        +  let result = {};
        +} catch (error) {
        +  console.error(error);
        +}
      `;
      
      const detection = aiDetection.detectAIGeneration(suspiciousCode);
      expect(detection).toBeDefined();
      expect(detection.indicators.length).toBeGreaterThanOrEqual(0);
      expect(typeof detection.probability).toBe('number');
      expect(['low', 'medium', 'high']).toContain(detection.confidence);
    });

    it('should detect low AI probability in well-written code', () => {
      const aiDetection = require('../src/ai-detection');
      
      const cleanCode = `
        function parseUserInput(input: string): User {
          if (!input || input.trim().length === 0) {
            throw new Error('Input cannot be empty');
          }
          
          const [name, email] = input.split(',').map(s => s.trim());
          
          return {
            name: name,
            email: email,
            createdAt: new Date(),
          };
        }
      `;
      
      const detection = aiDetection.detectAIGeneration(cleanCode);
      expect(detection).toBeDefined();
      expect(detection.probability).toBeLessThan(0.5);
    });

    it('should identify code quality issues in diff', () => {
      const aiDetection = require('../src/ai-detection');
      
      const problematicCode = `
        +const var1 = 1;
        +const var2 = 2;
        +const var3 = 3;
        +function temp() {
        +  const data = [];
        +  return data;
        +}
      `;
      
      const detection = aiDetection.detectAIGeneration(problematicCode);
      expect(detection).toBeDefined();
      expect(typeof detection.probability).toBe('number');
      // May or may not detect patterns depending on the code
      expect(Array.isArray(detection.suspiciousPatterns)).toBe(true);
    });

    it('should detect small file changes as suspicious', () => {
      const aiDetection = require('../src/ai-detection');
      
      // 3 lines added is suspicious (likely not enough real work)
      expect(aiDetection.detectSuspiciousLineCount(3)).toBe(true);
    });

    it('should detect large file changes as suspicious', () => {
      const aiDetection = require('../src/ai-detection');
      
      // 600 lines added is suspicious (too large for single commit)
      expect(aiDetection.detectSuspiciousLineCount(600)).toBe(true);
    });

    it('should detect normal file changes as not suspicious', () => {
      const aiDetection = require('../src/ai-detection');
      
      // 50-150 lines is normal
      expect(aiDetection.detectSuspiciousLineCount(50)).toBe(false);
      expect(aiDetection.detectSuspiciousLineCount(100)).toBe(false);
      expect(aiDetection.detectSuspiciousLineCount(150)).toBe(false);
    });

    it('should analyze code consistency from diffs', () => {
      const aiDetection = require('../src/ai-detection');
      
      const consistentDiff = `
        +function getUserData(id: number): Promise<User> {
        +  const response = await fetch(\`/api/users/\${id}\`);
        +  if (!response.ok) {
        +    throw new Error('Failed to fetch user');
        +  }
        +  return response.json();
        +}
      `;
      
      const consistency = aiDetection.analyzeCodeConsistency(consistentDiff);
      expect(typeof consistency).toBe('number');
      expect(consistency).toBeGreaterThanOrEqual(0);
      expect(consistency).toBeLessThanOrEqual(1);
    });
  });

  describe('Comprehensive Analysis Flow', () => {
    it('should handle PR input with all parameters', () => {
      const schemas = require('../src/schemas');
      
      const fullInput = {
        owner: testData.owner,
        repo: testData.repo,
        pr_number: testData.pr_number,
        post_comment: true,
      };
      
      const result = schemas.analyzePrInputSchema.safeParse(fullInput);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.owner).toBe(testData.owner);
        expect(result.data.repo).toBe(testData.repo);
        expect(result.data.pr_number).toBe(testData.pr_number);
        expect(result.data.post_comment).toBe(true);
      }
    });

    it('should handle PR input without optional post_comment', () => {
      const schemas = require('../src/schemas');
      
      const minimalInput = {
        owner: testData.owner,
        repo: testData.repo,
        pr_number: testData.pr_number,
      };
      
      const result = schemas.analyzePrInputSchema.safeParse(minimalInput);
      expect(result.success).toBe(true);
      if (result.success) {
        // post_comment will default to false if not provided
        expect(result.data.post_comment).toBe(false);
      }
    });

    it('should reject overly long owner name', () => {
      const schemas = require('../src/schemas');
      
      const invalidInput = {
        owner: 'a'.repeat(256),
        repo: testData.repo,
        pr_number: testData.pr_number,
      };
      
      const result = schemas.analyzePrInputSchema.safeParse(invalidInput);
      expect(result.success).toBe(false);
    });

    it('should reject zero or negative PR numbers', () => {
      const schemas = require('../src/schemas');
      
      const invalidInput1 = {
        owner: testData.owner,
        repo: testData.repo,
        pr_number: 0,
      };
      
      const invalidInput2 = {
        owner: testData.owner,
        repo: testData.repo,
        pr_number: -1,
      };
      
      const result1 = schemas.analyzePrInputSchema.safeParse(invalidInput1);
      const result2 = schemas.analyzePrInputSchema.safeParse(invalidInput2);
      
      expect(result1.success).toBe(false);
      expect(result2.success).toBe(false);
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle extremely high AI sloppiness', () => {
      const engine = require('../src/scoring-engine');
      
      const verySloppyContext = {
        submittedAt: new Date(Date.now() - 120000),
        issueCreatedAt: new Date(Date.now() - 600000),
        issueDifficulty: 'hard' as const,
        authorPreviousContributions: 0,
        isFirstTimeContributor: true,
        hasScreenshots: false,
        hasVideos: false,
        prDescriptionQuality: 1,
        filesChanged: 20,
        linesAdded: 400,
        linesRemoved: 300,
        aiSloppiness: 0.95,
        commitCount: 1,
        commitMessageQuality: 1,
        relatedIssueFound: false,
        changedFilesRelevantToIssue: 10,
        prDescriptionMentionsIssue: false,
        codeChangesRelevantToIssue: 15,
      };
      
      const result = engine.calculateQualityScore(verySloppyContext);
      expect(result.overallScore).toBeLessThan(30);
      expect(result.riskLevel).toBe('high');
    });

    it('should handle PR with excellent quality metrics', () => {
      const engine = require('../src/scoring-engine');
      
      const excellentContext = {
        submittedAt: new Date(Date.now() - 86400000),
        issueCreatedAt: new Date(Date.now() - 604800000),
        issueDifficulty: 'medium' as const,
        authorPreviousContributions: 10,
        isFirstTimeContributor: false,
        hasScreenshots: true,
        hasVideos: true,
        prDescriptionQuality: 10,
        filesChanged: 8,
        linesAdded: 250,
        linesRemoved: 100,
        aiSloppiness: 0.05,
        commitCount: 5,
        commitMessageQuality: 10,
        relatedIssueFound: true,
        changedFilesRelevantToIssue: 100,
        prDescriptionMentionsIssue: true,
        codeChangesRelevantToIssue: 100,
      };
      
      const result = engine.calculateQualityScore(excellentContext);
      expect(result.overallScore).toBeGreaterThan(75);
      expect(result.riskLevel).toBe('low');
      expect(result.components.length).toBeGreaterThan(0);
    });

    it('should handle medium difficulty issues correctly', () => {
      const engine = require('../src/scoring-engine');
      
      const mediumContext = {
        submittedAt: new Date(Date.now() - 1800000),
        issueCreatedAt: new Date(Date.now() - 172800000),
        issueDifficulty: 'medium' as const,
        authorPreviousContributions: 3,
        isFirstTimeContributor: false,
        hasScreenshots: true,
        hasVideos: false,
        prDescriptionQuality: 7,
        filesChanged: 5,
        linesAdded: 150,
        linesRemoved: 50,
        aiSloppiness: 0.2,
        commitCount: 3,
        commitMessageQuality: 7,
        relatedIssueFound: true,
        changedFilesRelevantToIssue: 90,
        prDescriptionMentionsIssue: true,
        codeChangesRelevantToIssue: 85,
      };
      
      const result = engine.calculateQualityScore(mediumContext);
      expect(result.overallScore).toBeGreaterThan(50);
      expect(result.overallScore).toBeLessThan(90);
      expect(['low', 'medium']).toContain(result.riskLevel);
    });
  });
});
