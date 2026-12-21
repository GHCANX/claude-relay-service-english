# Telegram notification setup guide

## 📋 Overview

When GitHub Actions publishes a new release, a notification is sent to your Telegram channel automatically.

## 🚀 Setup

### 1. Create a Telegram Bot

1. Open [@BotFather](https://t.me/botfather) in Telegram
2. Send the `/newbot` command
3. Follow the prompts to set the Bot name (e.g. Claude Relay Updates)
4. Set the Bot username (e.g. claude_relay_bot)
5. **Save the Bot Token** (looks like `1234567890:ABCdefGHIjklMNOpqrsTUVwxyz`)

### 2. Create or choose a Telegram channel

1. Create a new channel or use an existing one
2. Add your Bot as a channel administrator:
   - Open the channel settings
   - Administrators → Add Administrator
   - Search for your Bot username
   - Grant it permission to post messages

### 3. Get the channel Chat ID

There are several ways to get the channel's Chat ID:

#### Method 1: Telegram Web
1. Open https://web.telegram.org
2. Go to your channel
3. Look at the URL, e.g. `https://web.telegram.org/k/#-1234567890`
4. The Chat ID is the number after `#`, including the minus sign: `-1234567890`

#### Method 2: Bot API
1. Post a message in the channel first
2. Visit `https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates`
3. Find your channel message and read the `chat.id` field

#### Method 3: Channel username
For a public channel you can use `@channel_username` as the Chat ID

### 4. Add GitHub Secrets

1. Open your GitHub repository
2. Go to Settings → Secrets and variables → Actions
3. Click "New repository secret"
4. Add these two Secrets:

   **TELEGRAM_BOT_TOKEN**
   - Name: `TELEGRAM_BOT_TOKEN`
   - Value: your Bot Token (e.g. `1234567890:ABCdefGHIjklMNOpqrsTUVwxyz`)

   **TELEGRAM_CHAT_ID**
   - Name: `TELEGRAM_CHAT_ID`
   - Value: your channel Chat ID (e.g. `-1234567890` or `@your_channel`)

## ✅ Testing

Once configured, the next push to main sends a notification like this to your Telegram channel:

```
🚀 New Claude Relay Service release!

📦 Version: 1.1.3

📝 Changes:
- feat: add automatic Telegram notifications
- fix: fix an issue

🐳 Docker deployment:
docker pull weishaw/claude-relay-service:v1.1.3
docker pull weishaw/claude-relay-service:latest

🔗 Links:
• GitHub Release
• Full changelog
• Docker Hub

#ClaudeRelay #Update #v1_1_3
```

## 🔧 Customizing the notification

To change the notification format, edit the `Send Telegram Notification` step in `.github/workflows/auto-release.yml`.

## ❓ FAQ

### Q: What if the notification fails to send?

Check:
1. The Bot Token is correct
2. The Bot has been added as a channel administrator
3. The Chat ID is correct (mind the minus sign)
4. The GitHub Secrets are configured correctly

### Q: Can I send to multiple channels?

Yes: modify the workflow to add more notification steps, or use comma-separated Chat IDs.

### Q: Does a failed notification affect the release?

No. The notification step uses `continue-on-error: true`, so a failed notification doesn't affect the release.

## 🔐 Security tips

- **Never** put the Bot Token directly in code
- Always store sensitive values in GitHub Secrets
- Rotate the Bot Token periodically
