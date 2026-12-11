# HearSay

**Current scope:** One class workspace for content review, class dictionary maintenance and JAWS preparation exports, shared with the Chrome extension. MathSay is paused; its source and tests remain in this repository, but its page and dedicated modules are excluded from website and extension releases. The legacy `/playground/` redirect is also excluded.

An authoring assistant that helps course authors make **course content**
pronounceable by screen readers — **without requiring students to edit their own
screen-reader dictionaries.**

Ships as a **web app**, **Chrome extension** (side panel), and (Safari extension
planned). Chemistry was the first curriculum; the same engine supports art history,
music theory, and other classes via per-class Supabase dictionaries.

---

## Active author workflow (JAWS-first)

Choose **Open HearSay** on the home page to start reviewing, or choose **Try a sample passage** for an offline chemistry example. **Review content** brings document import, paste, extension page capture, AI suggestions, manual term entry and browser speech previews into one queue. **Class dictionary** provides saved-entry search and staged table editing. **Export dictionary** opens the JAWS download and student import instructions. Switching views preserves your place and draft.

Choose a class at the top of the workspace. Highlight source text or choose **Type a term**, edit the reading, listen, and approve. Use **Needs review**, **Conflicts**, or **Review later** to filter suggestions, and **Go to source sentence** to find a term in context. Table edits and approved readings stay in the browser until you save. **Save** checks for intervening changes and commits the class update in one database transaction. **Refresh class checks, keep drafts** in Settings retains your wording and asks you to review approvals against the latest dictionary.

Before publishing a workspace that uses atomic saves, apply
`supabase/migrations/20261209000100_atomic_class_dictionary_save.sql` to the team
database. The function uses the project's existing table grants and row-level security.

The website and Chrome extension show the bundled demo until team sign-in. Apply
[`supabase/team-access.sql`](supabase/team-access.sql) to the team project to
require the team account for direct API reads and writes as well.

In the extension, **Pull selection** and **Pull page text** replace the passage in
Review content and show a notice if the text was truncated. The extension uses
the same workspace as the website. Browser speech is an approximation of JAWS.

Old `/lab/` and `/dictionary/` bookmarks redirect into the shared workspace. Existing AI review keys and dictionary drafts are retained. An otherwise empty review recovers a previous Lab passage when it fits; **Recover previous Lab work** exposes older passages (split into sections if needed), term drafts and queue entries without overwriting a different AI passage. Previous Lab data is kept in its original storage key. Website and extension storage remain separate.

When copying from Google Docs, use ordinary **Paste**. In Review content,
matching clipboard formatting preserves numeric scripts as characters such as
`10⁻³` and `H₂O`, and letter scripts as markers such as `x^{n}` and `v_{initial}`.
The same source
field serves manual and AI review in the website and extension. Source documents
are not changed. Fonts, tables and
equation structure are not retained in these text fields; this is not a faithful
Google Docs/JAWS rendering. **Pull from page** still captures plain text.

If formatting is already lost, a pattern such as `5.00 × 10-3` gets a warning.
Confirm the raised digits in the original document; HearSay does not infer them
from a minus sign. Recopy with formatting, or use an explicit plain-text form
such as `5.00 × 10^(-3)`. This capture aid is not a complete equation converter.

The main export is a **JAWS dictionary backup (.sbak)** that students import from the JAWS window (Utilities → Import/Export Settings → Import), merging it into their own settings. Dictionary Manager's Import does not read .sbak files. It contains only the class dictionary (`JAWS\UserRoot\settings\enu\DEFAULT.JDF`) plus the backup manifest; no other JAWS settings are included. The format was reverse-engineered from a JAWS 2026 backup and is documented in `src/core/jaws-sbak.js`. Test a file in JAWS before distributing it. The JAWS source TSV remains available as a preparation list. Other screen reader export code and paused tools remain in source but are hidden from the current author workflow.

## Why this exists (the core problem)

