<p align="center">
  <img src="assets/readme/hero.svg" alt="Redline: the logo, lines of code with one flagged red, and the line From user story to reviewed tests and bugs, a quality line that climbs to a red bar, and the nine workspaces" width="100%">
</p>

<p align="center">
  <a href="https://redline-demo.onrender.com"><img alt="Live demo: open Redline with sample data and a guided tour" src="https://img.shields.io/badge/%E2%96%B6%20Live%20demo-sample%20data%20%C2%B7%20guided%20tour-ff3b4e?style=for-the-badge"></a>
</p>

<p align="center">
  <img alt=".NET 8" src="https://img.shields.io/badge/.NET-8-ff4d5e?style=for-the-badge">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-60a5fa?style=for-the-badge">
  <img alt="PostgreSQL 16" src="https://img.shields.io/badge/PostgreSQL-16-a3e635?style=for-the-badge">
  <img alt="Azure DevOps" src="https://img.shields.io/badge/Azure%20DevOps-integrated-2dd4bf?style=for-the-badge">
</p>

<p align="center">
  <a href="https://github.com/shironigun/Redline/actions/workflows/ci.yml"><img alt="CI: build and tests" src="https://github.com/shironigun/Redline/actions/workflows/ci.yml/badge.svg?branch=master"></a>
  <a href="#engineering-standards"><img alt="271 xUnit tests" src="https://img.shields.io/badge/tests-271%20xUnit-ff4d5e"></a>
  <a href="#how-it-works"><img alt="Writes are human-approved" src="https://img.shields.io/badge/writes-human--approved-fbbf24"></a>
  <a href="#ai-providers"><img alt="7 LLM providers" src="https://img.shields.io/badge/LLM%20providers-7-f472b6"></a>
  <a href="SECURITY.md"><img alt="Private vulnerability reporting" src="https://img.shields.io/badge/security-private%20reporting-2dd4bf"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-c9c3e6"></a>
</p>

<p align="center">
  <a href="https://redline-demo.onrender.com"><b>Live demo</b></a> ·
  <a href="#why-redline"><b>Why</b></a> ·
  <a href="#what-it-does"><b>Features</b></a> ·
  <a href="#how-it-works"><b>How it works</b></a> ·
  <a href="#architecture"><b>Architecture</b></a> ·
  <a href="#engineering-standards"><b>Standards</b></a> ·
  <a href="#maturity-and-roadmap"><b>Roadmap</b></a> ·
  <a href="#get-started"><b>Get started</b></a>
</p>

**Redline** is a self-hosted quality engineering workbench for teams that run their work in Azure DevOps. Specialised
AI agents read a user story, your team's knowledge and the code behind it, then draft test cases, bug reports and
API automation in your house style. **Nothing reaches Azure DevOps until a person has reviewed and approved it.**
Runs are recorded back to Azure DevOps, and every week the board's activity becomes a deck you can present.

> Formerly `ADO_Tester`. The name comes from the line a release must not cross: Redline keeps the quality bar
> visible from the first story to the last run.

## Why Redline

<p align="center">
  <img src="assets/readme/problem.svg" alt="Today: stories read by hand, test cases typed one by one, bugs written from memory, results scattered. With Redline: agents analyse, house-style drafts, verified bugs, runs in Azure DevOps" width="100%">
</p>

QA teams spend much of their week on translation: from a story to test cases, from a failure to a bug report, from
a board to a status update. Redline does the drafting and keeps people in charge of the decisions. Every agent
works from the same evidence a tester would use (the story, its acceptance criteria, linked pull requests and
commits, existing test cases and your knowledge base) and every write to Azure DevOps waits for an approval.

## What it does

