# Contributing to Redline

Thank you for your interest in Redline. It writes to people's Azure DevOps projects, so changes are reviewed with
care. This page explains how to propose a change and what a change must meet before it is merged.

## Ways to contribute

| You want to | Do this |
|---|---|
| Report a bug | Open a [bug report](../../issues/new?template=bug_report.yml). |
| Suggest a feature or improvement | Open a [proposal](../../issues/new?template=proposal.yml) and wait for a maintainer reply before writing code. |
| Report a vulnerability | **Do not open an issue.** Follow [SECURITY.md](SECURITY.md). |

Please follow the [Code of Conduct](CODE_OF_CONDUCT.md) everywhere in this project.

## Before you write code

Open a proposal first, even for a small change, and wait until the maintainer agrees on the approach. Pull requests
that arrive without an agreed proposal may be closed. This keeps the review fair to you: nobody spends a weekend on
a change that does not fit.

## Branches and pull requests

- Branch from the default branch and keep one change per branch: `feat/…`, `fix/…`, `docs/…`, `refactor/…`,
  `test/…` or `chore/…`, followed by a short topic.
- Write conventional commit messages: `fix(find-bugs): keep large files whole`.
- Open the pull request against the default branch and fill in the template: what changed, any change in behaviour,
  and how you verified it. Link the proposal (`Closes #N`).

## Code standards

- **Respect the layers.** `QaAutomation.Core` holds contracts only; `QaAutomation.Infrastructure` implements them and
  owns the dependency-injection root (`DependencyInjection.cs`); `QaAutomation.Api` stays a thin host, with
  `Program.cs` kept to one-line `AddCustom*` / `Configure*` calls.
- **Background work runs in its own scope.** Pipelines started from a request run in a new dependency-injection
  scope, never the request's.
- **Byte-exact Azure DevOps payloads are load-bearing.** Test steps, bug bodies, patch operation order and agent
  prompts are locked by golden-file tests (`AdoGoldenTests`). Do not change them casually; if a change is
  intended, update the golden file in the same pull request and explain why.
- **New settings go in both layers**: the `.env` bridge and the runtime settings overlay.
- **Human gates stay.** Nothing may write to Azure DevOps without a user's approval.

## Tests and checks

Every pull request must pass:

| Check | Where |
|---|---|
| Backend build | `dotnet build` in `backend/` |
| Backend tests (xUnit, some need PostgreSQL) | `dotnet test` in `backend/` |
| Web app lint | `npm run lint` in `client/` |
| Web app build | `npm run build` in `client/` |

Add or update tests for the behaviour you change. Never commit failing code.

## Documentation

Update the documentation in the same pull request, once the change is verified:

- a page under [`docs/features/`](docs/features/) for a feature (what and why, data flow, key files);
- a dated entry at the top of [`docs/changelog/changelog.md`](docs/changelog/changelog.md);
- [`docs/handbook.md`](docs/handbook.md) or a guide under [`docs/setup/`](docs/setup/) if setup or usage changes.

## Security and data

- Never commit secrets, `.env` files, personal data, real work items or screenshots of real projects.
- Use a dedicated test work item in your own Azure DevOps project for manual checks.
- Treat work items, comments and files the agents read as untrusted input.

## Dependencies and third-party code

- Prefer no new dependency; explain any you add and pin it.
- Do not copy code, prompts, images or fonts from elsewhere unless their licence allows it, and say where they came
  from. Third-party material keeps its own licence and notices.

## Review and approval

The maintainer reviews every pull request and merges only when the checks pass, the review is approved and the
documentation is updated. The maintainer may ask for changes, split a pull request, or decline one that does not fit.

## Intellectual property and licensing

- Only submit work you wrote yourself or have the right to submit. Do not submit anything that belongs to your
  employer or a client, or that you received under confidentiality.
- Redline is all rights reserved ([LICENSE](LICENSE)). By submitting a contribution you agree that Mahmood Ahmad may
  use it in Redline under those terms; it grants you no rights to the code.
- A merged contribution does not make you a maintainer and gives you no rights to the Redline name or its artwork.
- For substantial contributions the maintainer may ask you to agree to written contribution terms before merging.