Screen readers (NVDA, JAWS, VoiceOver, Narrator) don't speak — they hand a
**string of text** to a text-to-speech (TTS) engine. By the time text reaches
the TTS, most "smart" markup is gone. So science notation breaks badly:

| Authored | Common TTS result |
|---|---|
| `H₂O` | "H", subscript dropped |
| `NaCl` | "nackle" |
| `5 mL` | "5 m l" (spelled) |
| `2 mol/L` | "2 mol slash L" |
| `25°C` | "25 c" / "25 degrees" with no unit |
| `Δ`, `→`, `⇌` | the letter name, or silence |
| `CuSO₄·5H₂O` | dot and subscripts mangled |

### What actually works in 2026 (verified)

- **There is no inline-SSML mechanism that all screen readers honor by default.**
  The W3C *Spoken Presentation in HTML* spec (`data-ssml` / multi-attribute) is
  still a Working Draft and is implemented by ~one experimental NVDA add-on — so
  it would *still* require user-side setup, which defeats the goal.
- **`aria-label` works but overrides braille**, so braille users get your
  phonetic hint instead of the real text. Use with care.
- **MathML is the real no-config win.** It's now natively supported in Chrome,
  Edge, Firefox, and Safari, and **NVDA 2026.1 ships MathCAT built in**, giving
  high-quality speech *and* braille (Nemeth/UEB) with zero user setup. SRE is the
  in-browser equivalent.

HearSay therefore optimizes within reality: it produces the most
broadly-supported markup, makes trade-offs explicit, and — crucially — lets a
**sighted author *hear*** how default TTS will render their content.

---

## Defaults to YOUR course dictionary

HearSay bundles your NVDA speech dictionary (the `.dic` from the CHEM 113
add-on) and **defaults spoken output to it**, so previews and accessible-text
fixes match exactly what students hear today ("jools", "killuh jools per mol",
"T of 2", "H two to O two", "moh lurr"). Re-bundle after editing the `.dic`:

```bash
npm run build:dict   # regenerates src/core/dictionary-data.js from the .dic
```

Important nuance: the dictionary controls **plain-text/aria-label** delivery.
**MathML** is read by NVDA's math engine (MathCAT), which largely bypasses the
speech dictionary — you gain navigation + braille but the exact words are chosen
by the reader. That's why equations offer both a MathML output and a
dictionary-worded accessible-text alternative.

## Hosted AI Dictionary Assistant (ASU CreateAI)

On the published GitHub Pages workspace, use **Team sign-in** beside the AI action to
enable **Get AI suggestions** once the Supabase function is deployed. The
function verifies the team session, forwards the selected or pasted text and
relevant class readings to ASU CreateAI, and returns suggestions. It does not
store the passage or write dictionary entries. Drafts remain in the browser,
and authors approve and save suggestions as usual. Local course examples are
available through the local helper.

Deploy the function to the team Supabase project configured in
`src/supabase/team-config.js`. In the project's **Edge Function Secrets**,
set `CREATEAI_SERVICE_TOKEN` and `CREATEAI_BASE_URL` to the ASU service token
and the matching ASU API address ending in `/v1`. Set `CREATEAI_MODEL` if the
project uses a specific model. The default is `defaults`. Then, from an
authenticated Supabase CLI in the project root, run:

```bash
supabase functions deploy hearsay-ai --remote=fccwobrsfjmnqjwflqev --use-api
```

Publish the website through the existing GitHub Pages workflow. After signing in
on the published workspace, check **Settings → AI connection** and try a short
passage. Hosted ASU requests have a 125-second deadline. If a long analysis
times out, the workspace keeps the full text and previous suggestions so you can
retry with a shorter highlighted passage.

## Local AI Dictionary Assistant (ASU CreateAI)

The local website and Chrome extension analyze pasted or locally extracted
document text through the local helper.

1. Copy `createai/config.example.json` to `createai/config.local.json` and enter
   your approved ASU service token in `serviceToken`. The local file is gitignored;
   never put the token in browser code or commit it. Current release builders do
   not package the `createai/` or `tools/` directories.
