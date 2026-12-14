# Adding an image

Every image on the site needs a record in `src/data/images.json`. The build fails without one.

1. Ingest it (strips metadata, caps the long edge at 2400 px, writes the file under `src/assets/`, records the sha256):
   ```
   node scripts/ingest.mjs ~/path/photo.jpg jinja-group                      # a photo, saved as src/assets/photos/jinja-group.jpg
   node scripts/ingest.mjs ~/path/photo.jpg box-rear --crop 1200x1400+0+100  # optional crop (WxH+X+Y), e.g. to cut out a label
   node scripts/ingest.mjs ~/path/art.png my-art --kind illustration         # photo | illustration | screenshot | render
   ```
   The id is lowercase letters, digits and dashes.
2. Open the new entry in `src/data/images.json` and fill in:
   - `source`: where it came from (file, slide, who took it)
   - `shows`: one plain sentence
   - `faces`: `true` or `false`
   - `consent`: who agreed, e.g. `"user 2026-12-09"`; required for every image, faces or not
   - `alt`: 8-125 characters, no "photo of", no filename, no personal names (unless `"team": true`)
   - optional `caption` (place and date for proof photos), `place`, `date`
3. Use it: `<Img id="jinja-group" sizes="(min-width: 960px) 50vw, 100vw" priority />` (`priority` only on the page's hero), or `cover: "id"` in a blog post's frontmatter.
4. `pnpm build && pnpm test`.

## Consent and sources

Every image needs `consent`, and it must be a string listed in `CONSENT_SCOPE` (`src/data/proof.ts`), and `source` must match one of that string's patterns. For a new photo from somewhere new, or a new consent string, add a row there, for example:

```ts
"Name 2027-01-15": [/^~\/Desktop\/Ontum\/NewShoot\/[\w.-]+/],
```

Patterns are anchored, so write the source in `images.json` exactly as the pattern expects. Only photos appear outside `/onboardai`, `/kavach`, `/kavach/financeshield` and blog covers. An AI-drawn illustration also needs an `ai` block with prompt and output approvals.

## Images written by hand in a blog post

Pages use `<Img>`; blog posts use `cover: "id"` in the frontmatter. The one exception is an animated GIF, which sharp would flatten. Put it in `public/`, give it an entry (`kind` screenshot, `file` `public/...`), and write the tag in the post:

```html
<img src="/blog/x.gif" data-img="x" alt="<exactly the entry's alt>" width="623" height="281" loading="lazy">
```

`src` must be the entry's `file` without the `public` prefix and `alt` must equal the entry's `alt`. Markdown `![](...)` images are refused.

## When the build fails

The message starts `images.json: "<id>" on <path>:` unless noted.

| Message | Fix |
|---|---|
| `no provenance entry` | The id is not in `images.json`; run the ingest or fix the id. |
| `file <file> is missing` | The file is not in `src/assets`; re-run the ingest. |
| `kind "<k>" does not match <file>` | Photos live under `photos/`, everything else elsewhere; fix `kind` or re-ingest with the right `--kind`. |
| `a <kind> cannot appear here; only photos prove anything` | Use a photo, or move the image to an allowed page. |
| `faces must be true or false` | Set `faces`. |
| `no consent on record` | Fill in `consent`. |
| `consent "<c>" is blank, unknown, or does not cover source "<s>"` | Add or fix the `CONSENT_SCOPE` row, or fix `source`. |
| `illustration is not approved` | Add `consent` (hand-drawn) or both `ai` approvals. |
| `alt text is empty` | Write the alt text. |
| `<path>: Markdown images bypass the image gate` | Use `cover`, or a gated `<img>` (above). |
| `<path>: <img data-img="x"> src must be ...` / `alt must equal ...` | Make the tag match the entry. |

Test failures, in `pnpm test`:
- `file changed without a new entry`: the file's sha256 differs from `images.json`; re-run the ingest on the new file.
- `carries metadata`: re-ingest the file.
- `needs exactly one images.json entry`: an orphan or duplicate file; add the entry or delete the file.
- Alt rule failures: 8-125 characters, no "photo of", no filename, no personal names, illustrations start `Illustration:`.

Keep `image.layout` off in `astro.config.mjs`: it emits `style=` attributes, which the CSP forbids.

## Videos and renders

Videos (`kind: "video"`, file under `public/media/`) and renders (`kind: "render"`, `src/assets/illustrations/`) are allowed only on `/products` and `/kul`, and each needs a visible caption that says "render". Make one entry per file, AV1 `.webm` and H.264 `.mp4`, and add `sha256` (`shasum -a 256 <file>`). Strip audio (`ffmpeg -an`) and metadata (`-map_metadata -1`). Poster is a still ingested with `scripts/ingest.mjs --kind render`. Models (`kind: "model"`, `src/fx/models/*.js`) are exempt from the caption rule. Renders come from `tools/render/gen.mjs` (needs the promo-video repo at `../localbox/promo-video`, or set `PROMO_VIDEO`). Video bytes are exempt from the page budget only because `preload="none"` (or a media-gated loop) means they load on play.
