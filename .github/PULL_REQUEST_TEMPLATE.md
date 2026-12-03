<!-- Title: conventional commit, e.g. fix(find-bugs): keep large files whole -->

## What changed

<!-- What and why. Link the agreed proposal: Closes #N -->

## Behaviour change

<!-- Anything a user would notice: new writes to Azure DevOps, new settings, migrations, scopes or hosts. Or "None". -->

## Verification

- [ ] `dotnet build` and `dotnet test` pass in `backend/`
- [ ] `npm run lint` and `npm run build` pass in `client/`
- [ ] Golden-file tests pass, or the golden file changed on purpose and the reason is above
- [ ] `docs/features/`, `docs/changelog/changelog.md` and the handbook are updated where needed

## Safety

- [ ] No secrets, real work items, customer data or internal URLs
- [ ] Every write to Azure DevOps still waits for a user's approval