2. Set `baseUrl` to your token's ASU environment. Production starts with
   `https://api-main.aiml.asu.edu/v1`. Keep `model: "defaults"` to use the project's
   configured model. The model must support JSON Schema structured responses.
3. Run `npm run test:createai` to check connectivity.
4. Run `npm run serve` (restart it after updating the server code), then open
   `http://localhost:8123/workspace/`. AI analysis is enabled when the helper is
   configured; manual review stays available without AI. The server binds to loopback only.
5. Choose your class, import a document or paste text, and select **Get AI suggestions**
   (for an imported file, **Get AI suggestions for this document**). This sends all extracted/pasted text to
   ASU in one request. No shared dictionary changes occur during
   analysis. The passage, edits and decisions are saved in this browser, separately
   for each project and class. **Clear content and review** removes the local review draft.
6. Review one suggestion at a time, or choose **All suggestions**. Listen to the
   original and proposed readings, edit wording inline, then **Approve and next**,
   **Skip**, or **Review later**. Approval stages a change without saving it.
   Existing identical rules are marked **Already covered**; replacements require
   an explicit checkbox. Editing an approved term requires approving it again.
   Relevant saved readings are supplied to ASU and preserved by default. Enable
   **Suggest alternatives for terms already saved in this class** before scanning
   only when you want to reconsider them. A different conventional phrasing is
   not sufficient reason to replace an instructor's wording.
7. Review the shared additions/replacements/removals summary, then **Save changes to class dictionary**. One
   confirmation saves the batch with one Undo entry. A pre-save comparison detects
   dictionary changes since analysis. The database rechecks the same snapshot
   inside the save transaction. **Refresh class checks** keeps draft wording
   and asks you to review approvals against the latest dictionary.
8. Listen to the same passage in the integrated preview, or open **Class dictionary**
   to maintain entries. Views share the current class and keep the passage, queue
   and drafts mounted. No passage handoff is needed.

### Import a Word document or PDF for analysis

In **Review content → Course content → Import a Word or PDF file**, choose
a `.docx` or `.pdf` file up to 100 MB. For Google Docs, download **Microsoft Word
(.docx)**; this is the preferred input. The older `.doc` format is not supported.

Extraction runs locally in the browser, including the extension. File bytes,
embedded images, drawings and page screenshots are never submitted to ASU.
Selecting a file loads the complete extracted text into the browser draft. Review
the extraction and warnings, then choose **Get AI suggestions** for the entire
text, or **Analyze part of the document** to select Word headings or PDF pages.
The workspace records which sections were analyzed, retains previous decisions
when analyzing a section, and lets you retry that section. Images and equations
in images are excluded.

HearSay's local bound is 500,000 extracted or pasted characters. PDFs are limited to 200 pages.
The selected model must also fit the text, instructions, examples and response
within its token limits. A model input-limit error preserves the complete text
and previous review; HearSay does not silently truncate or retry just the opening
section. Analysis allows up to 300 distinct suggestions and warns when that
response limit is reached. Incomplete model responses are rejected rather than
presented as complete results. AI review can still miss terms throughout a document.

DOCX extraction represents run superscripts as `^{...}`, subscripts as `_{...}`,
headings with `#`, and table rows/cells with line breaks/tabs. Common native Word
fractions, numeric powers, roots and subscripts are linearized for review. Other
equations are explicitly marked as omitted; they are never flattened silently.
Main body text only is included: headers, footers, footnotes and comments are
excluded. This is structured text for analysis, not a full Word renderer or
verified JAWS reading. Images are excluded even when they contain an equation.

PDF support extracts selectable text only, with page labels and warnings for
empty pages. It does not infer superscripts from glyph positions, perform OCR,
or guarantee mathematical formatting, table structure or reading order. Scanned
image-only PDFs fail with an explanation instead of reporting a successful scan.
Prefer DOCX whenever it is available. PDF.js, its worker, fonts and CMaps are
bundled locally; extraction does not use a remote document conversion service.

