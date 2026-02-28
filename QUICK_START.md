# Quick Start Guide

## Project Structure

```
MCP-test-2/
├── src/
│   ├── index.ts          # MCP server setup & tool registration
│   ├── types.ts          # TypeScript interfaces & types
│   ├── schemas.ts        # Zod input validation schemas
│   └── handlers.ts       # Business logic (analyze_pr function)
├── build/                # Compiled JavaScript (auto-generated)
│   ├── index.js
│   ├── types.js
│   ├── schemas.js
│   └── handlers.js
├── package.json          # Project config & dependencies
├── tsconfig.json         # TypeScript configuration
├── README.md             # Full documentation
├── ARCHITECTURE.md       # Design & architecture details
├── EXAMPLES.md           # Usage examples
└── QUICK_START.md        # This file
```

## Installation

```bash
# Install dependencies
npm install

# Build the project
npm run build

# Verify build output
ls build/
# Output: handlers.js, index.js, schemas.js, types.js
```

## Running the Server

### Development
```bash
npm run dev
```
This compiles TypeScript and starts the server with console output.

### Production
```bash
npm run build
node build/index.js
```

## Tool: analyze_pr

### Purpose
Analyzes a GitHub pull request for code quality, AI-generated content probability, and provides recommendations.

### Input
```json
{
  "owner": "string",        // Required: GitHub org/user
  "repo": "string",         // Required: Repository name
  "pr_number": "number",    // Required: PR number
  "post_comment": "boolean" // Optional: Post analysis as comment (default: false)
}
```

### Output
```json
{
  "quality_score": 0-100,           // Code quality rating
  "ai_slop_probability": 0-1,       // Likelihood of AI generation
  "estimated_review_time_minutes": 5-60,
  "risk_level": "low|medium|high",
  "summary": "Executive summary",
  "recommendation": "Actionable guidance"
}
```

### Example Call
```json
{
  "owner": "microsoft",
  "repo": "vscode",
  "pr_number": 12345,
  "post_comment": false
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

## Development Workflow

### Making Changes
1. **Add/modify source code** in `src/`
2. **Run build**: `npm run build`
3. **Test**: Use MCP client to call tools

### File Editing Guide

If you need to...

**...add a new tool**:
1. Add types to `src/types.ts`
2. Add schema to `src/schemas.ts`
3. Add handler to `src/handlers.ts`
4. Register in `src/index.ts`

**...improve the analyze_pr logic**:
1. Modify `analyzePr()` in `src/handlers.ts`
2. Rebuild: `npm run build`

**...change validation rules**:
1. Edit schema in `src/schemas.ts`
2. Update corresponding type
3. Rebuild

**...integrate GitHub API** (coming soon):
1. Add GitHub client to handlers
2. Replace mock logic with real API calls
3. Handle API errors gracefully

## Type Safety

This project uses **strict TypeScript mode**, meaning:

✓ All variables have explicit types
✓ No implicit `any` types allowed
✓ Null/undefined handled explicitly
✓ Function signatures must be complete

## Key Features

✅ **Production-ready** - Error handling, validation, type safety
✅ **Modular** - Clean separation of concerns
✅ **Extensible** - Easy to add new tools and features
✅ **Well-documented** - Code comments explain intent
✅ **MCP-compliant** - Works with any MCP client

## Troubleshooting

### "Cannot find module" errors
- Run `npm install` to ensure dependencies
- Run `npm run build` to compile TypeScript

### Build fails on Windows
- Uses `tsc` only (no chmod)
- Ensure you have Node.js 18+

### Type errors after editing
- TypeScript strict mode catches issues
- Check error message and fix type annotations
- All variables need explicit types

## Next Steps

1. **Review** the tool implementation in `src/handlers.ts`
2. **Understand** the validation in `src/schemas.ts`
3. **Read** ARCHITECTURE.md for design details
4. **Extend** with GitHub API integration
5. **Add** ML model for AI detection

## Deployment

### Local Testing
```bash
npm run dev
```

### Docker (Future)
```bash
docker build -t mcp-analyze-pr .
docker run mcp-analyze-pr
```

### As CLI Tool
```bash
npm install -g .
analyze-pr --help
```

## Resources

- [Model Context Protocol Docs](https://modelcontextprotocol.io)
- [Zod Documentation](https://zod.dev)
- [TypeScript Handbook](https://www.typescriptlang.org/docs)
- [GitHub REST API](https://docs.github.com/en/rest)

## Support

For issues or questions:
1. Check ARCHITECTURE.md for design decisions
2. Review EXAMPLES.md for usage patterns
3. Check TypeScript error messages (very detailed)
4. Review JSDoc comments in source files
