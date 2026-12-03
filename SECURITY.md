# Security policy

Thank you for helping keep Redline and the people who use it safe.

## Reporting a vulnerability

**Please do not report security problems through public issues, pull requests or discussions.**

Report privately through GitHub's **[Report a vulnerability](../../security/advisories/new)**
form (the repository's *Security* tab → *Report a vulnerability*). Private vulnerability reporting is enabled on this
repository, so the report reaches the maintainer only.

### What to include

- A description of the issue and its impact: what an attacker could read, change or run.
- The affected component, file or version (commit SHA if you can).
- Steps to reproduce, a minimal proof of concept, or a failing test.
- Any conditions it depends on (configuration, provider, operating system).
- Whether you would like to be credited, and how.

Do not include real credentials, tokens or anyone's personal data in a report. If a proof of concept needs a
secret, describe it and use a placeholder.

## What happens next

| Step | Target |
|---|---|
| Acknowledge the report | within 5 working days |
| Confirm or decline, with reasoning | within 15 working days |
| Fix, or agree a mitigation and timeline | depends on severity; critical issues first |
| Publish a GitHub security advisory and credit the reporter (if wanted) | when a fix is available |

These are good-faith targets for a single-maintainer project, not a contractual service level.

## Please do not

- Open a public issue, pull request or discussion that describes an unfixed vulnerability.
- Access, modify or delete data that is not yours, or test against systems you do not own or have permission to test.
- Run denial-of-service, spam or social-engineering tests.
- Publish details before a fix or an agreed disclosure date.

## Scope

**In scope:** everything in this repository.

- The API (`backend/`): authentication and the login gate, authorisation of endpoints, the server-sent event streams,
  settings storage and masking, file uploads to the knowledge base, and anything that runs a child process
  (Playwright, git, the LLM CLIs).
- The agent pipelines: a way for untrusted content (a work item, comment, file or page an agent reads) to cause a
  write without approval, leak data to a provider or another user, or run unintended commands.
- The web app (`client/`): cross-site scripting, token handling, unsafe rendering of generated content.
- The Azure DevOps client: requests that write more, or to more places, than the user approved.
- Deployment files (`docker-compose.yml`, the Dockerfile, nginx configuration) and any secret committed to the
  repository.

**Out of scope here** (report to the owner of that software instead):

- Azure DevOps, the LLM providers' services, and the Claude Code, GitHub Copilot and Cursor CLIs.
- Vulnerabilities in third-party packages themselves; do tell us if Redline uses one in an unsafe way.
- Deployments exposed to the internet without the login gate, or with default database credentials.
- Findings that need an attacker to already control the host, its `.env` file or its database.

## Supported versions

Redline has no versioned releases yet. Security fixes land on the default branch; run the latest commit.
