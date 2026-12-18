# Maintaining Tabi

Notes for whoever owns the GitHub repository. None of this affects building or using the extension.

## Repository settings

These live in GitHub's settings rather than in the code, so they're set by hand.

- [x] **Description**, set under the gear next to **About**.
- [ ] **Topics**, in the same place: `browser-extension`, `chrome-extension`, `manifest-v3`, `ai-agent`, `llm`, `web-automation`, `playwright`, `typescript`
- [ ] **Secrets for the live benchmark** (optional). Only the manual **Live eval** workflow uses them; regular CI needs no secrets. Add them under **Settings → Secrets and variables → Actions → New repository secret**, one per provider you want to benchmark:
  - `GROQ_API_KEY`
  - `DEEPSEEK_API_KEY`
  - `GEMINI_API_KEY`, `MISTRAL_API_KEY`, `OPENAI_API_KEY`, `OPENROUTER_API_KEY`, `KILO_API_KEY`, `OPENCODE_API_KEY` (if used)
- [ ] **Protect `main`** (optional, recommended once others contribute). Under **Settings → Branches → Add branch ruleset**, require the status checks `check` and `eval-mock` to pass before merging.
- [ ] **Security alerts** (optional). Under **Settings → Code security**, turn on Dependabot alerts and private vulnerability reporting.

## CI

| Workflow | Runs | What it does |
|---|---|---|
| `ci.yml` → `check` | every push and PR | typecheck, unit tests, production build, uploads the unpacked extension |
| `ci.yml` → `eval-mock` | every push and PR | end-to-end benchmark with a scripted planner (no API key); fails if a task regresses or a known issue starts passing |
| `eval-live.yml` | manual (**Actions → Live eval → Run workflow**) | the benchmark against a real provider; needs that provider's secret. Groq's free tier allows about 200k tokens per model per day, which one full run can nearly use up |

`check` also builds the Chrome Web Store package and uploads it as the `tabi-chrome-store` artifact.

## Chrome Web Store

The store build is the ordinary build without "Let the agent run its own code": the store doesn't allow running code that isn't in the package, and code the model wrote isn't (`lib/build.ts`). Everything else is the same.

To publish a version:

1. Raise `version` in `package.json` and `wxt.config.ts` (the store refuses a version it has already had).
2. `npm run zip:store` builds `.output/tabi-<version>-chrome-store.zip` and checks it: no run_code, no script from the network, no source maps, matching versions, a summary of 132 characters at most. It then rebuilds the ordinary build in `.output/chrome-mv3`. CI does the same on every push.
3. Run the mock benchmark against the store build: unzip it somewhere, then `npx tsx eval/run.mts --mock --extension <that folder>`.
4. If the screens changed, remake the images: `npm run store:shots -- --extension <that folder>`. They go in `store/images/`.
5. Upload the zip in the [developer dashboard](https://chrome.google.com/webstore/devconsole). The first time, fill in the listing from [store/LISTING.md](../store/LISTING.md); after that, change it only if permissions or features changed.
