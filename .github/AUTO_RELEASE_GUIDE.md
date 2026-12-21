# Automatic release guide

## 📋 Overview

This project releases automatically: every push to the `main` branch bumps the version number and creates a GitHub Release.

## 🚀 How it works

### Version bump rules

- **Version format**: `v<major>.<minor>.<patch>` (e.g. v1.0.2)
- **Bump rule**: every push to main increments the patch version
  - v1.0.1 → v1.0.2
  - v1.0.9 → v1.0.10
  - v1.0.99 → v1.0.100

### Triggers

A new version is created when:

1. A push is made to `main`
2. There are real code changes (documentation-only changes are excluded)
3. There are new commits since the last release

## 📝 Usage

### 1. Normal development flow

```bash
# Develop on the dev branch
git checkout dev
# ... develop ...
git add .
git commit -m "feat: add new feature"
git push origin dev

# Merge into main
git checkout main
git merge dev
git push origin main  # This triggers the automatic release
```

### 2. Skip the automatic release

To keep a commit from triggering a release, add `[skip ci]` to the commit message:

```bash
git commit -m "docs: update docs [skip ci]"
```

### 3. Control the version manually

For major or minor releases:

```bash
# Major release (1.0.x → 2.0.0)
git tag -a v2.0.0 -m "Major release v2.0.0"
git push origin v2.0.0

# Minor release (1.0.x → 1.1.0)
git tag -a v1.1.0 -m "Minor release v1.1.0"
git push origin v1.1.0
```

## 🔧 Configuration

### Workflow file

- **Location**: `.github/workflows/auto-release.yml`
- **What it does**:
  - Gets the latest version tag
  - Computes the next version number
  - Generates the changelog
  - Creates a GitHub Release
  - Updates CHANGELOG.md
  - Sends a Telegram notification (optional)

### Changelog generation

The changelog is generated automatically with [git-cliff](https://github.com/orhun/git-cliff):

- **Config file**: `.github/cliff.toml`
- **Commit convention**: follows [Conventional Commits](https://www.conventionalcommits.org/)
  - `feat:` new feature
  - `fix:` bug fix
  - `docs:` documentation
  - `chore:` other changes
  - `refactor:` refactoring
  - `perf:` performance

## 📊 Release history

1. **GitHub Releases page**:
   - Go to `https://github.com/<owner>/<repo>/releases`
   - See all releases and their notes

2. **CHANGELOG.md**:
   - The `CHANGELOG.md` file in the project root
   - Contains the full version history

## ❓ FAQ

### Q: How do I see the current version?

```bash
# Latest tag
git describe --tags --abbrev=0

# All tags
git tag -l
```

### Q: What if the automatic release fails?

1. Check the GitHub Actions logs
2. Confirm the workflow has permission to create tags and releases
3. Check for syntax errors

### Q: How do I roll back?

The automatic release only creates tags and Releases; it doesn't change code:

```bash
# Go back to a specific version
git checkout v1.0.1

# Or use a specific Docker image version
docker pull weishaw/claude-relay-service:v1.0.1
```

### Q: How do I change the version bump rule?

Edit the version calculation in `.github/workflows/auto-release.yml`:

```yaml
# Currently bumps the patch version
NEW_PATCH=$((PATCH + 1))

# Can be changed to bump the minor version
NEW_MINOR=$((MINOR + 1))
NEW_PATCH=0
```

## 📱 Telegram notifications (optional)

The release system can post notifications to a Telegram channel. Once configured, every new release sends a notification automatically.

### Quick setup

1. Create a Telegram Bot (via @BotFather)
2. Add the Bot to the channel as an administrator
3. Get the channel's Chat ID
4. Add these GitHub repository Secrets:
   - `TELEGRAM_BOT_TOKEN`
   - `TELEGRAM_CHAT_ID`

See the [Telegram notification setup guide](./TELEGRAM_SETUP.md) for detailed steps.

## 🔗 Links

- [GitHub Actions workflow guide](./WORKFLOW_USAGE.md)
- [Telegram notification setup guide](./TELEGRAM_SETUP.md)
- [Docker Hub setup guide](./DOCKER_HUB_SETUP.md)
- [Git Cliff configuration docs](https://git-cliff.org/docs/configuration)
