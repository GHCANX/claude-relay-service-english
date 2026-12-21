# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

Claude Relay Service — a multi-platform AI API relay that sits between clients and upstream AI APIs.
Supports Claude (official/Console), Gemini, OpenAI Responses, AWS Bedrock, Azure OpenAI, Droid, CCR and other account types.
Core capabilities: multi-account management, API Key authentication, unified scheduling, proxy configuration, rate limiting, cost tracking.

This fork is translated to English. `i18n-en/` holds the scripts and dictionary (`en-map.json`) used to translate Chinese strings when merging upstream changes: `node i18n-en/extract.mjs` → translate `todo.txt` into a TSV → `node i18n-en/merge.mjs i18n-en/todo.txt <file>.tsv` → `node i18n-en/apply.mjs`.

## Architecture principles

### Clean Architecture layer mapping

| Layer | Directories | Responsibility |
|------|------|------|
| **Framework** | `src/routes/`, `src/middleware/` | HTTP routing, request validation, response formatting |
| **Interface adapters** | `src/handlers/`, `src/services/openaiToClaude.js` | Request/response format conversion |
| **Use cases** | `src/services/*Scheduler.js`, `*RelayService.js` | Scheduling logic, relay orchestration |
| **Entities** | `src/services/*AccountService.js`, `src/models/` | Account management, data models |
| **Infrastructure** | `src/utils/`, `config/` | Logging, caching, encryption, proxies |

### Development principles

- **Dependency direction**: outer → inner; inner layers don't know outer layers exist
- **New routes**: only extract parameters and format responses; business logic goes in services
- **New services**: decide which layer they belong to first and respect that layer's boundaries
- **Format conversion**: conversions between API formats go in handlers or dedicated conversion services
- **Data access**: go through `src/models/redis.js`

### Security constraints

- Sensitive data (OAuth tokens, refreshToken, credentials) must be stored AES-encrypted (see `claudeAccountService.js`)
- API Keys are stored as SHA-256 hashes, never in plain text
- Every request must pass the full auth chain (API Key → permissions → client restrictions → model blacklist)
- When a client disconnects, clean up resources and concurrency counts via AbortController
- Never log full tokens; mask them with `tokenMask.js`

## Project structure

```
src/
├── routes/              # HTTP routes
│   ├── api.js           # Main Claude API routes
│   ├── admin/           # Admin panel routes (24 files)
│   ├── geminiRoutes.js, standardGeminiRoutes.js
│   ├── openaiRoutes.js, openaiClaudeRoutes.js, openaiGeminiRoutes.js
│   ├── azureOpenaiRoutes.js, droidRoutes.js
│   ├── userRoutes.js, webhook.js, unified.js, apiStats.js, web.js
├── middleware/           # auth.js (auth/permissions/rate limits), browserFallback.js
├── handlers/             # geminiHandlers.js
├── services/             # Business services
│   ├── relay/                 # Per-platform relay services (9)
│   ├── account/               # Per-platform account management (11)
│   ├── scheduler/             # Unified schedulers (4)
│   ├── apiKeyService.js       # API Key management
│   ├── pricingService.js      # Pricing and cost
│   └── ...                    # ~30 other business services
├── models/redis.js       # Redis data model
├── utils/                # 35+ utilities (logger, proxy, oauth, cache, stream...)
config/config.js          # Main config
scripts/                  # Ops scripts
cli/                      # CLI tool
web/admin-spa/            # Vue SPA admin UI
data/init.json            # Admin credentials
```

## Core request flow

```
Client (cr_ prefixed Key) → route → auth middleware (validation/permissions/rate limit/model blacklist)
  → unified scheduler (account selection/sticky session) → token check/refresh
  → relay service (sent via proxy) → upstream API
  → streaming/non-streaming response → usage capture → cost calculation → back to client
```

Key mechanisms:
- **Sticky sessions**: bind an account based on a hash of the request content, so one conversation uses one account
- **Concurrency control**: implemented with Redis Sorted Sets, supports queueing (instead of returning 429 immediately)
- **529 handling**: overloaded accounts are marked automatically and excluded for a configured duration
- **Encrypted storage**: sensitive data (OAuth tokens, credentials) is stored AES-encrypted in Redis
- **Streaming**: SSE transport, usage captured in real time, AbortController cleanup on client disconnect

## Development conventions

### Code style

