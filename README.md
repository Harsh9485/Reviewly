# PR Analysis MCP Server

A Model Context Protocol (MCP) server for analyzing GitHub pull requests, detecting AI-generated code, and providing code quality metrics.

## Project Structure

```
src/
├── index.ts       # Main MCP server setup, tool registration, and request handlers
├── types.ts       # TypeScript type definitions for PR analysis
├── schemas.ts     # Zod input validation schemas
├── handlers.ts    # Business logic for PR analysis (async handler functions)
build/
└── index.js       # Compiled JavaScript output
```

## Architecture Overview

### Modular Design Pattern

This project follows a clean, production-ready modular structure:

1. **types.ts** - Define all TypeScript interfaces and types
   - `AnalyzePrInput` - Input parameters
   - `PRAnalysisResult` - Output structure
   - `RiskLevel` - Union type for risk classification

2. **schemas.ts** - Zod validation schemas
   - `analyzePrInputSchema` - Runtime validation for tool inputs
   - Ensures type safety at runtime before handler execution

3. **handlers.ts** - Pure business logic
   - `analyzePr()` - Async handler function with clear separation of concerns
   - Currently uses deterministic placeholder logic (seeded by PR number)
   - Ready for GitHub API integration and ML model integration

4. **index.ts** - MCP server orchestration
   - Server initialization
   - Tool definition and registration
   - Request handlers
   - Error handling

## Tool Specification

### analyze_pr

Analyzes a GitHub pull request for code quality, AI-generated content probability, and provides recommendations.

**Input Parameters:**
```typescript
{
  owner: string,        // GitHub repository owner (required)
  repo: string,         // Repository name (required)
  pr_number: number,    // Pull request number (required)
  post_comment?: boolean // Post analysis as PR comment (optional, default: false)
}
```

**Output:**
```typescript
{
  quality_score: number,              // 0-100 code quality score
  ai_slop_probability: number,        // 0-1 likelihood of AI generation
  estimated_review_time_minutes: number,
  risk_level: "low" | "medium" | "high",
  summary: string,                    // Executive summary
  recommendation: string              // Actionable recommendation
}
```

## Setup & Build

### Prerequisites
- Node.js 18+
- npm or yarn

### Installation
```bash
npm install
```

### Build
```bash
npm run build
```

Outputs compiled JavaScript to `build/index.js`

### Development
```bash
npm run dev
```

Builds and runs the server locally for testing.

## Code Quality & Type Safety

✅ **Strict TypeScript** - Full strict mode enabled in `tsconfig.json`
✅ **Input Validation** - Zod schemas catch errors at runtime
✅ **ESM Modules** - Using modern ES modules with proper imports
✅ **Error Handling** - Try-catch blocks with meaningful error messages
✅ **Comments** - Comprehensive JSDoc comments throughout

## Future Integration Points

### 1. GitHub API Integration (handlers.ts)
Replace placeholder logic with real GitHub API calls:
```typescript
// TODO: Replace with actual GitHub API calls
const prData = await octokit.rest.pulls.get({
  owner,
  repo,
  pull_number: pr_number,
});
```

### 2. Code Analysis Module
Integrate code analysis for quality metrics:
- Line count and complexity analysis
- Test coverage detection
- Documentation coverage
- Code style violations

### 3. AI Detection Model
Implement machine learning-based detection:
- Code pattern analysis
- Variable naming patterns
- Function structure analysis
- Generic/repetitive code detection

### 4. Comment Posting
When `post_comment=true`:
```typescript
// Post formatted analysis as PR comment
if (post_comment) {
  await octokit.rest.issues.createComment({
    owner,
    repo,
    issue_number: pr_number,
    body: formatAnalysisAsMarkdown(result),
  });
}
```

## Example Usage

### Via MCP Client
```json
{
  "method": "call_tool",
  "params": {
    "name": "analyze_pr",
    "arguments": {
      "owner": "microsoft",
      "repo": "vscode",
      "pr_number": 12345,
      "post_comment": false
    }
  }
}
```

### Example Response
```json
{
  "quality_score": 78,
  "ai_slop_probability": 0.2,
  "estimated_review_time_minutes": 12,
  "risk_level": "medium",
  "summary": "PR #12345 shows standard complexity with good code structure. Found minimal patterns suggesting potential AI generation.",
  "recommendation": "Recommend detailed review. Focus on algorithm logic and edge cases."
}
```

## Development Notes

### Adding New Tools
1. Define input/output types in `types.ts`
2. Create Zod schema in `schemas.ts`
3. Implement handler function in `handlers.ts`
4. Register tool in `index.ts` in the `CallToolRequest` handler