<table>
  <tr>
    <td width="50%"><img src="assets/readme/cards/author-tests.svg" alt="Author Tests: story to reviewed test cases. Story, Analyst, Tester, your approval, Test Plan" width="100%"><br><sub>House-style drafts that skip cases you already have; nothing reaches a Test Plan until you approve it.</sub></td>
    <td width="50%"><img src="assets/readme/cards/find-bugs.svg" alt="Find Bugs: behaviour to verified bug reports. Analyst, Code Verifier, Bug Writer, your approval, Bug" width="100%"><br><sub>Each test case gets a verdict against the linked code changes before a bug is drafted.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/readme/cards/qa-loop.svg" alt="QA Loop: source code to API automation. Source, scan, generate, Playwright specs, Test Cases" width="100%"><br><sub>Contract, endpoint and workflow generators write Playwright specs; the UI phase is in progress.</sub></td>
    <td width="50%"><img src="assets/readme/cards/runs.svg" alt="Runs and pipelines: Scripts, Playwright, results, Azure DevOps Test Runs" width="100%"><br><sub>Results land in Azure DevOps Test Runs and Allure; a watcher runs impacted tests after each build.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/readme/cards/reports.svg" alt="Weekly reports: board activity, AI themes, an HTML deck, ready to present" width="100%"><br><sub>One HTML deck a week: present it with speaker notes, or explore every ticket.</sub></td>
    <td width="50%"><img src="assets/readme/cards/grounding.svg" alt="Knowledge base: markdown, full-text search, every agent" width="100%"><br><sub>Your markdown, indexed with PostgreSQL full-text search, grounds every agent.</sub></td>
  </tr>
</table>

| Workspace | What you do there | What it writes |
|---|---|---|
| **Author Tests** | Pick a story, review the analysis, refine and approve draft test cases | Test Cases in a Test Plan suite, linked to the story as *Tested By* |
| **Find Bugs** | Describe the actual behaviour; review per-case verdicts and bug drafts | Bugs linked to the story as *Related* |
| **QA Loop** | Scan a module's source and plan; review generated API cases and specs | Playwright TypeScript specs on disk; Test Cases and suites in Azure DevOps |
| **Scripts Board** | Pick specs and launch Playwright with a live terminal | Run history; Azure DevOps Test Runs |
| **QA Runs** | Read failures, ask for an AI triage, file bugs from failures | Bugs with links to the Test Case and the story |
| **QA Pipelines** | Watch build pipelines and run the impacted tests after each build | Test Runs (it reads pipelines, never changes them) |
| **Reports** | Generate or schedule the weekly board report | A self-contained HTML deck on disk |
| **Knowledgebase** | Upload markdown about your product and search it | A full-text index the agents read |
| **Schema Explorer** | Map a product database's services, tables and relations | Nothing: read-only queries |

