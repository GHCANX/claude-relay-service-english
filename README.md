# Claude Relay Service (English)

> [!NOTE]
> **This is an English fork** of [Wei-Shaw/claude-relay-service](https://github.com/Wei-Shaw/claude-relay-service).
> The admin panel, API/error messages, logs, CLI, scripts and documentation are translated to English.
> Prebuilt image: `ghcr.io/ghcanx/claude-relay-service-english:latest` (see [Docker deployment](#-docker-deployment)).
> Translation tooling for keeping up with upstream lives in [`i18n-en/`](i18n-en/).

> [!CAUTION]
> **Security update notice**: v1.1.248 and earlier contain a critical admin authentication bypass that lets attackers access the admin panel without authorization.
>
> **Update to v1.1.249+ immediately**, or migrate to the next-generation project **[CRS 2.0 (sub2api)](https://github.com/Wei-Shaw/sub2api)**

<div align="center">

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![Redis](https://img.shields.io/badge/Redis-6+-red.svg)](https://redis.io/)
[![Docker](https://img.shields.io/badge/Docker-Ready-blue.svg)](https://www.docker.com/)

**🔐 Self-hosted Claude API relay service with multi-account management**

[Upstream project](https://github.com/Wei-Shaw/claude-relay-service) • [Quick start](https://pincc.ai/) • [Demo site](https://demo.pincc.ai/admin-next/login) • [Announcement channel](https://t.me/claude_relay_service)

</div>

---

## ⚠️ Important

**Please read before using this project:**

🚨 **Terms of service risk**: Using this project may violate Anthropic's terms of service. Read Anthropic's user agreement carefully before use; you bear all risk of using this project.

📖 **Disclaimer**: This project is for technical learning and research only. The authors are not responsible for account bans, service interruptions or any other losses caused by using it.

## 🤔 Is this project right for you?

- 🌍 **Regional restrictions**: Can't access Claude Code directly from your region?
- 🔒 **Privacy concerns**: Worried that third-party mirror services log or leak your conversations?
- 👥 **Cost sharing**: Want to split a Claude Code Max subscription with friends?
- ⚡ **Stability**: Third-party mirrors often go down and hurt your productivity?

If any of these apply, this project may be for you.

### Good fits

✅ **Sharing with friends**: a few friends splitting a Claude Code Max subscription  
✅ **Privacy-sensitive**: you don't want a third-party mirror to see your conversations  
✅ **Tinkerers**: you have basic technical skills and are willing to host and maintain it yourself  
✅ **Stability needs**: you need long-term, stable Claude access without depending on mirrors  
✅ **Region-restricted**: you can't access the official Claude service directly

---

## 💭 Why self-host?

### Possible problems with existing mirrors

- 🕵️ **Privacy risk**: your conversations are fully visible to the operator; forget about trade secrets
- 🐌 **Unstable performance**: slow when many people use it, often stalls at peak times
- 💰 **Opaque pricing**: you don't know the actual cost

### Benefits of self-hosting

- 🔐 **Data security**: all API requests go only through your own server, straight to the Anthropic API
- ⚡ **Controlled performance**: only your group uses it; the $200 Max plan basically lets you use Opus freely
- 💰 **Transparent cost**: see exactly how many tokens were used, converted to cost at official prices
- 📊 **Full monitoring**: usage, cost analysis and performance monitoring all included

---

## 🚀 Core features

### Basics

- ✅ **Multi-account management**: add multiple Claude accounts that rotate automatically
- ✅ **Custom API Keys**: give each person their own Key
- ✅ **Usage statistics**: detailed records of how many tokens each person used

### Advanced

- 🔄 **Smart failover**: automatically switches to the next account when one has problems
- 🚀 **Performance**: connection pooling and caching to reduce latency
- 📊 **Dashboard**: view all data in the web UI
- 🛡️ **Security controls**: access restrictions, rate limiting, client restrictions
- 🌐 **Proxy support**: HTTP/SOCKS5 proxies

---

## 📋 Requirements

### Hardware (minimum)

- **CPU**: 1 core is enough
- **Memory**: 512MB (1GB recommended)
- **Disk**: 30GB free
- **Network**: must reach the Anthropic API (a US-region machine is recommended)
- **Recommendation**: 2 cores / 4GB is plenty; for speed, avoid running through an extra proxy and let the server connect directly
- **Experience**: overseas hosts from Alibaba Cloud and Tencent Cloud have been found to be blocked by Cloudflare and cannot reach the Claude API directly

### Software

- **Node.js** 18 or later
- **Redis** 6 or later
- **OS**: Linux recommended

### Cost estimate

- **Server**: a small cloud VPS, roughly $5-10 per month
- **Claude subscription**: depends on how you split it
- **Other**: a domain (optional)

---

## 🚀 Script deployment (recommended)

The management script gives you a one-command deployment that handles all dependencies and configuration.

### Quick install

```bash
curl -fsSL https://pincc.ai/manage.sh -o manage.sh && chmod +x manage.sh && ./manage.sh install
```

> The hosted script installs the upstream (Chinese) release. To install this English fork, use [manual deployment](#-manual-deployment) or [Docker](#-docker-deployment), or run `scripts/manage.sh` from this repository.

### What the script does

- ✅ **One-command install**: detects your system and installs Node.js 18+, Redis and other dependencies
- ✅ **Interactive setup**: a friendly wizard for port, Redis connection, etc.
- ✅ **Auto start**: starts the service after installation and shows the access addresses
- ✅ **Easy management**: manage the service at any time with the `crs` command

### Management commands

```bash
crs install   # Install service
crs start     # Start service
crs stop      # Stop service
crs restart   # Restart service
crs status    # View status
crs update    # Update service
crs uninstall # Uninstall service
```

### Install example

```bash
$ crs install

# You will be asked, in order:
Install directory (default: ~/claude-relay-service):
Service port (default: 3000): 8080
Redis host (default: localhost):
Redis port (default: 6379):
Redis password (default: none):

# After installation it starts automatically and shows:
Service installed and started successfully!

Address:
  Local Web: http://localhost:8080/web
  Public Web: http://YOUR_IP:8080/web

Admin account info saved to: data/init.json
```

### Supported systems

- Ubuntu/Debian, CentOS/RedHat, Arch Linux, macOS
- Installs Node.js 18+ and Redis automatically
- Redis uses the system default location; data is independent of the app

---

## 📦 Manual deployment

### Step 1: Prepare the environment

**Ubuntu/Debian:**

```bash
# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install Redis
sudo apt update
sudo apt install redis-server
sudo systemctl start redis-server
```

**CentOS/RHEL:**

```bash
# Install Node.js
curl -fsSL https://rpm.nodesource.com/setup_18.x | sudo bash -
sudo yum install -y nodejs

# Install Redis
sudo yum install redis
sudo systemctl start redis
```

### Step 2: Download and configure

```bash
# Download the project
git clone https://github.com/GHCANX/claude-relay-service-english.git
cd claude-relay-service-english

# Install dependencies
npm install

# Copy config files (important!)
cp config/config.example.js config/config.js
cp .env.example .env
```

### Step 3: Edit the config files

**Edit `.env`:**

```bash
# Generate these two secrets however you like, but keep them safe
JWT_SECRET=your-super-secret-key
ENCRYPTION_KEY=any-32-character-encryption-key

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

```

**Edit `config/config.js`:**

```javascript
module.exports = {
  server: {
    port: 3000, // Service port, can be changed
    host: '0.0.0.0' // No need to change
  },
  redis: {
    host: '127.0.0.1', // Redis host
    port: 6379 // Redis port
  }
  // Leave everything else at the defaults
}
```

### Step 4: Install and build the frontend

```bash
# Install frontend dependencies
npm run install:web

# Build the frontend (creates the dist directory)
npm run build:web
```

### Step 5: Start the service

```bash
# Initialize
npm run setup # Generates a random admin username/password, stored in data/init.json
# Or preset admin credentials via environment variables:
# export ADMIN_USERNAME=cr_admin_custom
# export ADMIN_PASSWORD=your-secure-password

# Start the service
npm run service:start:daemon   # Run in background

# Check status
npm run service:status
```

---

## 🐳 Docker deployment

### Prebuilt English image

This fork publishes an image to the GitHub Container Registry on every push to `main`:

```bash
docker pull ghcr.io/ghcanx/claude-relay-service-english:latest
```

In your `docker-compose.yml`, set the app service's image to it:

```yaml
services:
  claude-relay:
    image: ghcr.io/ghcanx/claude-relay-service-english:latest
```

Switching an existing upstream deployment to this image keeps all accounts and keys, as long as you keep the same Redis data, `data/` directory, `JWT_SECRET` and `ENCRYPTION_KEY`:

```bash
docker compose pull claude-relay && docker compose up -d claude-relay
```

### Docker Compose

#### Step 1: Download and run the script that generates docker-compose.yml

```bash
curl -fsSL https://pincc.ai/crs-compose.sh -o crs-compose.sh && chmod +x crs-compose.sh && ./crs-compose.sh
```

The generated file uses the upstream image; change `image:` as shown above to run the English version.

#### Step 2: Start

```bash
docker-compose up -d
```

### What docker-compose.yml includes

- ✅ Automatic admin account initialization
- ✅ Data persistence (logs and data directories mounted automatically)
- ✅ Redis database
- ✅ Health checks
- ✅ Automatic restart

### Environment variables

#### Required

- `JWT_SECRET`: JWT secret, at least 32 characters
- `ENCRYPTION_KEY`: encryption key, must be exactly 32 characters

#### Optional

- `ADMIN_USERNAME`: admin username (generated automatically if not set)
- `ADMIN_PASSWORD`: admin password (generated automatically if not set)
- `LOG_LEVEL`: log level (default: info)
- See `.env.example` for more options

### Getting the admin credentials

1. **Check the container logs**

   ```bash
   docker logs claude-relay-service
   ```

2. **Check the mounted file**

   ```bash
   cat ./data/init.json
   ```

3. **Preset them with environment variables**
   ```bash
   # In the .env file
   ADMIN_USERNAME=cr_admin_custom
   ADMIN_PASSWORD=your-secure-password
   ```

---

## 🎮 Getting started

### 1. Open the admin panel

In your browser: `http://your-server-ip:3000/web`

Admin account:

- Auto-generated: see data/init.json
- Preset via environment variables: ADMIN_USERNAME and ADMIN_PASSWORD
- Docker deployment: see the container logs `docker logs claude-relay-service`

### 2. Add a Claude account

This step is the important one and requires OAuth authorization:

1. Open the Accounts tab
2. If you worry about several accounts sharing one IP and getting banned, you can set a static proxy IP (optional)
3. Click "Add account"
4. Click "Generate authorization link"; a new page opens
5. Sign in to Claude and authorize on the new page
6. Copy the returned Authorization Code
7. Paste it back into the form to finish

**Note**: if you are in a region where Claude is blocked, this step may require a VPN.

### 2.1 Temporary pause (503/5xx) and per-account TTL overrides

When upstream errors occur, the system temporarily stops routing to the account. The defaults come from global settings (see `.env.example`):

- `UPSTREAM_ERROR_503_TTL_SECONDS`
- `UPSTREAM_ERROR_5XX_TTL_SECONDS`
- `UPSTREAM_ERROR_OVERLOAD_TTL_SECONDS`
- `UPSTREAM_ERROR_AUTH_TTL_SECONDS`
- `UPSTREAM_ERROR_TIMEOUT_TTL_SECONDS`

When editing an **official Claude OAuth account** in the admin panel you can override these per account:

- `Disable temporary cooldown for this account`: the account no longer pauses on 503/5xx
- `503 cooldown seconds`: blank = follow global, `0` = disable 503 cooldown for this account
- `5xx cooldown seconds`: blank = follow global, `0` = disable 5xx cooldown for this account

Priority, highest first:

1. Per-account "disable temporary cooldown"
2. Per-account 503/5xx cooldown seconds
3. A custom TTL passed in by the calling code (if any)
4. Global environment variable defaults

The account list shows an "Unroutable reason" with the error type, HTTP status code, total internal cooldown, remaining time and expected recovery time; click `Reset status` to clear the error state and put the account back into routing.

### 3. Create an API Key

Give each user their own Key:

1. Open the API Keys tab
2. Click "Create new Key"
3. Give the Key a name, e.g. "Alice's Key"
4. Set usage limits (optional):
   - **Rate limit**: limit requests and tokens per time window
   - **Concurrency limit**: limit how many requests run at the same time
   - **Model restriction**: limit which models can be used
   - **Client restriction**: only allow specific clients (e.g. ClaudeCode, Gemini-CLI)
5. Save and note down the generated Key

### 4. Use Claude Code and Gemini CLI

You can now replace the official API with your own service:

**Claude Code environment variables:**

**Using the standard Claude account pool**

The standard Claude account pool is used by default:

```bash
export ANTHROPIC_BASE_URL="http://127.0.0.1:3000/api/" # Use your server IP or domain
export ANTHROPIC_AUTH_TOKEN="API key created in the admin panel"
```

**Using the Antigravity account pool**

For using Claude models (e.g. `claude-opus-4-5`) through the Antigravity channel.

```bash
# 1. Set the Base URL to the Antigravity path
export ANTHROPIC_BASE_URL="http://127.0.0.1:3000/antigravity/api/"

# 2. Set the API Key (created in the admin panel; permissions must include 'all' or 'gemini')
export ANTHROPIC_AUTH_TOKEN="API key created in the admin panel"

# 3. Specify the model name (use the short name directly, no prefix!)
export ANTHROPIC_MODEL="claude-opus-4-5"

# 4. Start
claude
```

**VSCode Claude extension:**

If you use the Claude extension for VSCode, configure `~/.claude/config.json`:

```json
{
    "primaryApiKey": "crs"
}
```

Create the file manually if it doesn't exist. On Windows the path is `C:\Users\your-username\.claude\config.json`.

> 💡 **For IntelliJ IDEA users**: [Claude Code Plus](https://github.com/touwaeriol/claude-code-plus) integrates Claude Code directly into the IDE with code understanding, file reading/writing and command execution. Search for `Claude Code Plus` in the plugin marketplace.

**Gemini CLI environment variables:**

**Option 1 (recommended): via the Gemini Code Assist API**

```bash
CODE_ASSIST_ENDPOINT="http://127.0.0.1:3000/gemini"  # Use your server IP or domain
GOOGLE_CLOUD_ACCESS_TOKEN="API key created in the admin panel"
GOOGLE_GENAI_USE_GCA="true"
GEMINI_MODEL="gemini-2.5-pro" # If you have Gemini 3 access: gemini-3-pro-preview
```

> **Authentication**: you must choose ```Login with Google```. If it redirects to Google, delete ```~/.gemini/settings.json``` and start ```gemini``` again.  
> **Note**: the gemini-cli console shows `Failed to fetch user info: 401 Unauthorized`, but this does not affect usage.  

**Option 2: via the Gemini API**

```bash
GOOGLE_GEMINI_BASE_URL="http://127.0.0.1:3000/gemini"  # Use your server IP or domain
GEMINI_API_KEY="API key created in the admin panel"
GEMINI_MODEL="gemini-2.5-pro" # If you have Gemini 3 access: gemini-3-pro-preview
```

> **Authentication**: you must choose ```Use Gemini API Key```. If prompted for ```Enter Gemini API Key```, leave it blank and press Enter. If it redirects to Google on launch, delete ```~/.gemini/settings.json``` and start ```gemini``` again.

> 💡 **Advanced**: want to use Gemini 3 models directly in Claude Code? See the [guide to calling Gemini 3 from Claude Code](docs/claude-code-gemini3-guide/README.md)

**Use Claude Code:**

```bash
claude
```

**Use Gemini CLI:**

```bash
gemini  # or any other Gemini CLI command
```

**Codex configuration:**

Add the following at the **start** of `~/.codex/config.toml`:

```toml
model_provider = "crs"
model = "gpt-5.5"
model_reasoning_effort = "high"
disable_response_storage = true
preferred_auth_method = "apikey"

[model_providers.crs]
name = "crs"
base_url = "http://127.0.0.1:3000/openai"  # Use your server IP or domain
wire_api = "responses"
requires_openai_auth = true
```

Set the API key in `~/.codex/auth.json`:

```json
{
    "OPENAI_API_KEY": "API key created in the admin panel"
}
```

> ⚠️ When running CRS behind an Nginx reverse proxy and using Codex CLI, add `underscores_in_headers on;` to the http block. Nginx drops headers containing underscores (such as session_id) by default, and without that header sticky sessions stop working with multiple accounts.

**Droid CLI configuration:**

Droid CLI reads `~/.factory/config.json`. Add custom models there that point to this service's endpoints:

```json
{
  "custom_models": [
    {
      "model_display_name": "Opus 4.5 [crs]",
      "model": "claude-opus-4-5-20251101",
      "base_url": "http://127.0.0.1:3000/droid/claude",
      "api_key": "API key created in the admin panel",
      "provider": "anthropic",
      "max_tokens": 64000
    },
    {
      "model_display_name": "GPT5.5 [crs]",
      "model": "gpt-5.5",
      "base_url": "http://127.0.0.1:3000/droid/openai",
      "api_key": "API key created in the admin panel",
      "provider": "openai",
      "max_tokens": 16384
    },
    {
      "model_display_name": "Gemini-3-Pro [crs]",
      "model": "gemini-3-pro-preview",
      "base_url": "http://127.0.0.1:3000/droid/comm/v1/",
      "api_key": "API key created in the admin panel",
      "provider": "generic-chat-completion-api",
      "max_tokens": 65535
    },
    {
      "model_display_name": "GLM-4.6 [crs]",
      "model": "glm-4.6",
      "base_url": "http://127.0.0.1:3000/droid/comm/v1/",
      "api_key": "API key created in the admin panel",
      "provider": "generic-chat-completion-api",
      "max_tokens": 202800
    }
  ]
}
```

> 💡 Replace `http://127.0.0.1:3000` in the examples with your service domain or public address, and use the API key generated in the admin panel (starts with cr_).

### 5. Third-party tool integration

The service supports several API endpoint formats so that different third-party tools (such as Cherry Studio) can connect.

#### Cherry Studio example

Cherry Studio supports many AI services. Configuration for each account type:

**1. Claude accounts:**

```
# API address
http://your-server:3000/claude

# Example model IDs
claude-sonnet-4-5-20250929 # Claude Sonnet 4.5
claude-opus-4-20250514     # Claude Opus 4
```

Steps:
- Provider type: "Anthropic"
- API address: `http://your-server:3000/claude`
- API Key: the API key created in the admin panel (starts with cr_)

**2. Gemini accounts:**

```
# API address
http://your-server:3000/gemini

# Example model ID
gemini-2.5-pro             # Gemini 2.5 Pro
```

Steps:
- Provider type: "Gemini"
- API address: `http://your-server:3000/gemini`
- API Key: the API key created in the admin panel (starts with cr_)

**3. Codex:**

```
# API address
http://your-server:3000/openai

# Model ID (fixed)
gpt-5                      # Codex uses a fixed model ID
```

Steps:
- Provider type: "Openai-Response"
- API address: `http://your-server:3000/openai`
- API Key: the API key created in the admin panel (starts with cr_)
- **Important**: Codex only supports the Openai-Response standard

**Cherry Studio address format notes:**

- ✅ **Recommended**: `http://your-server:3000/claude` (no trailing `/`, Cherry Studio adds v1 automatically)
- ✅ **Equivalent**: `http://your-server:3000/claude/v1/` (v1 specified manually, with trailing `/`)
- 💡 **Note**: these two formats are fully equivalent in Cherry Studio
- ❌ **Wrong**: `http://your-server:3000/claude/` (a bare trailing `/` makes Cherry Studio drop the v1 version)

#### Other third-party tools

**Key points:**

- All account types use the same API key (created centrally in the admin panel)
- The account type is chosen automatically from the route prefix
- `/claude/` - Claude account pool
- `/antigravity/api/` - Antigravity account pool (recommended for Claude Code)
- `/droid/claude/` - Droid-type Claude account pool (recommended only for API calls or Droid CLI)
- `/gemini/` - Gemini account pool
- `/openai/` - Codex accounts (Openai-Response format only)
- `/droid/openai/` - Droid-type OpenAI-compatible account pool (recommended only for API calls or Droid CLI)
- All standard API endpoints are supported (messages, models, etc.)

**Important:**

- Make sure accounts of the matching type (Claude/Gemini/Codex) are added in the admin panel
- API keys work across types; the system picks the account type from the route
- Create separate API keys for different users to make usage statistics easier

---

## 🔧 Maintenance

### Service management

```bash
# View service status
npm run service:status

# View logs
npm run service:logs

# Restart service
npm run service:restart:daemon

# Stop service
npm run service:stop
```

### Monitoring usage

- **Web UI**: `http://your-domain:3000/web` - view usage statistics
- **Health check**: `http://your-domain:3000/health` - confirm the service is up
- **Log files**: the various log files under `logs/`

### Upgrading

When a new version is released, upgrade as follows:

```bash
# 1. Go to the project directory
cd claude-relay-service-english

# 2. Pull the latest code
git pull origin main

# If package-lock.json conflicts, use the remote version
git checkout --theirs package-lock.json
git add package-lock.json

# 3. Install new dependencies (if any)
npm install

# 4. Install and build the frontend
npm run install:web
npm run build:web

# 5. Restart the service
npm run service:restart:daemon

# 6. Check service status
npm run service:status
```

**Notes:**

- Back up important config files (.env, config/config.js) before upgrading
- Check the changelog for breaking changes
- Database structure changes are migrated automatically

---

## 🔒 Client restrictions

### Overview

Client restrictions let you control which clients can use each API Key. Clients are identified by User-Agent, which improves API security.

### Usage

1. **Enable client restriction when creating or editing an API Key**:
   - Check "Enable client restriction"
   - Select the allowed clients (multiple selection supported)

2. **Predefined clients**:
   - **ClaudeCode**: the official Claude CLI (matches `claude-cli/x.x.x (external, cli)`)
   - **Gemini-CLI**: the Gemini command-line tool (matches `GeminiCLI/vx.x.x (platform; arch)`)

3. **Debugging and diagnostics**:
   - The system logs the User-Agent of every request
   - Failed client checks return a 403 error and log the details
   - Use the logs to see the actual User-Agent format when configuring custom clients

### Log examples

Successful authentication:

```
🔓 Authenticated request from key: Test Key (key-id) in 5ms
   User-Agent: "claude-cli/1.0.58 (external, cli)"
```

Client restriction check:

```
🔍 Checking client restriction for key: key-id (Test Key)
   User-Agent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"
   Allowed clients: claude_code, gemini_cli
🚫 Client restriction failed for key: key-id (Test Key) from 127.0.0.1, User-Agent: Mozilla/5.0...
```

### Troubleshooting

**Can't connect to Redis?**

```bash
# Check that Redis is running
redis-cli ping

# Should return PONG
```

**OAuth authorization fails?**

- Check that the proxy settings are correct
- Make sure you can reach claude.ai
- Clear the browser cache and retry

**API requests fail?**

- Check that the API Key is correct
- Look in the log files for error messages
- Confirm the Claude account status is normal

---

## 🛠️ Advanced

### Reverse proxy deployment

In production, put the service behind a reverse proxy for automatic HTTPS, security headers and performance tuning. Two common options are shown below: **Caddy** and **Nginx Proxy Manager (NPM)**.

---

## Caddy

Caddy is a web server that manages HTTPS certificates automatically. It is simple to configure, performs well, and suits deployments without Docker.

**1. Install Caddy**

```bash
# Ubuntu/Debian
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update
sudo apt install caddy

# CentOS/RHEL/Fedora
sudo yum install yum-plugin-copr
sudo yum copr enable @caddy/caddy
sudo yum install caddy
```

**2. Configure Caddy**

Edit `/etc/caddy/Caddyfile`:

```caddy
your-domain.com {
    # Reverse proxy to the local service
    reverse_proxy 127.0.0.1:3000 {
        # Support streaming responses / SSE
        flush_interval -1

        # Pass the real client IP
        header_up X-Real-IP {remote_host}
        header_up X-Forwarded-For {remote_host}
        header_up X-Forwarded-Proto {scheme}

        # Long read/write timeouts
        transport http {
            read_timeout 300s
            write_timeout 300s
            dial_timeout 30s
        }
    }

    # Security headers
    header {
        Strict-Transport-Security "max-age=31536000; includeSubDomains"
        X-Frame-Options "DENY"
        X-Content-Type-Options "nosniff"
        -Server
    }
}
```

**3. Start Caddy**

```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl start caddy
sudo systemctl enable caddy
sudo systemctl status caddy
```

**4. Service configuration**

Since Caddy handles HTTPS, you can make the service listen locally only:

```javascript
// config/config.js
module.exports = {
  server: {
    port: 3000,
    host: '127.0.0.1' // Listen locally only
  }
}
```

**Caddy highlights**

* 🔒 Automatic HTTPS with zero-config certificate management
* 🛡️ Secure defaults with modern TLS cipher suites
* ⚡ HTTP/2 and streaming support
* 🔧 Concise, easy-to-maintain configuration

---

## Nginx Proxy Manager (NPM)

Nginx Proxy Manager manages reverse proxies and HTTPS certificates through a web UI and runs as a Docker container.

**1. Create a new Proxy Host in NPM**

Details:

| Item                  | Setting                 |
| --------------------- | ----------------------- |
| Domain Names          | relay.example.com       |
| Scheme                | http                    |
| Forward Hostname / IP | 192.168.0.1 (Docker host IP) |
| Forward Port          | 3000                    |
| Block Common Exploits | ☑️                      |
| Websockets Support    | ❌ **Off**              |
| Cache Assets          | ❌ **Off**              |
| Access List           | Publicly Accessible     |

> Notes:
> - Make sure Claude Relay Service **listens on `0.0.0.0`, the container IP or the host IP** so NPM can reach it over the internal network.
> - **Websockets Support and Cache Assets must be off**, otherwise SSE / streaming responses will fail.

**2. Custom locations**

Leave empty.

**3. SSL**

* **SSL Certificate**: Request a new SSL Certificate (Let's Encrypt) or use an existing one
* ☑️ **Force SSL**
* ☑️ **HTTP/2 Support**
* ☑️ **HSTS Enabled**
* ☑️ **HSTS Subdomains**

**4. Advanced**

Add the following under Custom Nginx Configuration:

```nginx
# Pass the real client IP
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
proxy_set_header X-Forwarded-Proto $scheme;

# Support WebSocket / SSE streaming
proxy_http_version 1.1;
proxy_set_header Upgrade $http_upgrade;
proxy_set_header Connection "upgrade";
proxy_buffering off;

# Long connections / timeouts (for streaming AI chat)
proxy_read_timeout 300s;
proxy_send_timeout 300s;
proxy_connect_timeout 30s;

# ---- Security ----
# Strict HTTPS policy (HSTS)
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

# Block clickjacking and content sniffing
add_header X-Frame-Options "DENY" always;
add_header X-Content-Type-Options "nosniff" always;

# Referrer / Permissions policies
add_header Referrer-Policy "no-referrer-when-downgrade" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;

# Hide server info (equivalent to Caddy's `-Server`)
proxy_hide_header Server;

# ---- Performance ----
# Disable proxy caching for immediate responses (SSE / streaming)
proxy_cache_bypass $http_upgrade;
proxy_no_cache $http_upgrade;
proxy_request_buffering off;
```

**5. Start and verify**

* After saving, wait for NPM to obtain the Let's Encrypt certificate (if requested).
* Check that the Proxy Host shows as "Online" in the dashboard.
* Visit `https://relay.example.com`; a green lock icon means HTTPS works.

**NPM highlights**

* 🔒 Automatic certificate issuance and renewal
* 🔧 Web UI that makes managing multiple services easy
* ⚡ Native HTTP/2 / HTTPS support
* 🚀 Well suited to Docker deployments

---

Both options are suitable for production.

---

## 💡 Recommendations

### Account management

- **Check regularly**: look at account status weekly and handle problems promptly
- **Allocate sensibly**: give different people different API keys so you can analyze usage per key

### Security

- **Use HTTPS**: a Caddy reverse proxy (automatic HTTPS) is strongly recommended to secure data in transit
- **Back up regularly**: back up important configuration and data
- **Watch the logs**: review error logs regularly
- **Rotate secrets**: change the JWT and encryption keys periodically
- **Firewall**: only open the ports you need (80, 443) and hide the direct service port

---

## 🆘 Getting help

### Self-service troubleshooting

1. **Check the logs**: log files under `logs/`
2. **Check the configuration**: make sure the config files are correct
3. **Test connectivity**: use curl to check the API
4. **Restart the service**: sometimes a restart is all it takes

### Asking for help

- **GitHub Issues**: submit detailed error information
- **Documentation**: read the error messages and docs carefully
- **Community**: see whether others have hit the same problem

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).

---

<div align="center">

**⭐ If you find it useful, a Star is the best encouragement for the author!**

**🤝 Issues and improvement PRs are welcome**

</div>