### Error Handling
- Input validation errors from Zod are caught and wrapped with context
- Handler errors are caught and returned with descriptive messages
- All errors flow through the MCP error protocol

### Async/Await Pattern
All handlers are async-ready for:
- GitHub API calls (planned)
- ML model inference (planned)
- Database operations (if needed)

## Testing

Comprehensive test suites are included for all features. Tests are written using Jest and test the complete PR analysis workflow.

### Running Tests

#### Run All Tests
```bash
npm test
```

#### Run Tests in Watch Mode
```bash
npm test -- --watch
```

#### Run Tests with Coverage Report
```bash
npm test -- --coverage
```

#### Run Specific Test File
```bash
npm test -- test/smoke.test.ts
npm test -- test/integration.test.ts
```

### Test Coverage

The project includes comprehensive test suites:

#### Test Structure
```
test/
├── smoke.test.ts          # Basic functionality verification (14 test cases)
├── integration.test.ts    # Real scenario integration tests (23 test cases)
└── .env.example           # Environment variables template
```

**Total: 37 passing tests with 37.41% statement coverage**

#### smoke.test.ts (Basic Functionality - 14 tests)

Tests core module functionality:

**Module Imports (4 tests)**
- Import schemas module successfully
- Import scoring-engine module successfully
- Import ai-detection module successfully
- Import pr-analyzer module successfully

**Module Exports (3 tests)**
- Export ScoringResult type from scoring-engine
- Export AI detection functions
- Export schemas validation module

**Basic Functionality (7 tests)**
- Validate correct PR analysis input
- Reject invalid PR input (missing fields)
- Calculate quality score for context
- Generate star ratings from scores
- Detect suspicious line counts (small/large)
- Detect AI generation patterns
- Analyze code consistency from diffs

#### integration.test.ts (Real Scenario Integration Tests - 23 tests)

Tests real GitHub PR analysis scenarios using actual data:
- **owner**: Harsh9485
- **repo**: test-run-project
- **pr_number**: 1

**Input Validation (5 tests)**
- Validate correct PR analysis input
- Reject input with missing fields (owner, repo, pr_number)
- Accept optional post_comment parameter
- Reject overly long owner names
- Reject zero/negative PR numbers

**Scoring Engine Tests (4 tests)**
- Calculate score for good PRs (quality_score > 60, risk_level: 'low')
- Calculate score for suspicious PRs (quality_score < 40, risk_level: 'high')
- Generate star ratings for different score ranges
- Estimate review time based on PR complexity

**AI Detection Tests (4 tests)**
- Detect suspicious patterns in code diffs
- Detect low AI probability in clean code
- Identify code quality issues
- Analyze code consistency metrics

**Comprehensive Analysis Flow (5 tests)**
- Handle PR input with all parameters
- Handle PR input without optional parameters
- Reject overly long parameters
- Process valid PR numbers
- Validate scoring edge cases

**Edge Cases & Error Handling (5 tests)**
- Handle extremely high AI sloppiness (score < 30)
- Handle PR with excellent metrics (score > 75)
- Handle medium difficulty issues correctly
- Process timing-based scoring penalties
- Assess contributor history impact

### Test Configuration

Jest is configured in `jest.config.cjs` with:
- **Preset**: `ts-jest` (TypeScript support)
- **Environment**: `node` (Node.js runtime)
- **ESM Support**: `extensionsToTreatAsEsm: ['.ts']`
- **Coverage**: Automatic coverage collection

### Test Execution Results

```
Test Suites: 2 passed, 2 total
Tests:       37 passed, 37 total
Snapshots:   0 total
Time:        ~7s
Coverage:    37.41% statements, 30.86% branches
```

### Running Tests with Verbose Output

```bash
npm test -- --verbose
```

### Debugging Tests

To debug a specific test file:

```bash
node --inspect-brk node_modules/.bin/jest --runInBand test/integration.test.ts
```

Then open `chrome://inspect` in Chrome to attach the debugger.

### CI/CD Integration

For continuous integration pipelines:

```bash
# Run tests without coverage
npm test -- --no-coverage

# Run with coverage and generate reports
npm test -- --coverage --coverageReporters=lcov
```

## Dependencies

- `@modelcontextprotocol/sdk` - MCP protocol implementation
- `zod` - Runtime schema validation
- `@types/node` - Node.js type definitions
- `typescript` - TypeScript compiler
- `jest` - Testing framework (dev dependency)
- `@types/jest` - Jest type definitions (dev dependency)
- `ts-jest` - TypeScript Jest preset (dev dependency)

## License

ISC