- **No semicolons**, **single quotes**, **100-character line width**, **trailing commas: none**, **always parenthesize arrow function params**
- Enforced `const` (`no-var`, `prefer-const`), strict equality (`eqeqeq`)
- Underscore-prefixed variables `_var` are exempt from unused checks
- **Prettier is required**: `npx prettier --write <file>`
- The frontend also uses `prettier-plugin-tailwindcss`

### Workflow

1. **Understand existing code** → read related files, learn the existing patterns
2. **Write code** → reuse existing services and utilities
3. **Format** → `npx prettier --write <changed files>`
4. **Lint** → `npm run lint`
5. **Test** → `npm test`
6. **Verify** → `npm run cli status` to confirm the service is healthy

### Testing conventions

- Tests live in `tests/`, named `*.test.js` or `*.spec.js`
- Mock dependencies (logger, redis, services) with `jest.mock()`
- `jest.resetModules()` in `beforeEach`, `jest.clearAllMocks()` in `afterEach`

### Frontend requirements

- Stack: Vue 3 Composition API + Pinia + Element Plus + Tailwind CSS
- Responsive design: Tailwind responsive prefixes (sm:, md:, lg:, xl:)
- Dark mode: every component must support it, using the `dark:` prefix
- Theme switching: `useThemeStore()` in `web/admin-spa/src/stores/theme.js`
- Keep the existing glassmorphism design style

Dark mode color reference:

| Element | Light mode | Dark mode |
|------|----------|----------|
| Text | `text-gray-700` | `dark:text-gray-200` |
| Background | `bg-white` | `dark:bg-gray-800` |
| Border | `border-gray-200` | `dark:border-gray-700` |
| Status colors | `text-blue-500` / `text-green-600` / `text-red-500` | Same |

### Code change principles

- Check existing patterns and style first; reuse existing services and utilities
- Sensitive data must be stored encrypted (see claudeAccountService.js)
- Follow the existing error handling and logging patterns

## Common commands

```bash
npm install && npm run setup    # Initialize
npm run dev                     # Development mode (nodemon hot reload, auto lint)
npm start                       # Production mode (lint, then start)
npm run lint                    # ESLint check with auto-fix
npm run lint:check              # ESLint check only
npm run format                  # Prettier format all backend files
npm run format:check            # Prettier check only
npm test                        # Run all Jest tests (tests/ directory)
npm test -- <file name>         # Run one test, e.g. npm test -- pricingService
npm test -- --coverage          # Run tests with a coverage report
npm run cli status              # System status
npm run data:export             # Export Redis data
npm run data:debug              # Debug Redis keys
```

### Frontend commands

```bash
npm run install:web             # Install frontend dependencies
npm run build:web               # Build frontend (creates dist)
cd web/admin-spa && npm run dev # Frontend dev mode (Vite HMR)
```

## Environment variables (required)

- `JWT_SECRET` — JWT secret (32+ characters)
- `ENCRYPTION_KEY` — AES encryption key (exactly 32 characters)
- `REDIS_HOST` / `REDIS_PORT` / `REDIS_PASSWORD` — Redis connection

See `.env.example` for other optional variables.

## Troubleshooting

| Problem | Where to look |
|------|----------|
| Redis connection fails | Check REDIS_HOST/PORT/PASSWORD |
| Admin login fails | Check data/init.json, run `npm run setup` |
| Invalid API Key format | Make sure the `cr_` prefix is used (configurable via API_KEY_PREFIX) |
| Token refresh fails | Check refreshToken validity and proxy config, see `logs/token-refresh-error.log` |
| Scheduler can't select an account | Check account status:'active', that the type matches the route, and sticky session bindings |
| Concurrency count leak | Cleaned up automatically every minute, and on restart |
| Sticky sessions not working | Check session data in Redis; Nginx proxies need `underscores_in_headers on` |
| LDAP auth fails | Check LDAP_URL/BIND_DN/BIND_PASSWORD; for self-signed certs set `LDAP_TLS_REJECT_UNAUTHORIZED=false` |
| Webhook notifications fail | Confirm WEBHOOK_ENABLED=true, check the WEBHOOK_URLS format, see `logs/webhook-*.log` |
| Inaccurate cost statistics | Run `npm run init:costs`, check model prices in pricingService |

Logs: the `logs/` directory. They can also be viewed live in the web UI at `/admin-next/`.

# important-instruction-reminders

Do what has been asked; nothing more, nothing less.
NEVER create files unless they're absolutely necessary for achieving your goal.
ALWAYS prefer editing an existing file to creating a new one.
NEVER proactively create documentation files (\*.md) or README files. Only create documentation files if explicitly requested by the User.
