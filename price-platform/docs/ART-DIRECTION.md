# Art direction — price platform public page (`/showcase`) and sign-in

Status: adopted 2026-12-01. Scope: the public page that explains the platform and the
sign-in screen. The signed-in app keeps the monochrome dashboard language the owner chose
from a reference on 2026-12-01 (grey page, flat white panels, monospace figures); this
direction shares its neutrals, figures and semantic colours so the two read as one product.

## 0. Assumptions (the brief's project fields were empty)

| Field | Assumed from the repo and project notes |
|---|---|
| Product | Central price memory for Saudi government procurement: prices from **approved** contracts, their offers and the entity's own estimate, pushed by every Tanfeeth deployment; forecasts a unit price with range, confidence and a factor-by-factor explanation. Name not decided (`NEXT_PUBLIC_BRAND_NAME`, default «منصة الأسعار»). |
| Audience | 1) the person who writes the estimated value of a tender (in Tanfeeth this is one named "entrant"; the value stays sealed until the financial opening); 2) the procurement manager / financial controller who reviews it; 3) the examination committee that opens the price file; 4) entity leadership deciding whether to adopt the platform. Arabic readers, government context, low tolerance for hype. |
| Business goal | Get entities to trust and use the estimate; get visitors to sign in. Secondary: make the method auditable to a sceptic. |
| Pages | `/showcase` (public), `/login`. |
| Brand assets | None besides the name variable and the riyal sign font. |
| Stack | Next.js 16, MUI 9 (RTL), next-intl (Arabic only), GSAP 3.15 + ScrollTrigger, `motion` inside the app. |
| Constraints | Arabic/RTL first; Latin digits in Arabic text (house rule); riyal sign U+20C1, never «ر.س»; no emoji; every string in `messages/ar.json`; never show other entities' names; no fabricated statistics. |

## 1. Product and audience

What the visitor must leave with: *this platform gives me a number I can defend.* The
estimate writer's real anxiety is not "what is the price" but "what happens when someone
asks why". A tender fails, or a committee returns the file, when the estimated value is far
from the offers. A defensible estimate is one where each step from "what was paid" to "what
I wrote" can be shown.

What makes the product different from a price list: **every number comes with its
commentary** — the deals it stands on, the adjustments made (offer→contract, time, region,
quantity), and how sure it is. That explanation is the product, not a feature of it.

Emotional target: calm authority. The page should feel like a well-edited reference book,
not a startup landing page.

## 2. Research and reference principles

Not browsed in this session. The references below come from design knowledge and are
named so that anyone can check them; no claim is made about having inspected them now.

- **Classical Arabic commentary layout (المتن والشرح / الحاشية).** Printed editions of
  scholarly texts set the main text (matn) in one block and its commentary (sharh/hashiya) in
  the margin or around it, tied by numbered marks. Principle: two voices on one page, the
  statement and its justification, visibly related but never mixed.
- **Bulaq press Naskh and the Amiri typeface.** Amiri is a revival of the Naskh used by the
  Bulaq (Amiriya) press. Principle: an Arabic face with book and official-print heritage
  carries authority without ornament.
- **Tufte's sidenote layout** (his books and the "Tufte CSS" project). The Latin counterpart of
  the hashiya: a wide main column, notes in the margin beside the line they explain.
  Principle: put the evidence next to the claim, not at the end of the page.
- **Financial Times data-visualisation practice ("Visual Vocabulary").** Principle: a chart
  type is chosen by the relationship it shows; a waterfall shows how a total is built.
- **Accounting ledgers.** Principle: ruled lines, right-aligned tabular figures, totals
  separated by a double rule.

Competitive convention (from the current page, the previous version of this site): purple
gradient, glowing orbs, a tilted "dashboard" card, an infinite price ticker, a bento grid of
icon cards, pill badges above every heading. All of these are the generic SaaS default and
say nothing specific to procurement or to Arabic.

## 3. Three directions

### A — «دفتر الأستاذ» (The Ledger) — restrained
- Idea: the platform is the government's general ledger of prices.
- Metaphor: a ruled accounting book. Philosophy: Swiss restraint, figures first.
- Atmosphere: exact, quiet, slightly cold.
- Layout: strict 12-column, tables as the main structure, double rules before totals.
- Type: Plex Sans Arabic throughout, Plex Mono figures. Colour: paper, ink, nothing else.
- Signature: the double underline under a total.
- Strength: credible, easy to build, matches the app. Weakness: forgettable; looks like any
  finance product; does not explain *why* a number is what it is.

