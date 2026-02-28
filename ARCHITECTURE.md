# MCP PR Analysis Server - Architecture Guide

## System Design

### Overview

The PR Analysis MCP server is built on a clean, modular architecture that separates concerns across distinct layers:

```
┌─────────────────────────────────────────────────┐
│  MCP Transport Layer                            │
│  (StdioServerTransport)                         │
└──────────────┬──────────────────────────────────┘
               │
┌──────────────▼──────────────────────────────────┐
│  MCP Server (McpServer)                         │
│  - Tool registration                            │
│  - Request handling                             │
│  - Error management                             │
└──────────────┬──────────────────────────────────┘
               │
┌──────────────▼──────────────────────────────────┐
│  Validation Layer (Zod Schemas)                 │
│  - Input sanitization                           │
│  - Type coercion                                │
│  - Error reporting                              │
└──────────────┬──────────────────────────────────┘
               │
┌──────────────▼──────────────────────────────────┐
│  Handler Layer (Business Logic)                 │
│  - PR analysis                                  │
│  - Metrics calculation                          │
│  - Risk assessment                              │
└──────────────┬──────────────────────────────────┘
               │
┌──────────────▼──────────────────────────────────┐
│  External Services (Future)                     │
│  - GitHub API                                   │
│  - ML Model                                     │
│  - Database                                     │
└─────────────────────────────────────────────────┘
```

## File Responsibilities

### types.ts - Type System
**Purpose**: Single source of truth for all TypeScript types

**Exports**:
- `AnalyzePrInput` - Tool input parameters
- `PRAnalysisResult` - Tool output structure
- `RiskLevel` - Union type for risk classification

**Characteristics**:
- No runtime code, only type definitions
- Used for type checking during development
- Exported for client code that consumes results

### schemas.ts - Input Validation
**Purpose**: Runtime input validation and type safety

**Key Features**:
- Zod schema for `analyze_pr` parameters
- Automatic TypeScript type inference from schema
- Comprehensive validation messages
- Min/max length validation
- Numeric range validation

