# fuori-webapp

The [Fuori Limited](https://www.fuori.co.uk/) website: a small static site served by Firebase Hosting (project `fuoriapp`).

## Layout

| Path                    | What                                                                                                                          |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `public/`               | The site's source: `index.html`, `privacy.html`, `404.html`, `styles.css`, favicon, social image, `robots.txt`, `sitemap.xml` |
| `src/`                  | The scripts, in TypeScript: `winter.ts`, `theme-toggle.ts`, `put-it-back.ts`                                                  |
| `scripts/build.ts`      | Builds `public/` and `src/` into `dist/`, which is what gets deployed                                                         |
| `assets/og-image.svg`   | Source for `public/og-image.png` (the social preview image)                                                                   |
| `firebase.json`         | Hosting config: security and cache headers, emulator port                                                                     |
| `scripts/smoke-test.sh` | Checks status codes and headers against a URL                                                                                 |
| `lighthouserc.json`     | Lighthouse CI score thresholds                                                                                                |

`npm run build` copies `public/` to `dist/` (git-ignored), compiles the scripts in `src/` and minifies them and the CSS with esbuild under
content-hashed names such as `styles.ABCD1234.css`, and points the HTML at them. The HTML links the scripts as `.js`, and each is built
from the `.ts` of the same name. esbuild strips the types without checking them: `npm run typecheck` does that. Firebase serves `dist/`, so
run the build before `firebase deploy`. Edit files in `public/` and `src/`, never in `dist/`.

## Prerequisites

- Node.js, version in `.nvmrc` (`nvm use`)
- [Firebase CLI](https://firebase.google.com/docs/cli) for `npm start` (`brew install firebase-cli`)
- `rsvg-convert` for `npm run og-image` (`brew install librsvg`)

Then `npm ci`.

## Scripts

| Command             | What it does                                                                                                                                         |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm start`         | Builds, then serves the site with the Firebase Hosting emulator at http://localhost:5050, applying the headers and 404 handling from `firebase.json` |
| `npm run dev`       | Like `npm start`, but rebuilds when you change a file in `public/` or `src/`. Refresh the browser to see it                                          |
| `npm run build`     | Builds the site into `dist/`                                                                                                                         |
| `npm run smoke`     | Runs the smoke test against the emulator (start it first)                                                                                            |
| `npm run typecheck` | Type-checks `src/`, `test/` and `scripts/` with `tsc`, which writes nothing                                                                          |
| `npm run lint`      | Biome check with fixes. `npm run lint:ci` checks without fixing                                                                                      |
| `npm test`          | Runs the unit tests in `test/` with Vitest and happy-dom, with coverage in the terminal and at `coverage/index.html`                                 |
| `npm run og-image`  | Regenerates `public/og-image.png` from `assets/og-image.svg`                                                                                         |

## CI/CD

| Workflow                               | When                                                | What                                                                                                                      |
| -------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `PR checks` (`fuori-review.yml`)       | Every PR                                            | Biome lint and unit tests. For branches in this repo: deploys a Firebase preview channel, then runs Lighthouse against it |
| `PR lint` (`pr-lint.yml`)              | PR opened, edited or reopened                       | Checks the PR title follows [Conventional Commits](https://www.conventionalcommits.org/)                                  |
| `Fuori main` (`fuori-main.yml`)        | Push to `main` that changes site files, or manually | Deploys live, then smoke tests `https://fuoriapp.web.app`                                                                 |
| `Daily site check` (`fuori-daily.yml`) | 06:17 UTC daily, or manually                        | Smoke tests `https://www.fuori.co.uk` to catch domain, DNS and certificate problems                                       |

Lighthouse fails the PR if performance, best practices or SEO score below 0.9, or accessibility below 0.95. The `is-crawlable` and
`canonical` audits are skipped because preview channels are `noindex` and the canonical URL points at `www.fuori.co.uk`.

PRs are squash-merged, so the PR title becomes the commit message on `main`. Renovate keeps dependencies and pinned actions up to date.

## Things to know before changing the page

- **Content Security Policy.** `firebase.json` sends `default-src 'self'`, so the page can only load files from its own origin. The one
  exception is Cloudflare Web Analytics: `script-src` allows `static.cloudflareinsights.com` and `connect-src` allows
  `cloudflareinsights.com`. Other external fonts, analytics, CDNs and inline `<script>`/`style=""` will be blocked until the policy is
  updated. The JSON-LD block in `index.html` is fine because it is data, not executed script.
- **Smoke test.** `scripts/smoke-test.sh` checks for specific headers and paths. It reads the hashed CSS and JS names from the pages, so
  if you add, rename or remove one of them, update `ASSETS` in `scripts/build.ts` and the list in the script. If you change headers in
  `firebase.json`, update the script to match, or the deploy check will fail.
- **Caching.** Pages are `no-cache`, so browsers check for a new version on every visit. CSS and JS have content-hashed names and are
  cached for a year as `immutable`: a change gives the file a new name, so visitors never see a stale one. SVG and PNG keep fixed names
  and are cached for a day, so a changed favicon or social image can take that long to show.
- **Canonical URL.** `index.html`, `privacy.html`, `sitemap.xml`, `robots.txt` and the social image all use `https://www.fuori.co.uk/`.
- **Clean URLs.** `firebase.json` sets `cleanUrls`, so `privacy.html` is served at `/privacy`. Link to pages without the `.html`.
- **Privacy notice.** `privacy.html` says the site sets no cookies and loads nothing from other sites except Cloudflare Web Analytics,
  which it describes. If you add more analytics, embeds, forms or anything else that collects data, update the notice (and its "Updated"
  date), and add a cookie banner if it sets non-essential cookies.
- **Design.** All pages are styled as dictionary entries: the headword hangs in the margin and the rest of the entry is indented to
  line up with its "u". Colours are CSS custom properties at the top of `styles.css`: charcoal `#263238` ink on `#eceff1` in light mode,
  `#eceff1` on `#101619` in dark mode. All text colours pass WCAG AA in both. Check contrast if you change them.