### B — «الظرف المختوم» (The Sealed Envelope) — expressive
- Idea: the estimated value is sealed until the financial opening; the page is the act of
  opening that file.
- Metaphor: an envelope with a wax seal; scrolling breaks the seal and pulls out the sheet.
- Atmosphere: ceremony, suspense.
- Layout: full-bleed scenes, one per scroll step; a central object.
- Type: a heavy Kufi display, Plex body. Colour: kraft paper, seal red.
- Signature: the seal breaking.
- Strength: memorable, rooted in a real rule (sealing). Weakness: the theatre is about secrecy,
  while the platform's value is openness of method; red seal collides with "price rise" red;
  scroll-jacked scenes hurt reading and accessibility; risks gimmick.

### C — «المتن والشرح» (Text and Commentary) — unexpected, selected
- Idea: a price is a text that needs its commentary. The page is set like an annotated book:
  the claim in the matn column, the evidence in the hashiya beside it, joined by numbered marks.
- Metaphor: a scholarly edition with marginal glosses.
- Philosophy: nothing is asserted without its sharh next to it.
- Atmosphere: calm authority, literate, Arabic by birth (not mirrored from a Latin layout).
- Layout: manuscript grid. A wide matn column and a narrow hashiya column, separated by a
  ruled channel.
- Type: Amiri (Naskh) for display and statements; Plex Sans Arabic for reading and UI;
  Plex Mono for figures.
- Colour: warm paper and black ink; one second ink, blue, used only for the commentary voice
  (marks, glosses, links, focus).
- Graphic language: hairline rules; the double rule («جدول», the ruled frame of manuscripts)
  as the only ornament; numbered gloss marks.
- Imagery: none. The figures and the text are the image.
- Material: paper. Flat, no shadows, square corners.
- Motion: the commentary advances and the figure answers it (see §11).
- Signature elements: (1) the gloss mark `(n)` in blue that pairs a statement with its note;
  (2) the price that rebuilds itself as each gloss is read.
- Strength: specific to this product's core value (explained prices), culturally native,
  works in grayscale, needs no images. Weakness: text-heavy; depends on good copy; the
  scroll-driven figure must not become a gimmick, and must have a static fallback.

**Why C:** it can only belong to this product. A price with its commentary *is* the
platform's output, and the matn/sharh form is an Arabic convention for exactly that relation.
A and B are kept as fallbacks: A's ledger rules are reused for totals inside C.

## 4. Manifesto

1. **No number without its sharh.** Every figure on the page sits next to where it came from.
2. **The text is the interface.** Hierarchy comes from type, rules and space, not boxes.
3. **Two inks.** Black states; blue explains. Red and green mean price movement and nothing else.
4. **Paper, not glass.** Flat surfaces, hairlines, square corners. Depth comes from layout.
5. **Show the method, never invent the evidence.** Examples are labelled as examples.

## 5. Grid and spacing

- Canvas: fluid. Max content width 1200px. Outer margin `clamp(20px, 5vw, 72px)`.
- Desktop (≥1024px): 12 columns, 24px gutters. **Matn = columns 1–8 from the right**,
  **channel = column 9** (holds the vertical rule), **hashiya = columns 10–12**.
  Grid breaks are deliberate: the opening headline runs over the channel into the
  hashiya (cols 1–10) to mark the start of the book; the commitments section uses a single
  centred measure on dark ink as the one full-width "quiet" moment.
- Tablet (768–1023px): matn 8/12, hashiya 4/12, no channel column (rule sits in the gutter).
- Mobile (<768px): one column. Glosses fall *inline after the line they explain*, set as
  indented notes with a blue start rule, like footnotes.
- Spacing tokens (8px base): 4, 8, 12, 16, 24, 32, 48, 72, 112. Section padding 112 desktop /
  72 mobile. Body baseline 32px (17px × 1.9).
- Measure: body 34–42 Arabic words per line max (≈ 62ch), glosses ≈ 32ch.

## 6. Page architecture (narrative)

Beginning → worked proof → method → tools → promises → close. Rhythm: spacious → dense →
dense list → quiet index → dark statements → spacious.

### 6.1 Top bar
- Purpose: identify and offer sign-in without competing with the opening.
- Composition: one row, 64px. Brand (outlined square mark + name) at the start; section
  links in the middle in Plex 14px; «دخول المنصة» as a text button with an ink underline at
  the end. A 1px rule below. A 2px blue reading-progress line rides on that rule (shows
  position in a long page; purposeful, not decorative).
