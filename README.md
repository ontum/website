# ontum-website

Static Astro site for ontum.co (English only, canonical https://www.ontum.co). Plan: `../ONTUM-WEBSITE-PLAN.md`.

- Brand comes from `@ontum/ui` (`link:./ontum-ui`, build it first: `pnpm --dir ontum-ui install && pnpm --dir ontum-ui build`). It is rendered at build time by `@astrojs/react`; there are no `client:*` directives and no first-party JS.
- Site CSS (`src/styles/site.css`) is layout only, on `var(--ontum-*)` tokens. No colour literals, no `.ot-*` selectors (enforced by `pnpm test`).
- Copy lives in `src/content/pages/<page>.md` (schema in `src/content.config.ts`); org facts and nav in `src/data/site.ts`. Nav links to pages not yet in `built` are hidden.
- `pnpm build` deletes `dist/_astro/client.*.js`: `@astrojs/react` emits that hydration runtime even with no `client:*` directive, nothing references it, and shipping it would break the 0-JS claim. `pnpm test` fails if any page contains hydration markers, so the `rm` cannot hide a real island.
- Env: `PUBLIC_PLAUSIBLE_DOMAIN` adds the Plausible tag (production only); `PUBLIC_NOINDEX=1` adds `noindex` (staging).

```sh
pnpm install
pnpm dev            # dev server
pnpm build          # dist/
pnpm preview
pnpm check          # astro check
pnpm test           # node:test, needs a build first
pnpm gate           # headless Chrome: 375 + 1280 px, axe, fonts, 0 third-party requests; screenshots in gate-out/
```