Suggestions require exact source evidence. Unsupported proposals are counted and
discarded. Ambiguous notation and complete equations require instructor or
structural review. An analysis can miss terms. Conflict checks are advisory and
include NVDA-derived behavior; browser speech and passing checks do not verify
JAWS pronunciation. Test accepted rules in JAWS before distributing them.

Only one analysis runs at a time. Cancel stops the browser waiting; an ASU request
already submitted may still finish and consume project usage. The local API
checks same-origin requests and never returns the service token. Do not expose
this development server as a public backend; shared deployment needs user
authentication and usage controls.

### AI review in the Chrome extension

On the built-in HearSay project, use **Team sign-in** beside **Get AI suggestions**
in the side panel. The extension has its own sign-in and drafts. Hosted AI uses
the same Supabase function as the website. The deployed function must allow
extension origins for hosted AI to work in the side panel.

With the HearSay side panel open, highlight text on the active webpage and choose
**Pull selection** to replace the current passage. You can switch tabs and keep
using the side panel. Chrome’s **On all sites** setting enables capture across tabs.
**Pull page text** captures
visible top-level page text. If Google Docs doesn’t expose your highlight to the
browser, copy and paste it into Review content.

#### Custom projects using the local helper

The extension uses the same inline review, batch approval, save, Undo, and
per-class browser drafts. It never contains the ASU service token.

1. Run `npm run pack:extension` and load or reload `dist/hearsay-chrome-extension`
   at `chrome://extensions`. Keep using the same folder so its unpacked ID remains
   consistent. The downloadable zip contains the same extension files.
2. Copy the extension ID from Chrome (also shown under **Settings → AI connection**).
   Add `"allowedExtensionIds": ["YOUR_EXTENSION_ID"]` to the
   existing `createai/config.local.json`, alongside the service token settings.
   Only explicitly authorized extension origins can use the local helper.
3. Start `npm run serve` on its default port 8123. In the side panel, open
   **Settings → AI connection → Check helper connection**. The extension connects to the
   fixed loopback address `http://127.0.0.1:8123`; custom ports are not supported
   by this first extension integration.
4. In **Review content**, use **Pull from page**, document import or paste. Analyze
   and review in that same view, then save from the shared header. **Class dictionary**
   maintains entries and prepares exports without remounting the content review.

Saved Supabase connection settings are reused within the extension. An authorized
extension can also obtain the local server's URL and anon key automatically;
server-only Supabase keys are excluded. Website and extension drafts and storage
are separate. Changing extension IDs does not migrate the old extension's data.

When the helper is unavailable or the extension ID is not authorized, the AI
panel explains the setup and disables analysis. Ordinary dictionary editing,
speech preview, export, page capture, and Lab remain available. Each computer
currently needs its own helper; distributing the extension does not distribute
the service token or provide a shared backend.

### Course examples for AI context

Place Word `.docx` course examples in `examples/`. `npm run serve` builds a local
text index before starting the helper. You can also run `npm run build:ai-examples`
after changing the examples. The builder reports unreadable files and continues
with valid documents; input Word files are never modified.

These are examples for learning the scanning task: what kinds of names, acronyms,
variables, units and notation to notice in course writing. They do not define a
dictionary, required vocabulary or pronunciations for new passages. For each
passage, the helper selects up to four relevant excerpts (at most 2,800 text
characters) and sends them to ASU as labeled scanning examples. This is in-context
guidance; model weights are not fine-tuned. The interface discloses this, and
**Analysis details** lists the example documents consulted. Handwritten mappings
in `supabase/functions/_shared/createai-style.mjs` demonstrate possible speech-engine wording, without
requiring every class to adopt it. Terms found only in examples cannot pass the
source validation check and are never automatically added to a dictionary.

Pronunciation reviews (including uncertain personal names and diacritics) remain
editable: enter or revise spoken wording, listen, approve, and save with the batch.
An empty AI pronunciation does not remove these controls. Complete equations and
connected structural formulas use a separate structural-review state. Old saved
review drafts are reclassified on opening, so name reviews gain the controls
without requiring another ASU scan.