- Sticky, paper background. Mobile: brand + sign-in only.

### 6.2 Opening («قيمة تقديرية تستطيع أن تدافع عنها»)
- Purpose: name the user's problem and the product's answer in one sentence.
- Content: headline (Amiri 700); one paragraph (Plex 19px); primary action «ادخل المنصة»
  (ink block button, square), secondary «اقرأ مثالًا مشروحًا» (blue underlined link to 6.3).
- Hashiya: «في هذه الصفحة» — a numbered index of the four sections (functional navigation)
  and «لمن هذه المنصة» (two lines naming the estimate writer and the reviewer).
- Grid: headline cols 1–10 (breaks into the channel on purpose); paragraph cols 1–7;
  hashiya cols 10–12 starting at the paragraph's baseline.
- Hierarchy: headline (entry) → paragraph → actions; the index is secondary.
- Background: paper. Ends with the double rule across the full content width.
- Responsive: headline 40px on mobile; index hidden (top bar covers it).
- Transition: the double rule is the "page edge" that opens the book.

### 6.3 Worked example («مثال مشروح») — the signature
- Purpose: prove the claim with one item, step by step.
- Content (illustrative, labelled): 120 tonnes of 16 mm rebar in Riyadh.
  Matn: the question; the expected unit price in Plex Mono 96px; a range ruler
  (low / expected / high + confidence); the sentence «بدأنا مما دُفع فعلًا (1)، ثم … (5)».
  Hashiya: five glosses — (1) median paid 2,700 from 42 approved deals in 3 regions;
  (2) price kind ×0.97; (3) time ×1.06; (4) region ×1.02; (5) quantity ×0.98.
  Below, full width of the matn: the line as the estimated-value file computes it
  (120 × 2,775 = 333,000; VAT 15% = 49,950; total 382,950; reserve 10% = 38,295;
  estimate with reserve 421,245) set as a ledger with a double rule before the total,
  plus gloss (6) on sealing.
- Composition: on desktop the matn block (question + figure + ruler) is sticky while the
  glosses scroll past in the hashiya. Each gloss, when it reaches the reading line, turns
  from muted to full blue ink and the figure moves to the running value after that step.
- Hierarchy: figure (dominant) → active gloss → sentence → ruler.
- Interaction: hovering/focusing a mark highlights its gloss and vice versa.
- Responsive: mobile turns the figure into a compact sticky strip at the top of the section;
  glosses become a vertical list beneath it.
- Reduced motion: no sticking, no counting; final figure and all glosses shown.
- Transition: ends on the double-ruled total; the next section starts on paper with no rule.

### 6.4 Method («من أين تأتي الأرقام»)
- Purpose: answer the sceptic — what data, what cleaning, what is thrown out.
- Matn: an ordered list of four stations, each a short Amiri title + two Plex sentences
  (approved contracts only; Arabic + unit normalisation; link to a catalogue product, unsure
  links go to a reviewer; the model: weighted median, trend, region, quantity, shrunk toward
  the sector when evidence is thin). Large mono numerals 1–4 in the start margin of each item.
- Hashiya: «ما لا يدخل الحساب» — the actual exclusion rules (no price, lump sum, unknown unit,
  unconfirmed link, outlier / thousand-slip). This is the denser, informational section.
- No icons, no cards.

### 6.5 Tools index («ما تجده في المنصة»)
- Purpose: what the user can do after signing in, and for whom.
- Composition: a book index (فهرس) — full matn+hashiya width; each row: mono number,
  tool name (Amiri 26px), one sentence (Plex), the role it serves (hashiya column), and an
  arrow. Rows separated by hairlines; each row links to the sign-in with `next=` the tool.
- Interaction: row hover draws the hairline in ink and moves the arrow 4px.

### 6.6 Commitments («أربعة التزامات») — the quiet dark moment
- Purpose: the promises that make the numbers safe to use.
- Composition: dark ink background, a single centred measure (≈ 760px), four numbered
  statements in Amiri 34px, each with one Plex line beneath in muted paper.
- Content: approved contracts only; no other entity's name; no number without range and
  confidence; no machine suggestion counted before an analyst sees it.

### 6.7 Close (colophon)
- Purpose: resolve the page: one action, one honest note.
- Content: «ادخل المنصة بحساب جهتك», the primary button, a note that the page's numbers are
  illustrative, and a colophon line (brand · source of the data).

## 7. Typography

