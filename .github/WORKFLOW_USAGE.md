# GitHub Actions workflow guide

## 📋 Overview

This project has an automated CI/CD pipeline: every push to main builds a Docker image and publishes it to Docker Hub.

## 🚀 Workflows

### 1. Docker build and publish (`docker-publish.yml`)

**What it does:**
- Builds multi-platform Docker images (amd64, arm64)
- Pushes them to Docker Hub
- Runs a security vulnerability scan
- Updates the Docker Hub description

**Triggers:**
- Push to `main`
- Creating a version tag (e.g. `v1.0.0`)
- Pull Requests (build only, no push)
- Manual run

### 2. Release management (`release.yml`)

**What it does:**
- Creates a GitHub Release automatically
- Generates the changelog
- Links the Docker image version

**Triggers:**
- Creating a version tag (e.g. `v1.0.0`)

### 3. Automatic release (`auto-release.yml`)

**What it does:**
- Bumps the version number automatically (patch version)
- Creates the version tag automatically
- Generates a GitHub Release
- Updates CHANGELOG.md

**Triggers:**
- Push to `main` (automatic)
- Documentation-only changes are ignored

## 📝 Release flow

### 1. Regular updates (push to main)

```bash
git add .
git commit -m "fix: fix login issue"
git push origin main
```

**Result:**
- Builds and pushes the `latest` tag to Docker Hub
- Updates the `main` tag
- **Bumps the version and creates a Release** (e.g. v1.0.1 → v1.0.2)
- Generates the changelog

### 2. Versioned releases

```bash
# Create a version tag
git tag -a v1.0.0 -m "Release version 1.0.0"
git push origin v1.0.0
```

**Result:**
- Builds and pushes these tags to Docker Hub:
  - `v1.0.0` (full version)
  - `1.0` (major.minor)
  - `1` (major)
  - `latest` (latest version)
- Creates a GitHub Release
- Generates the changelog

## 🔧 Running a build manually

1. Open the repository's Actions page
2. Select the "Docker Build & Push" workflow
3. Click "Run workflow"
4. Choose the branch and run

## 📊 Build status

- **Actions page**: history of all workflow runs
- **README badge**: live build status
- **Docker Hub**: image tags and pull counts

## 🛡️ Security scanning

Every build runs a Trivy security scan:
- Results are uploaded to the GitHub Security tab
- High-severity findings are flagged as warnings in the Actions log

## ❓ FAQ

### Q: How do I roll back to an earlier version?

```bash
# Use a specific version tag
docker pull weishaw/claude-relay-service:v1.0.0

# Or pin the version in docker-compose.yml
image: weishaw/claude-relay-service:v1.0.0
```

### Q: How do I skip the automatic build?

Add `[skip ci]` to the commit message:
```bash
git commit -m "docs: update docs [skip ci]"
```

### Q: How do I debug a failed build?

1. Read the detailed error in the Actions log
2. Test the Docker build locally:
   ```bash
   docker build -t test .
   ```

## 📚 Related docs

- [Automatic release guide](.github/AUTO_RELEASE_GUIDE.md)
- [Docker Hub setup guide](.github/DOCKER_HUB_SETUP.md)
- [GitHub Actions docs](https://docs.github.com/en/actions)
- [Docker docs](https://docs.docker.com/)