Scientific notation instructions preserve exponent structure, negative exponents
and significant trailing zeros. For example, in a concentration context,
`5.00 × 10⁻³ M` can use the reusable literal entry `× 10⁻³` → "times ten to the
power of negative three", with `M` kept as its separate class entry. This avoids
separate entries for every coefficient. AI instructions prefer these reusable
phrases; existing complete-value suggestions offer **Use reusable entry** to
switch without another scan. Duplicate phrases already in the review are reused.
The literal entry covers this exponent and spelling only; it is not a universal
exponent parser or verified JAWS pattern rule. Confirm actual matching on the
original document in JAWS. No regex capture/replacement support is assumed.
The scan checks common explicit powers and subscripts for likely listening
problems. Examples include `10⁻⁴` as “ten to the negative four”, `x²` as “x
squared”, `T₂` as “T sub two”, and `H₂O` as “H two O”. It checks Unicode scripts
and imported Word markers such as `x^{n}` and `T_{2}`. To save a literal reading,
choose **Add a class dictionary entry for this exact expression**, then approve
and save with the batch. Test the entry in JAWS on the original material.
Ambiguous or flattened notation such as `10-4` and complex equations require
source review. Atomic units remain separate class pronunciation entries.

Extraction preserves Word run subscripts/superscripts with explicit script
markers. Structured Word equations and figures are marked as omitted; these
references do not establish equation accessibility or pronunciation correctness.
Deleted tracked text and external linked resources are not included. Images are
not OCR-scanned. The generated `createai/examples.local.json` is gitignored.
Neither raw examples nor their index are included in website/extension builds,
and the development server blocks direct browser access to them. The extension
uses references through its authorized local helper, without bundling documents.

## Supabase (cloud dictionary)

HearSay stores pronunciation rules in Supabase so authors can pick a **class**,
reload rules, add pronunciations, and **Rebuild combined** without redeploying
the app.

