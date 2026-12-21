# Calling Gemini 3 models from Claude Code

This guide shows how to use Gemini 3 models in Claude Code through **claude-code-router (CCR)**. You can follow the same approach for other models.

---

## Overview

CCR converts the request format so the Claude Code client can use Gemini 3 models seamlessly.

### How it works

```
Claude Code → CCR (model routing) → CRS (account scheduling) → Gemini API
```

---

## Step 1: Install claude-code-router

Install CCR:

> **Where to install**:
> - For local use only, installing it on the computer that runs Claude Code is enough
> - If CRS should route to CCR, install it on the same server as CRS

```bash
npm install -g @musistudio/claude-code-router
```

Verify the installation:

```bash
ccr -v
```

---

## Step 2: Configure CCR

Create or edit the CCR config file (usually `~/.claude-code-router/config.json`):

```json
{
  "APIKEY": "sk-c0e7fed7b-any-value-you-choose",
  "LOG": true,
  "HOST": "127.0.0.1",
  "API_TIMEOUT_MS": 600000,
  "NON_INTERACTIVE_MODE": false,
  "Providers": [
    {
      "name": "gemini",
      "api_base_url": "http://127.0.0.1:3000/gemini/v1beta/models/",
      "api_key": "cr_xxxxxxxxxxxxxxxxxxxxx",
      "models": ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-3-pro-preview"],
      "transformer": {
        "use": ["gemini"]
      }
    }
  ],
  "Router": {
    "default": "gemini",
    "background": "gemini,gemini-3-pro-preview",
    "think": "gemini,gemini-3-pro-preview",
    "longContext": "gemini,gemini-3-pro-preview",
    "longContextThreshold": 60000,
    "webSearch": "gemini,gemini-2.5-flash"
  }
}
```

### Fields

| Field | Description |
|------|------|
| `APIKEY` | A custom API Key for CCR; Claude Code uses this Key to access CCR |
| `api_base_url` | The Gemini API address of your CRS service |
| `api_key` | An API Key created in the CRS admin panel (starts with cr_), used to schedule OAuth and Gemini-API accounts |

---

## Step 3: Configure Gemini accounts in CRS

Make sure your CRS service has Gemini accounts:

1. Sign in to the CRS admin panel
2. Go to the Gemini accounts page
3. Add a Gemini OAuth account or API Key account
4. Make sure the account status is "Active"

---

## Step 4: Start the CCR service

After saving the config, start CCR:

```bash
ccr start
```

Check its status:

```bash
ccr status
```

Example output:

```
API Endpoint: http://127.0.0.1:3456
```

**Important**: restart CCR after every config change for it to take effect:

```bash
ccr restart
```

---

## Step 5: Configure Claude Code

Now point Claude Code at CCR. There are two ways:

### Option 1: Use it locally

Set environment variables so Claude Code connects to CCR directly:

```bash
export ANTHROPIC_BASE_URL="http://127.0.0.1:3456/"
export ANTHROPIC_AUTH_TOKEN="sk-c0e7fed7b-your-custom-key"
```

Then start Claude Code:

```bash
claude
```

### Option 2: Manage it centrally through CRS (recommended)

To manage all users' access through CRS, add a Claude Console account in CRS that proxies to CCR.

#### 1. Add a Claude Console account in CRS

Sign in to the CRS admin panel and add an account of type **Claude Console**:

| Field | Value |
|------|-----|
| Account name | CCR-Gemini3 (or any name) |
| Account type | Claude Console |
| API address | `http://127.0.0.1:3456` (the CCR address) |
| API Key | `sk-c0e7fed7b-your-custom-key` (the APIKEY from the CCR config) |

> **Note**: if CCR runs on another server, replace `127.0.0.1` with that server's address and set the HOST parameter in the CCR config to ```0.0.0.0```.

#### 2. Configure model mapping

In CRS, map Claude model names to Gemini models:

| Claude model | Mapped Gemini model |
|-------------|-------------------|
| `claude-opus-4-1-20250805` | `gemini-3-pro-preview` |
| `claude-sonnet-4-5-20250929` | `gemini-3-pro-preview` |
| `claude-haiku-4-5-20251001` | `gemini-2.5-flash` |

**Example configuration screen:**

![Model mapping configuration](./model-mapping.png)

> **Notes**:
> - Opus and Sonnet map to the more capable `gemini-3-pro-preview`
> - Haiku maps to the faster `gemini-2.5-flash`

#### 3. How users connect

Users can now use Claude Code through the single CRS entry point:

```bash
export ANTHROPIC_BASE_URL="http://your-crs-server:3000/api/"
export ANTHROPIC_AUTH_TOKEN="cr_user-api-key"
```

Claude Code requests are routed to CCR automatically, and CCR forwards them to the Gemini API.

---

## FAQ

### Q: My CCR config changes don't take effect?

A: You must restart CCR after changing the config:

```bash
ccr restart
```

### Q: What about connection timeouts?

A: Check the following:
1. The CRS service is running normally
2. `api_base_url` in the CCR config is correct
3. The firewall allows the relevant ports
4. Try increasing `API_TIMEOUT_MS`

### Q: Model mapping doesn't work?

A: Make sure:
1. The Claude Console account is configured correctly in CRS
2. The model mapping has been saved
3. CRS has been restarted so the configuration takes effect

### Q: How do I test the connection?

A: Test the CCR service with curl:

```bash
curl -X POST http://127.0.0.1:3456/api/v1/messages \
  -H "Content-Type: application/json" \
  -H "x-api-key: sk-c0e7fed7b-your-custom-key" \
  -d '{
    "model": "claude-sonnet-4-5-20250929",
    "max_tokens": 100,
    "messages": [{"role": "user", "content": "Hello"}]
  }'
```

---

## Best practices

1. **Production**: deploy CCR on the same server as CRS to reduce network latency
2. **API Key management**: create a separate CRS API Key for each user to simplify usage statistics
3. **Timeouts**: increase `API_TIMEOUT_MS` for long-running tasks

---

## Resources

- [CCR documentation](https://github.com/musistudio/claude-code-router)