Every list above is implemented today. Partial and planned work is listed under [Maturity and roadmap](#maturity-and-roadmap).

## How it works

<p align="center">
  <img src="assets/readme/lifecycle.svg" alt="The lifecycle on one track: story, analyse, design, a human review gate drawn as the red line, then publish, automate, run and report" width="100%">
</p>


- **Live and resumable.** Each run starts in the background and streams its progress to the browser as it happens.
  The narrative is saved with the session, so a reload picks up where it was.
- **Refine, don't restart.** Edit the analysis, add context, re-run the Analyst or refine the Tester's drafts;
  pushed drafts are never touched.
- **Deduplicated.** Pick a reference Test Plan and the Tester sees its existing cases; after drafting, clear
  duplicates are dropped and borderline ones are flagged for you.
- **Batched.** Run a whole epic's stories through Author Tests or Find Bugs in one go and review them together.

### AI providers

Switch the provider live from the app bar; nothing restarts.

| Provider | Runs through | Notes |
|---|---|---|
| Claude Code CLI | Your local `claude` sign-in | The default; streams output; no API key |
| GitHub Copilot CLI | Your local `copilot` sign-in | |
| Cursor CLI | Your local `agent` CLI | |
| Anthropic API | `api.anthropic.com` | API key |
| Azure OpenAI | Your Azure OpenAI resource | Endpoint, key and deployment |
| OpenAI-compatible | Any compatible endpoint | GitHub Models works with a GitHub token |
| Ollama | Local or cloud Ollama | Native chat API |

## Architecture

<p align="center">
  <img src="assets/readme/architecture.svg" alt="Architecture: the browser app talks to Redline over /api and server-sent events; Redline stores everything in PostgreSQL 16 and reaches Azure DevOps, the LLM providers, Playwright with Allure, and Microsoft Teams" width="100%">
</p>

| Layer | Project | Responsibility |
|---|---|---|
| Contracts | `backend/src/QaAutomation.Core` | Interfaces, options, entities and DTOs; no implementation dependencies |
| Implementation | `backend/src/QaAutomation.Infrastructure` | Azure DevOps client, 19 agent classes, orchestrators, LLM providers, knowledge base, reports, runners; the dependency-injection root |
| Host | `backend/src/QaAutomation.Api` | Thin ASP.NET Core host: 18 controllers (162 endpoints), error middleware, server-sent events; outside Development it will not start without a sign-in and a token signing key |
| Migrations | `backend/src/QaAutomation.Migrations.Npgsql` | PostgreSQL migrations, applied on start |
| Web app | `client/` | React 19, MUI, React Query and Redux Toolkit; one page per workspace |

**Key decisions**

- **Background work in its own scope.** A request creates the session and returns its id at once; the pipeline runs
  in a separate dependency-injection scope so it outlives the request, with cancellation and a cap of four pipelines at once.
- **Byte-exact Azure DevOps payloads.** Test steps, bug bodies and patch order are locked by golden-file tests, so
  what lands in Azure DevOps never drifts between releases.
- **Settings in two layers.** A `.env` file sets the defaults and values saved in the app override them, so a team
  can change providers and boards without a redeploy.
- **Single instance by design.** The event bus and orchestrators live in memory: simple to run, one server per team.

## Engineering standards

| Area | Practice |
|---|---|
| Tests | 271 xUnit test methods (260 facts, 11 theories) across orchestrators, agents, the Azure DevOps client, parsers and runners; PostgreSQL-backed tests create and drop their own database. [CI](.github/workflows/ci.yml) runs all 315 cases (theories expanded) against PostgreSQL 16 on every push and pull request |
| Parity | Golden-file tests compare every Azure DevOps write body byte for byte against a captured reference |
| Frontend | TypeScript build (`tsc -b`) and ESLint with React hooks rules |
| Human gates | Drafts only reach Azure DevOps after a person approves them; pipeline watching is read-only |
| Errors | One exception middleware returns problem details for every failure |
| Documentation | Feature notes under [`docs/features/`](docs/features/), setup guides under [`docs/setup/`](docs/setup/), and a dated [changelog](docs/changelog/changelog.md) |

### Security considerations

- **Credentials stay local.** Secrets load from a git-ignored `.env`; values saved in Settings are masked in every
  API response. They are stored in the application database, so protect that database like any secret store.
- **Sign-in outside development.** Redline refuses to start in production unless a login and a JWT signing secret
  are configured; the browser origin is limited by a CORS allow-list.
- **Least access to Azure DevOps.** A personal access token with Work Items, Test Management, Code (read) and Build
  (read) scopes covers every feature.
- **Known limits, stated plainly.** The UI automation phase runs the Claude CLI with its permission prompts turned
  off, and the Playwright runtime installs its packages at their latest versions. Weigh both for your deployment.

Report vulnerabilities privately: see [SECURITY.md](SECURITY.md).

## Maturity and roadmap

Redline runs as one instance per team, with one project per installation.

| Stage | Capabilities |
|---|---|
| **Implemented** | Author Tests, Find Bugs, epic batches, knowledge base, QA Loop API phase, Scripts Board, QA Runs with Azure DevOps Test Runs and Allure, pipeline watcher with impact selection, weekly report decks, Schema Explorer, 7 LLM providers, login gate, Teams notifications |
| **In progress** | QA Loop UI phase: Playwright UI scripts generated through the Claude CLI; per-profile sign-in credentials for automation runs |
| **Planned** | More than one project per installation |
| **Ideas** ([concept brief](docs/tool-concept-and-blueprint.md)) | Trackers beyond Azure DevOps · embeddings alongside full-text search · roles and multi-user access · a shared event bus for more than one instance |

## Get started

**Try the live demo.** Open **<https://redline-demo.onrender.com>**: sample data and a guided tour, nothing to install and no sign-in. It is
the same web app built with `VITE_DEMO=only`, which `render.yaml` deploys as a free static site with no backend and no
secrets ([docs/DEPLOY.md](docs/DEPLOY.md)).

**Run it for your team.** You need the .NET 8 SDK, Node.js 18+, PostgreSQL 16, an Azure DevOps personal access token and one
[AI provider](#ai-providers).

1. Copy `.env.example` to `.env` and fill in your Azure DevOps organisation, project and token.
2. Start the API from `backend/` and the web app from `client/`, or run all three services with Docker Compose.
3. Open the web app, check **Settings → Diagnostics**, and pick a story in **Author Tests**.

The [handbook](docs/handbook.md) walks through setup, running, every feature and troubleshooting. Deployment
guides: [Docker](docs/setup/docker-deploy.md) · [local PostgreSQL](docs/setup/postgresql-docker.md) ·
[Azure](docs/setup/postgresql-azure.md) · [Ollama](docs/setup/ollama.md) · [Copilot CLI](docs/setup/copilot-cli.md) ·
[Cursor CLI](docs/setup/cursor-cli.md). Backend internals: [backend/README.md](backend/README.md).

## Contributing

Bug reports and proposals are welcome through the [issue forms](../../issues/new/choose).
[CONTRIBUTING.md](CONTRIBUTING.md) explains how changes are proposed, reviewed and accepted, and everyone follows the
[Code of Conduct](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE) © 2026 Mahmood Ahmad. Third-party packages keep their own licences; the README icons are Material
Icons (Apache-2.0) via `@mui/icons-material` (MIT).

## More from Mahmood

<table>
  <tr>
    <td width="33%"><a href="https://github.com/shironigun/marketplace"><img src="https://raw.githubusercontent.com/shironigun/shironigun/main/assets/nav/marketplace.svg" alt="Claude Code marketplace: 11 plugins, 41 skills, human-gated" width="100%"></a></td>
    <td width="33%"><a href="https://shironigun.github.io/case-studies/ai-evaluation"><img src="https://raw.githubusercontent.com/shironigun/shironigun/main/assets/nav/evals.svg" alt="Skills Evals Lab: releasing AI features you can trust" width="100%"></a></td>
    <td width="33%"><a href="https://beacon-demo-2f8e.onrender.com"><img src="https://raw.githubusercontent.com/shironigun/shironigun/main/assets/nav/beacon.svg" alt="Beacon: board analytics that follow your filters" width="100%"></a></td>
  </tr>
  <tr>
    <td width="33%"><a href="https://shironigun.github.io"><img src="https://raw.githubusercontent.com/shironigun/shironigun/main/assets/nav/portfolio.svg" alt="Portfolio: case studies and the thinking behind them" width="100%"></a></td>
    <td width="33%"><a href="https://github.com/shironigun/PortSwigger-Learning"><img src="https://raw.githubusercontent.com/shironigun/shironigun/main/assets/nav/security.svg" alt="Web security labs: PortSwigger Academy lab write-ups" width="100%"></a></td>
    <td width="33%"></td>
  </tr>
</table>

---

<p align="center"><sub>Built and maintained by <a href="https://github.com/shironigun">shironigun</a> · Redline, part of the same portfolio as the <a href="https://github.com/shironigun/marketplace">shironigun marketplace</a></sub></p>