**Dictionary Builder integration (Phase 1):** The [Dictionary Builder](https://github.com/jordan77-lang/screenreader)
saves class terms to Supabase **`entries`** (`text` → pattern, `substitution` →
spoken). HearSay loads **`entries` first** when you reload a class. Legacy
**`dictionary_rules`** rows (from the in-app add form or `npm run push:dict`) merge
on top. CHEM classes (`chem113`, …) still merge on the bundled `.dic` base;
other class slugs use Supabase rows only.

**Active site pages:** [Class workspace](workspace/) · [Home](index.html). Old Dictionary and Lab links redirect into the workspace.

The retained `/playground/` source redirects to MathSay; neither route is published while paused. Connect once per browser — legacy
[external Builder](https://jordan77-lang.github.io/screenreader/dictionary-builder.html)
credentials (`screenReaderBackendUrl` / `screenReaderBackendAnonKey`) migrate to HearSay automatically.

**Who connects:** Authors click **☁ Connect** — in the top nav on any page, or
in the cloud panel on Lab and Dictionary — and enter the project URL and
**anon key** (shared privately with your team — do not commit it or publish it
in a public repo). After connect, the app lists classes and loads rules for the
selected class.

**Setup (one time, your team project):**

1. Copy `supabase/config.example.json` → `supabase/config.local.json` and fill in
   project URL and anon key (local dev only; gitignored).
2. In the [Supabase SQL editor](https://supabase.com/dashboard), run:
   - **`supabase/setup-dictionary-rules.sql`** if the project already has
     `public.classes` (common for HearSay).
   - **`supabase/schema.sql`** for a fresh project using `courses` / `course_id`.
3. Add your **service role key** to `config.local.json` for CLI tools only.
   Never put the service role key in the browser or extension.
4. Seed rules from the bundled dictionary:

```bash
npm run push:dict
```

**Day-to-day:**

| Command | What it does |
|---|---|
| `npm run push:dict` | Upload `.dic` → Supabase (service role) |
| `npm run pull:dict` | Download Supabase → `.dic` + rebuild bundled JS |
| `npm run sync:dict` | Rebuild combined `all` dictionary (service role) |
| `npm run serve` | Local dev at `http://localhost:8123/` |

**Local dev:** The local server reads `supabase/config.local.json` and provides
only URL + anon key through a same-origin local endpoint; the private file and
service role key are never served. Restart the server after updating it. Loaded
connection details are remembered in this browser. Public deployment config is
resolved consistently from Home, Lab and Dictionary. Once saved, the button reads
**Connection settings**, and **Done** closes settings without reconnecting.
Storage is separate for each browser profile and origin: use one consistent
address (for example, `http://localhost:8123/`). Private browsing, cleared site
data, another port, `127.0.0.1`, and the published site have separate storage.
The **Chrome extension zip** does not
include that file — extension users use **☁ Connect** (credentials in
`localStorage`).

**Row Level Security (team authoring):** Policies in the SQL files allow the
**anon** role to read and write all `dictionary_rules` rows, including
`class_slug` / `course_id` **`all`**, so **Rebuild combined** works from the
browser. This assumes the anon key is **team-private**, not embedded in a public
site. Stricter policies (writes on class rows only, no browser rebuild of
`all`) are documented in comments in `setup-dictionary-rules.sql`.

**Bundled dictionary today:** The app still ships a large offline `.dic` (CHEM
curriculum) and merges class rules on top when Supabase loads. A future
**sign-in-first** mode (no class dictionary until ☁ Connect; demo sample only
on the load screen) is planned for multi-department use — see *Roadmap* below.

## Paused: MathSay (Canvas equations)

Retained for future work and excluded from current releases. MathSay builds LaTeX equations with live MathML preview, dictionary vs factory speech columns, and Canvas export (stacked MathML, dual notation for word fractions, accessible text). Use for quiz stems and fractions — not whole equations in the dictionary CSV.

## What the tool does

1. **Detects** risky chemistry tokens with source offsets: formulae (incl.
   parentheses, charges, hydrates, unicode subscripts), units, compound units,
   state symbols `(aq)`, Greek letters, and reaction operators.
2. **Explains** the risk and the intended pronunciation.
3. **Proposes copy-paste fixes**, best-first, each with support notes + caveats:
   - **MathML** (best; speech + braille, no user setup)
   - **Visually-hidden spoken text** (keeps the visual; works everywhere incl. braille)
   - **`aria-label`** (widely supported, but warns about the braille trade-off)
4. **Hear original vs. fixed** using the Web Speech API, so authors can verify.

---

## Project layout

```
manifest.json            Chrome extension (MV3) manifest
mathsay/                 Paused MathSay source (excluded from releases)
playground/              Paused legacy redirect (excluded from releases)
workspace/               Active authoring workspace on the website
lab/ and dictionary/     Redirects for older bookmarks
src/                     Shared app code, speech engine, and Supabase client
tools/                   build-dictionary, build-pages, pack-extension, serve, Supabase CLI
test/                    Node test suite; test/fixtures/ sample Supabase export CSV
docs/chatgpt-dictionary-project/  Instructor ChatGPT project files (optional)
examples/                Local course examples for the AI helper
local/jaws-backups/      Local JAWS backup files (gitignored)
```

The engine has **no npm dependencies** and runs unchanged in the extension,
Lab, Dictionary, extension side panel, and Node tests.

`npm run build:doc` regenerates `test-document/index.html` locally (gitignored)
for manual screen-reader listening checks.

---

## Deploy to GitHub Pages

Live site (after first deploy): **https://jordan77-lang.github.io/Hearsay/**

### One-time GitHub setup

1. Push this repo to [github.com/jordan77-lang/Hearsay](https://github.com/jordan77-lang/Hearsay).
2. In the repo: **Settings → Pages → Build and deployment → Source** → **GitHub Actions**.
3. *(Optional)* To bake Supabase URL + anon key into the deployed site (only if
   you accept exposing the anon key on a public URL — usually **skip this** when
   the key is team-private and authors use **☁ Connect** instead):
   - **Settings → Secrets and variables → Actions**
   - Variable `HEARSAY_SUPABASE_URL`, secret `HEARSAY_SUPABASE_ANON_KEY`
   - Optional `HEARSAY_COURSE_ID` (default class slug)

Every push to `main` runs tests, builds the site (`npm run build:pages`), packs the Chrome extension zip, and deploys.

### Build locally

```bash
npm run build:pages
# output in _site/ — same folder GitHub Pages publishes
```

---

## Try it

**Live (GitHub Pages):** https://jordan77-lang.github.io/Hearsay/

### Local dev

```bash
npm run serve
```

Open `http://localhost:8123/` for the landing page or `/workspace/` for the shared class workspace. Old `/lab/` and `/dictionary/` links redirect there. Retained MathSay source is available locally for future work, but is not part of the active release.

### Web app

Use **Review content** to import, analyze and preview speech, and **Class dictionary** to maintain entries and prepare JAWS source.

### Chrome extension

Requires **Chrome 116+** (Manifest V3 side panel).

Download **`download/hearsay-chrome-extension.zip`** from the site (or run `npm run pack:extension` locally).

1. Extract the zip to a folder you will keep (must contain `manifest.json` at the top level).
2. Open `chrome://extensions` → **Developer mode** → **Load unpacked** → select that extracted folder (not the .zip).
3. Pin HearSay and open the **side panel** from the toolbar icon.
4. **☁ Connect** once (Supabase URL + anon key — stored in the extension).
5. Side panel: the same **Review content** and **Class dictionary** workspace as the website. One class selector, passage, review queue, combined save and Undo are shared across views.

**Pull selection** reads highlighted text on the active webpage.

After you change extension files locally, run `npm run pack:extension` again and
reload the same unpacked folder at `chrome://extensions` to keep its identity and drafts.
The side panel checks the published release version when it opens. It offers
**Download update** if a newer ZIP is available. GitHub Pages publishes the
version file and ZIP in the same build.

#### Chrome extension release rule

1. Set the same release version in `manifest.json`, `package.json`, and
   `package-lock.json`. Release tags use `v<version>`.
2. Run `npm run pack:extension` and `npm run check:extension`.
3. Commit the updated ZIP with the source. GitHub Actions checks the committed
   ZIP against its sources before deploying. Run `npm run setup:hooks` once per
   checkout to enable the same check before a local Git push.

### Tests

```bash
npm test
```

---

## Honest limitations

- The Web Speech preview approximates default TTS; it is **not** a substitute for
  testing with a real screen reader (NVDA + a few voices is the gold standard).
- "Pull selection from page" reads text only; it does not yet write fixes back
  into web editors. Inline auto-fixing of CMS/editor DOM is the next milestone.
- Per-class dictionaries via Supabase; bundled CHEM dictionary still loads offline today.
- Sign-in-first + demo-only mode (no full dictionary until ☁ Connect) not implemented yet.
- Google Docs/Workspace is intentionally **not** the first surface: Docs largely
  prevents injecting ARIA/MathML, so it's better as a *flagging* surface later.

---

## Roadmap

- **Sign-in-first dictionary:** Require ☁ Connect before loading class rules;
  list classes from Supabase after connect; optional demo sample on first visit
  without shipping the full CHEM bundled dictionary to other departments.
- **Multi-tenant docs:** Step-by-step Supabase setup for other teams (separate
  projects) once sign-in-first behavior is implemented and verified.
- Inline apply-fix into common web editors (contenteditable, Quill, ProseMirror).
- Math support via Speech Rule Engine + MathML.
- Optional `data-ssml` emission for platforms the author controls.
- Configurable lexicon / institution glossaries.
- Real-screen-reader test matrix (NVDA, JAWS, VoiceOver) for each fix type.