**Why Zod?**:
- Runtime type checking (TypeScript alone can't validate at runtime)
- Clear error messages for API consumers
- Schema-driven documentation
- Built for safety and explicitness

### handlers.ts - Business Logic
**Purpose**: Pure, stateless handler functions

**Key Function**:
- `analyzePr(input)` - Main analysis function
  - Currently uses deterministic mock logic
  - Async-ready for future API calls
  - Separates business logic from HTTP/MCP concerns
  - Clear input/output contracts

**Design Benefits**:
- **Testability**: Easy to unit test without MCP infrastructure
- **Reusability**: Can be called directly in other contexts
- **Clarity**: Business logic not mixed with protocol details
- **Extensibility**: Add sub-functions for specific analyses

### index.ts - MCP Server
**Purpose**: Protocol implementation and orchestration

**Responsibilities**:
- MCP server initialization
- Tool registration
- Request routing
- Error handling
- Transport management (stdio)

**Request Flow**:
1. Client sends tool call request
2. MCP server receives via transport
3. Schema validates input
4. Handler processes content
5. Result serialized and returned
6. Client consumes response

## Design Patterns

### 1. Separation of Concerns
Each file has a single, clear responsibility:
```
types.ts    → What (data structures)
schemas.ts  → Validation (constraints)
handlers.ts → How (logic)
index.ts    → Where (orchestration)
```

### 2. Dependency Direction
```
index.ts
  ↓
handlers.ts ← schemas.ts ← types.ts
```

Dependencies flow inward. `index.ts` depends on everything (controls flow), but `types.ts` depends on nothing.

### 3. Error Handling Strategy

**Validation Layer** (schemas.ts):
- Catches structural errors
- Provides specific validation messages
- Client gets clear feedback

**Handler Layer** (handlers.ts):
- Catches business logic errors
- Safe defaults or throws with context
- Good for logging/monitoring

**Server Layer** (index.ts):
- Catches everything as fallback
- Wraps errors with context
- Returns MCP-compliant errors

## Extension Points

### Adding a New Tool

1. **Define Types** (`types.ts`):
```typescript
export interface NewToolInput { /* ... */ }
export interface NewToolOutput { /* ... */ }
```

2. **Create Schema** (`schemas.ts`):
```typescript
export const newToolInputSchema = z.object({ /* ... */ });
export type NewToolInput = z.infer<typeof newToolInputSchema>;
```

3. **Implement Handler** (`handlers.ts`):
```typescript
export async function newTool(input: NewToolInput): Promise<NewToolOutput> {
  // Logic here
}
```

4. **Register Tool** (`index.ts`):
```typescript
server.registerTool(
  "new_tool",
  {
    description: "...",
    inputSchema: { /* Define properties from schema */ }
  },
  async (input) => {
    const validated = newToolInputSchema.parse(input);
    const result = await newTool(validated);
    return { content: [{ type: "text", text: JSON.stringify(result) }] };
  }
);
```

### Integrating GitHub API

In `handlers.ts`:

```typescript
import { Octokit } from "@octokit/rest";

const octokit = new Octokit({
  auth: process.env.GITHUB_TOKEN,
});

export async function analyzePr(input: AnalyzePrInput): Promise<PRAnalysisResult> {
  const { owner, repo, pr_number } = input;
  
  // Real PR data
  const pr = await octokit.rest.pulls.get({
    owner,
    repo,
    pull_number: pr_number,
  });
  
  // Parse diff
  const files = await octokit.rest.pulls.listFiles({
    owner,
    repo,
    pull_number: pr_number,
  });
  
  // Analyze...
}
```

### Integrating ML Model

In `handlers.ts`:

```typescript
import { ModelClient } from "./ml-client.js";

const model = new ModelClient(process.env.MODEL_ENDPOINT);

export async function analyzePr(input: AnalyzePrInput): Promise<PRAnalysisResult> {
  const codeSnippets = extractCodeSnippets(diff);
  
  const aiProbability = await model.predictAIGenerated(codeSnippets);
  
  // Use result...
}
```

## Error Handling Philosophy

**Three-Level Approach**:

1. **Prevention** (Validation):
   - Catch errors early with schemas
   - Fail-fast on bad input

2. **Recovery** (Handler):
   - Graceful degradation
   - Meaningful error messages
   - Logging/monitoring hooks

3. **Reporting** (Server):
   - MCP-compliant error format
   - Context for debugging
   - No information leakage

## Performance Considerations

### Current (Mock Implementation)
- **Latency**: < 1ms (deterministic calculation)
- **Memory**: Negligible (simple math)
- **Scaling**: Unlimited concurrent requests

### With GitHub API (Future)
- **Latency**: 500ms - 2s (network + API rate limits)
- **Memory**: Scales with PR size (could be 50+ MB for large diffs)
- **Scaling**: Limited by rate limits (60 req/min unauthenticated, 5000/hour authenticated)

### With ML Model (Future)
- **Latency**: 1-5s (inference time)
- **Memory**: Model size in VRAM
- **Scaling**: Rate limited by GPU availability

**Optimization Strategy**:
- Cache GitHub API responses
- Batch ML predictions
- Async processing for slow operations
- Circuit breaker for external APIs

## Testing Strategy

### Unit Tests (Handler Functions)
```typescript
describe("analyzePr", () => {
  it("should analyze valid input", async () => {
    const result = await analyzePr({
      owner: "test",
      repo: "test",
      pr_number: 1,
    });
    expect(result.quality_score).toBeGreaterThan(0);
  });
});
```

### Integration Tests (MCP Server)
- Test tool registration
- Test schema validation
- Test error handling

### Example-Based Testing
Use EXAMPLES.md for manual testing

## Security Considerations

1. **Input Validation**: Zod catches injection attempts
2. **Environment Variables**: API keys as env vars, never in code
3. **Rate Limiting**: Cache to reduce external API calls
4. **Error Messages**: Don't leak system details
5. **Logging**: Log structured data, not secrets

## Deployment

### Development
```bash
npm install
npm run dev
```

### Production Build
```bash
npm run build
chmod 755 build/index.js  # On Unix/Linux
./build/index.js          # Run
```

### Docker
Future: Add Dockerfile for containerized deployment