| Role | Face | Size (desktop / mobile) | Weight | Line height |
|---|---|---|---|---|
| Display (opening) | Amiri | 76 / 40 | 700 | 1.45 |
| Section title | Amiri | 44 / 30 | 700 | 1.5 |
| Statement (commitments, index names) | Amiri | 34 / 24, 26 / 20 | 400 | 1.6 |
| Body | IBM Plex Sans Arabic | 17–19 / 16 | 400 | 1.9 |
| Gloss | IBM Plex Sans Arabic | 14.5 / 14 | 400 (lead word 600) | 1.85 |
| Meta, labels | IBM Plex Sans Arabic | 13 | 500 | 1.6 |
| Figures | IBM Plex Mono (+ riyal font first) | 96 / 56 big, 15 table | 500 | 1.05 |

Rules: no uppercase eyebrows, no letter-spaced labels. Arabic display gets generous leading
(Naskh ascenders/descenders); never tighten Arabic tracking. Latin digits everywhere; the
riyal glyph sits after the number with a thin space. Headline breaks are set by hand where
the sentence breathes (a `<br>` only at desktop).

## 8. Colour

| Token | Hex | Use | Contrast on paper |
|---|---|---|---|
| paper | #f4f1ea | page | — |
| ink | #171612 | text, primary button, dark section | 16.0 |
| ink-2 | #3b3831 | secondary text | 10.4 |
| muted | #6b675e | meta, inactive gloss | 5.0 |
| faint | #8d887c | large figures' units, non-text marks only | 3.1 (non-text only) |
| rule | #cfc8b8 | hairlines (decorative) | — |
| gloss blue | #24439a | marks, glosses, links, focus ring, progress | 7.9 |
| rise | #a8321f | price up (cost) in data only | 5.9 |
| fall | #1f6b45 | price down (saving) in data only | 5.7 |
| on-dark text / muted / blue | #f4f1ea / #a39d90 / #9fb4ef | commitments section | 16.0 / 6.7 / 8.8 |

No gradients, no transparency effects, no glow. The app's grey (#f2f2f0) and this paper are
siblings; the app does not adopt the blue except where it marks machine or commentary text.

## 9. Imagery

None. The worked example's figure, ruler and ledger are the only "pictures" and they are
data. No product screenshots (the app needs sign-in and real data; a fake one would
misrepresent it). No illustrations, no 3D, no abstract shapes.

## 10. Components

- Buttons: square (radius 2px), ink fill + paper text; secondary = blue text with a 1px
  underline offset 4px. Hover: primary lightens to ink-2; link underline thickens to 2px.
  Focus: 2px blue outline, 3px offset. Disabled: muted text, rule border.
- Gloss mark: `(n)` in Plex Mono 13px blue, a real link to its gloss (`#gloss-n`), with
  `aria-describedby`. Active state: blue fill with paper text.
- Gloss: number in mono, a lead phrase in 600, the rest 400; inactive = muted, active = blue
  with a 2px blue start rule.
- Ruler: 1px ink baseline, ticks every 5%, the expected value as a 2px ink tick with label.
- Ledger table: right-aligned mono figures, hairline rows, double rule before the total.
- Index row: hairline top, full-row link.
- No cards anywhere on this page.

## 11. Motion

Purpose only: (a) to pair a gloss with its claim; (b) to show the figure being built.
- Worked example: ScrollTrigger per gloss, `start: top 60%`; activation 0.35 s `power2.out`;
  the figure tweens to the running value in 0.6 s `power3.out` (numbers formatted every frame).
- Ruler: the expected tick slides from the low end once, 0.9 s.
- Reading-progress line in the top bar, scrubbed.
- Nothing else moves: no entrance fades on every section, no parallax, no loops, no smooth-
  scroll hijacking.
- `prefers-reduced-motion`: everything static, final values shown.

## 12. Responsive

Tested widths: 375, 768, 1024, 1440, 1920. Reading order on mobile follows the matn, with
each gloss after its sentence. The sticky figure becomes a 64px strip. Touch targets ≥ 44px.
At 1920 the content stays at 1200px; paper fills the rest (no stretched lines).

## 13. Accessibility

WCAG 2.2 AA: contrasts above; semantic `header/main/section/ol/table/footer`; one `h1`;
section titles `h2`; gloss marks are links with visible focus; motion respects the OS
setting; no information carried by colour alone (rise/fall also carry a sign).

## 14. Anti-slop review (what was removed and why)

