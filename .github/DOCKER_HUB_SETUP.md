# Docker Hub automatic publishing guide

This document explains how to configure GitHub Actions to build Docker images and publish them to Docker Hub automatically.

> This English fork publishes its image to the GitHub Container Registry instead
> (`ghcr.io/ghcanx/claude-relay-service-english`) via `.github/workflows/ghcr-publish.yml`,
> which needs no extra secrets. The Docker Hub setup below applies to the upstream workflow.

## 📋 Prerequisites

1. A Docker Hub account
2. Admin access to the GitHub repository

## 🔐 Configure GitHub Secrets

Configure these secrets in the GitHub repository:

1. Go to the repository settings: `Settings` → `Secrets and variables` → `Actions`
2. Click `New repository secret`
3. Add the following secrets:

### Required secrets

| Secret name | Description | How to get it |
|------------|------|---------|
| `DOCKERHUB_USERNAME` | Docker Hub username | Your Docker Hub login username |
| `DOCKERHUB_TOKEN` | Docker Hub Access Token | See below |

### Getting a Docker Hub Access Token

1. Sign in to [Docker Hub](https://hub.docker.com/)
2. Click your avatar (top right) → `Account Settings`
3. Choose `Security` → `Access Tokens`
4. Click `New Access Token`
5. Enter a description (e.g. `GitHub Actions`)
6. Choose permissions: `Read, Write, Delete`
7. Click `Generate`
8. **Copy the token immediately** (it is only shown once)

## 🚀 Workflow

### Triggers

- **Automatic**: push to the `main` branch
- **Version release**: creating a `v*` tag (e.g. `v1.0.0`)
- **Manual**: run it from the Actions page

### Image tag strategy

The workflow creates these tags automatically:

- `latest`: always points to the latest build of main
- `main`: builds of the main branch
- `v1.0.0`: version tag (when a tag is created)
- `1.0`: major.minor tag
- `1`: major tag
- `main-sha-xxxxxxx`: tag containing the commit SHA

### Supported platforms

- `linux/amd64`: Intel/AMD
- `linux/arm64`: ARM64 (e.g. Apple Silicon, Raspberry Pi)

## 📦 Using the published image

```bash
# Pull the latest version
docker pull weishaw/claude-relay-service:latest

# Pull a specific version
docker pull weishaw/claude-relay-service:v1.0.0

# Run a container
docker run -d \
  --name claude-relay \
  -p 3000:3000 \
  -v ./data:/app/data \
  -v ./logs:/app/logs \
  -e ADMIN_USERNAME=my_admin \
  -e ADMIN_PASSWORD=my_password \
  weishaw/claude-relay-service:latest
```

## 🔍 Verifying the setup

1. Push code to the main branch
2. Click the `Actions` tab on the GitHub repository page
3. Check the status of the `Docker Build & Push` workflow
4. When it succeeds, look for the image on Docker Hub

## 🛡️ Security features

- **Vulnerability scanning**: images are scanned automatically with Trivy
- **Scan reports**: uploaded to the GitHub Security tab
- **README sync**: the Docker Hub project description is updated automatically

## ❓ FAQ

### Build fails

- Check that the secrets are configured correctly
- Confirm the Docker Hub token has sufficient permissions
- Read the detailed error in the Actions log

### Image push fails

- Confirm the Docker Hub username is correct
- Check whether you hit the Docker Hub free account limits
- The token may have expired; generate a new one

### Multi-platform builds are slow

This is normal because other architectures are emulated. You can change the `platforms` setting when you don't need them.
