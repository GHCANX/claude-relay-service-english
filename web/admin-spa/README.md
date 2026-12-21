# Claude Relay Service Admin SPA

This is the Vue 3 SPA rewrite of the Claude Relay Service admin panel.

## Requirements

- Node.js >= 16
- npm >= 7

## Install and run

### 1. Install dependencies

```bash
cd web/admin-spa
npm install
```

### 2. Development mode

```bash
npm run dev
```

**Important:**
- The dev server opens in your browser automatically once it starts
- You must use the full path: http://localhost:3001/web/admin/
- Do not open http://localhost:3001/ (it shows 404)
- The first visit redirects to the login page

### 3. Production build

```bash
npm run build
```

The build output goes to the `dist` directory.

### 4. Preview the production build

```bash
npm run preview
```

## Project structure

```
web/admin-spa/
├── public/               # Static assets
├── src/
│   ├── api/             # API wrappers
│   ├── assets/          # Asset files
│   ├── components/      # Components
│   ├── composables/     # Composables
│   ├── router/          # Router configuration
│   ├── stores/          # Pinia stores
│   ├── utils/           # Utilities
│   ├── views/           # Page views
│   ├── App.vue          # Root component
│   └── main.js          # Entry point
├── package.json
└── vite.config.js
```

## Modules

- ✅ Login and authentication
- ✅ Dashboard (system stats, usage trends, model distribution)
- 🚧 API Keys management
- 🚧 Account management (Claude/Gemini)
- 🚧 Tutorial
- 🚧 System settings

## Tech stack

- Vue 3.3.4
- Vue Router 4
- Pinia (state management)
- Element Plus 2.4.4
- Tailwind CSS
- Chart.js 4.4.0
- Vite 5

## Development notes

1. All API requests are wrapped in modules under `/api`
2. State is managed with Pinia in `/stores`
3. Components are organized by feature under `/components`
4. Keep functionality and styling consistent with the original pages

## Proxy configuration

If your backend has to be reached through a proxy (for example, a server abroad), configure an HTTP proxy:

### Option 1: environment file (recommended)

Create a `.env.development.local` file:

```bash
# Backend server address
VITE_API_TARGET=http://74.48.134.98:3000

# HTTP proxy
VITE_HTTP_PROXY=http://127.0.0.1:7890
```

### Option 2: system environment variables

```bash
# Linux/Mac
export VITE_HTTP_PROXY=http://127.0.0.1:7890
npm run dev

# Windows
set VITE_HTTP_PROXY=http://127.0.0.1:7890
npm run dev
```

Note: `.env.development.local` is not committed to version control, so it is a good place for local settings.

## Deployment

Deploy the built files under the `web/admin/` path of Claude Relay Service.

## FAQ

### Q: localhost:3001 shows 404?
A: That is expected. The app is served under `/web/admin/`; you must use the full path: http://localhost:3001/web/admin/

### Q: API requests fail at login (500 error)?
A:
1. **Make sure the main service is running**: Claude Relay Service must be running at http://localhost:3000
2. **Check the proxy configuration**: Vite proxies `/admin` and `/api` requests to port 3000 automatically
3. **Restart the dev server**: restart `npm run dev` after changing the configuration
4. **Test the proxy**: run `node test-proxy.js` to check that the proxy works

### Q: How are dev and production API settings handled?
A:
- **Development**: the Vite proxy forwards requests to localhost:3000 automatically
- **Production**: relative `/admin` paths are used directly, no configuration needed
- Both environments use the same API paths and switch automatically via environment variables

### Q: How do I deploy to production?
A:
1. Run `npm run build`
2. Copy the contents of `dist` to the server's `/web/admin/` path
3. Make sure the server has an SPA fallback rule configured