| Removed from the previous page | Why |
|---|---|
| Purple→cyan gradients, gradient headline, glowing orbs, grid backdrop | Default SaaS decoration; no relation to procurement or Arabic print. |
| Tilted "dashboard" card with fake chart | A fake product preview; misrepresents the app. |
| Infinite price ticker with invented movements | Invented numbers in a loop; distracting, meaningless. |
| Bento grid of icon + title + description cards | Interchangeable feature blocks; replaced by an index that says who each tool is for. |
| Pill badges above every heading, sparkle icons | Decorative eyebrows; no information. |
| Lenis smooth scroll, pinned scroll scene, word-by-word reveals on every heading | Motion without purpose; hurts reading and control. |
| Typing chat demo, toggling "approved" badge | Loops that imitate the product rather than explain it. |
| «جاهز لتقدير منافستك القادمة؟» | Generic CTA copy; replaced by a plain instruction. |

## 15. Critique and score (after rendering at 1440, 768 and 375)

Rendered in Chrome on 2026-12-01. The 375 and 768 checks ran in iframes of those widths,
because the browser window could not be resized; 1024 and 1920 were not inspected
separately.

**Fixed during review**
- Focusing a gloss mark changed the caption but not the figure (2,700 shown under
  «بعد الحاشية 4»). The figure now follows the lit gloss, whether scroll, pointer or focus lit it.
- «4 أربعة التزامات» read as "four four"; retitled «ما نلتزم به».
- Marks sat one space away from the following comma; spacing is now asymmetric.
- On tablets the hashiya was ≈200px and glosses wrapped every two words; it now takes 5/12.
- On sign-in the headline left «عنها.» orphaned; it now breaks after «قيمة تقديرية».

**Open weaknesses**
- The worked example's desktop hashiya has tall empty runs between glosses (needed so each
  gloss gets its own scroll step). It reads as calm on a large screen but as sparse at 1024.
- The opening has no visual entry besides type. That is deliberate, but a reader who only
  skims the first screen sees no number. One option: a one-line excerpt of the figure under
  the actions, if testing shows people miss the example.
- The ruler shows one example's range only; it does not explain P10/P90 to a lay reader.
- Copy is mine; it has not been read by a procurement officer. «مدخل القيمة التقديرية» and
  «ملف القيمة التقديرية» follow Tanfeeth's terms, but the client should confirm the wording.
- The tools index links to sign-in, not to a preview, so a visitor cannot see the product
  before an account exists. This is honest, but it may cost conversions.

**Score (critical, not proof):** concept 13/15 · composition 16/20 · typography 13/15 ·
identity 9/10 · storytelling 8/10 · usability 12/15 · craft 4/5 · accessibility and
responsiveness 4/5 · motion 4/5 = **83/100**.

## 16. Additions — 2026-12-01 (visuals and portal review)

**Visuals added to the public page** (all illustrative and labelled; validated with the
data-viz palette checker: colour-blind and normal-vision separation pass; ink and grey fail the
categorical "chroma" check by design, so every mark also carries shape and a text legend):
- *Evidence strip* in the worked example (replaces the ruler): 42 deals on the price line,
  contract ● / offer ○ / estimate ■, the weighted median in gloss blue and the range band. Each
  gloss moves the marks by its adjustment (kind affects offers and estimates only; time, region,
  quantity move all). Figure, caption, median and range always show the same step.
- *§2 كيف تعمل التقنية*: a technical drawing in reading order, from sources (isolated Tanfeeth
  deployments, approved contracts only, a key per entity) through the platform's four stages and
  the blue human-review step to the outputs. Notes on the
  AI's limited role and on hidden entity names. Below it, *one line on its way*: raw text →
  cleaned (concept in blue) → unit → catalogue product and code → counted.
- *Waffle* in §3: what becomes of 1,000 incoming lines (930 counted, 30 waiting for an analyst,
  40 excluded with a written reason); each square = 10 lines.
Sections are renumbered 1–5; the top bar and the opening index include the new section.

**Portal review fixes** (signed-in app): see the session notes. Highlights:
- The reserve is now 10% of the after-VAT total, the same as Tanfeeth's estimated-value file.
  The API test was changed to match.
- Charts render in their own LTR theme, so axis labels no longer collide with the axis line.
- The product chart's year labels were blanked by the library: the axis was too short for the
  font. It now uses a numeric year axis with fixed height.
- Sector areas are a light tint and their axes are labelled by year.
- Every grid column is `minmax(0, …)`, so long Arabic names no longer widen pages on phones.
- Phones can now sign out.
