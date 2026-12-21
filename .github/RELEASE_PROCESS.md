# Release process

## Overview

This project uses a fully automated versioning and release process. The VERSION file is maintained by GitHub Actions; there is no need to edit it by hand.

## Automatic release flow

### 1. How it works

1. **Code push**: when you push code to the main branch
2. **Automatic version bump**: `auto-version-bump.yml`:
   - Checks for substantive code changes (excluding .md files, the docs/ directory, etc.)
   - If there are code changes, increments the version and updates the VERSION file
   - Commits the VERSION file update to main
3. **Automatic release**: `release-on-version.yml`:
   - Detects a commit that only changes the VERSION file
   - Creates a Git tag
   - Creates a GitHub Release
   - Builds and pushes the Docker image
   - Sends a Telegram notification (if configured)

### 2. Workflow files

- **auto-version-bump.yml**: detects code changes and updates the VERSION file
- **release-on-version.yml**: detects a VERSION-only commit and triggers the release
- **docker-publish.yml**: builds the Docker image when a tag is created (fallback)
- **release.yml**: generates the Release when a tag is created (fallback)

### 3. Version numbering

- Semantic versioning: `MAJOR.MINOR.PATCH`
- The PATCH version is incremented by default (e.g. 1.1.10 → 1.1.11)
- The VERSION file contains only the version number, without a `v` prefix
- Git tags get the `v` prefix automatically

### 4. Triggers

**Changes that trigger a version bump**:
- Source files (.js, .ts, .jsx, .tsx, etc.)
- Configuration files (package.json, Dockerfile, etc.)
- Other functional files

**Changes that do not trigger a version bump**:
- Markdown files (*.md)
- The documentation directory (docs/)
- GitHub configuration (.github/)
- The VERSION file itself
- .gitignore, LICENSE, etc.

## Usage

### Normal development flow

1. Develop and change code
2. Commit and push to main
3. The system handles the version bump and release automatically

```bash
# Normal development flow
git add .
git commit -m "feat: add new feature"
git push origin main

# GitHub Actions will automatically:
# 1. Detect the code change
# 2. Update the VERSION file (e.g. 1.1.10 → 1.1.11)
# 3. Create a new release and Docker image
```

### Skipping the version bump

Documentation and other non-code changes are detected automatically and skip the version bump.

## Troubleshooting

### The version was not bumped

1. Check that there were substantive code changes
2. Look at the GitHub Actions run logs
3. Confirm you pushed to the main branch

### Triggering a release manually

To control the version yourself:
1. Edit the VERSION file directly
2. Commit and push
3. The system detects the VERSION change and triggers a release

## Notes

- **Do not** change code and the VERSION file in the same commit
- **Do not** create tags by hand; let the system manage them
- The system avoids infinite loops automatically (commits made by GitHub Actions do not trigger another version bump)
