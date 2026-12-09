# Offroad Tire & Gear Ratio Engineering Tool

- Static React 18 + Vite 5 SPA (plain JS/JSX, ESM) that compares tire sizes for 4x4/overland builds (speedometer error, RPM, gearing, clearance, regear advice). Live at overlandn.com/tires and realsystem.github.io/tires.

## Commands
- Install: `npm ci` (unverified here: no network). Dev server: `npm run dev` (port 3000, unverified).
- Test (what CI runs): `npm test` = `node --test tests/*.test.js tests/unit/*.test.js` (206 pass; ~1s; needs no `node_modules`).
- Single file: `node --test tests/tireParser.test.js`. Single test: `node --test --test-name-pattern="<name>" tests/unit/speedometer-error.test.js`.
- Validation suite (not in CI): `npm run test:validation` (currently 15 of 28 fail, see Gotchas). `npm run test:all` = both suites (15 known failures).
- Build: `npm run build` = `seo:generate` + `authority:generate` + `vite build` (unverified; the two generators alone run fine: `node scripts/generate-seo-pages.js`, `node scripts/generate-authority-pages.cjs`). App only: `npm run build:app`.
- Docker: `make quick-prod` (port 8080) / `make quick-dev` (port 3000), or `./start.sh`. All unverified; need Docker.
- Lint / typecheck: no ESLint or typecheck. CI only syntax-checks `.js`/`.cjs` (`find src scripts tests -name '*.js' | xargs -n1 node --check`); JSX is covered only by the Vite build.

## Architecture
- `src/engine/`: all calculation logic, pure JS, no React. `tireParser.js` (size strings -> dimensions) -> `tireCalculator.js` (main `calculateTireComparison`, calls `rotationalPhysics`, `regearingGuidance`, `clearanceProbability`) ; `regearEngine.js`, `advisoryEngine.js`, `upgradePath.js`, `overlandLoad.js` build on its output. `drivetrainStress.js` is the superseded stress-score system.
- `src/App.jsx`: parses form input, calls the engine, holds results state. `src/components/CalculatorForm.jsx` (input, ~1000 lines) -> `ResultsDisplay.jsx` + `components/results/*` (one component per result section).
- `src/data/`: `gearRatioRecommendations.csv` and `vehicle-configurations.csv` (loaded by the engine via Vite `?raw`), `tire-database.json`.
- `scripts/`: build-time generators for SEO landing pages and "authority" pages (`seo-data.json`, `content-templates.js`; inputs in `data/*.json`). They import the engine, so engine output changes alter generated pages.
- `public/`: static pages (`methodology/`, `research/`, `reports/`, `badges/`, `contribute/`, `embed.html`) and templates; `CNAME` = overlandn.com.
- Flow: form -> `parseTireSize` -> `calculateTireComparison` (+ regear/advisory engines) -> `results` object -> `ResultsDisplay`. Exports/imports of results: `src/utils/exportImport.js`, `forumExport.js`.

## Conventions
- `package.json` is `"type": "module"`: use `import`/`export` in `src/` and `scripts/*.js`; the one `.cjs` script uses `require`.
- Engine functions stay pure and DOM-free so `node --test` can import them. Browser-only code (e.g. `?raw` imports) must sit behind `typeof window !== 'undefined'`, as `vehicleConfigData.js` does.
- Tests use `node:test` + `node:assert`, in `tests/` (functional), `tests/unit/` (math verification), `tests/validation/` (community data). Add new unit tests to `tests/unit/` so `npm test` picks them up.
- `parseTireSize` rejects unrealistic sizes (e.g. `0/0R0`, `15x10.50R17`); keep new size inputs going through it.
- Regear guidance is deliberately forum-based ("X% of owners regear"), not an engineering score. Don't reintroduce the stress score in the UI.
- Work on a branch and open a PR to `main`; `main` auto-deploys to GitHub Pages. This repo has no commit-message rule.

## Gotchas
- `SUPPORT_URL` (optional build-time env; GitHub secret or variable, or Docker build arg) sets the footer Support button link. Unset = disabled "Coming soon" button. Never commit the URL. See docs/DEPLOYMENT.md.
- Generated and gitignored: `public/comparisons/`, `public/sitemap.xml`, `dist/`. Don't edit by hand. The authority pages under `public/methodology|research|reports/` are tracked outputs of `generate-authority-pages.cjs`; check `git status` after running it.
- In plain Node the CSV-backed data is empty (the `?raw` imports are skipped), so tests do not cover `gearRatioRecommendations.csv` or `vehicle-configurations.csv`. Check CSV edits in the browser.
- The vehicle dropdown list is hardcoded in `CalculatorForm.jsx`. `src/data/vehicle-database.csv` and `vehicle-ratios-update.js` are NOT used by the app, even though their comments say to edit the CSV. Edit `CalculatorForm.jsx`.
- `vite.config.js` uses base `/tires/` in production (GitHub Pages path). The Dockerfile sets `VITE_BASE=/` so nginx can serve from the root; the Docker build path is untested here.
- `npm run test:validation` fails 15 of 28: some tests still assert the removed DrivetrainStress score, others use reference values that look wrong (e.g. crawl speed 0.195 mph at 800 RPM). Don't "fix" engine math to satisfy them without checking the reference data first. `tests/README.md` counts (58 tests, 51 pass) are stale.
- `.deployment-info` and the root `test-regearing-guidance.js`, `manual-validation.js`, `vehicle-ratios-update.js` are scratch/legacy files, not part of the build or CI.
- Node 18 (Docker, CI matrix) and 20 (CI, Pages deploy) must both work.

## Definition of done
- `npm test` passes (206+ tests, CI also runs it on Node 18 and 20).
- `npm run build` succeeds (if you could not run it, say so).
- Engine or data changes: add/adjust a test in `tests/unit/`, and check the UI in `npm run dev` for CSV or UI changes.
- New env var, deploy or Docker change: update docs/DEPLOYMENT.md.

## GitHub Free-plan limits
This repo is public, so GitHub Actions minutes are free here. The account is on the GitHub Free plan and these limits still apply.

- **Workflows:** keep jobs lean. Use `ubuntu-latest`, add `concurrency` with `cancel-in-progress: true` and `timeout-minutes` to new jobs, and set `retention-days` (3-7) on uploaded artifacts. The account-wide cap is 20 concurrent jobs (5 macOS); extra jobs queue.
- **Files:** never commit a file over 50 MiB (GitHub warns) or 100 MiB (the push is blocked). Keep datasets, video, model weights and build output out of git; use Git LFS only if truly needed.
- **GitHub API:** 5,000 requests/hour authenticated (60 unauthenticated), search 30/min, plus secondary limits. Scripts or agents that call the API must paginate, use conditional requests, and not fan out across repos in parallel.
