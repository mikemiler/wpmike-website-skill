# One example

You make one of five examples of a website: header, first screen, the offer, one more section and the footer of the home page, finished, with real texts. Facts and prices are the same in all, everything else may differ.
The chosen one becomes the website: build it properly, but not more than this.

Read `drafts/plan.md` (your row, "In every example", "The same in all", your pictures), `docs/business.md` and `docs/decisions.md`, nothing else in the project. Use no other shell commands than `website ...`.

## Be quick

About 6 minutes, few steps. The folder `drafts/<letter>/` is there with basics that pass the check:

| File | What to do with it |
|---|---|
| `tokens.css` | Your colours, fonts, sizes, spacing, corners. All names stay, so that the user can mix the examples |
| `style.css` | Change how the basics look, write your design below them |
| `index.html` | Keep the head, skip link, header, `main` and footer, fill them |
| `favicon.svg` | Your colours, a simple sign or the first letter as a path |
| `menu.js` | Leave it |
| `draft.json` | Write it: `{"id": "a", "round": 1, "name": "...", "kind": 1, "look": "Raster", "idea": "...", "recommended": false, "reason": "..."}`. In the user's language, no design words. `name`: two or three words, `idea`: one sentence, what it looks like and why that fits, `reason`: one sentence, for whom it is right |

1. Read the card of your look: `website looks <Name>`. It decides letters, colours, shapes, pictures, top bar and prices, your kind decides what the page is and how it is used.
2. Decide the design in your head: what would a visitor tell a friend about this page? If nothing comes to mind, think again. Then write all files in one go.
3. `website shot drafts/<letter>` runs the check and makes pictures of the whole page. Look at them. Never change a page or its CSS for a picture. What stands still while scrolling is on every screen of the picture, sometimes cut double at the seam: that is right.
4. Correct everything in one go: first every fault it names, then the weakest section, then whatever could stand on the website of another business. Look once more. Answer with one sentence, no list of what you did.

## Your row of the plan

What your kind means: `website guide kinds`.
**Your row of the plan is binding**, also where something else seems nicer: the user chooses by difference.

A **signature** is a thing from this trade whose logic (division, order, way of writing numbers) arranges the most important content. It makes reading quicker. Unless your card says so, never imitate the thing itself: no paper, stamps, tick boxes, tilted cards.

## Interactive

On the first or second screen the visitor does something that helps them with exactly this business:

- **Finder:** two or three taps ("What is wrong?", "Which kind?") lead to the right offer with its price.
- **Explore:** a large drawn thing from the trade whose parts can be touched. Each says what can be done there and what it costs.
- **Before and after:** a slider over two real photos of the same work. Never with made up pictures.
- **Step by step:** what happens to the customer's thing, in steps that react to scrolling or to a tap.

Choose the question customers really call about. Every touch changes the large picture, not only a line of text. The result leads on: call, or a mail that already names the choice.
Only facts and prices from `docs/business.md`. What has no price says "ask me", never an estimate.

- Plain JavaScript in `interactive.js` next to the page (`<script src="interactive.js" defer></script>`), no libraries, nothing loaded from elsewhere, nothing stored.
- **Everything stands in the HTML**, also every answer. The script only shows, hides and marks, never adds or replaces elements: otherwise the user cannot change the texts by click. It may write calculated numbers into elements made for them, which start with a right value. Hide only below a class that the script sets on `html`, so that without it everything is a readable list.
- Real `<button type="button">` with `aria-pressed`, radio buttons or `<input type="range">`, at least 44 px, no `<form>` around them. Parts of a drawing get a button each, and react themselves too. The result stands in an `aria-live="polite"` area. Nothing works only with hover or dragging.
- It starts with a choice already made. Movement is short. On the phone the thing, the buttons and the result with its price stand together within 600 px of height.

## Design

Modern, calm, sure of itself. If the page still works for another trade, start again.

- **Scale:** the largest thing from your row is at least three times as large as what surrounds it, everything else stays clearly smaller, also the phone number. Own tokens (`--text-huge`) are fine.
- **Rhythm:** no section has the layout, width or density of the one before. At least one goes from edge to edge, at least one breaks out of its column.
- **Long German words** ("Fensterflügelreparatur") never break and never leave the window: measure the longest word of a headline, in capitals about 0.7 em per letter, and set the size so that it fits at 320 px. Shorter words beat smaller letters.
- **Movement:** one thing may move by itself or with scrolling, if it explains or delights (a line that draws itself, a lamp that goes on, a thing that turns). Never the same fade for every section. Only below `@media (prefers-reduced-motion: no-preference)`, and without the script everything is visible.
- **Precise:** few edges, and all text stands on them. No holes, no headline broken in the middle of a phrase.
- Pictures: from 600 px width, four to six if photos or pictures lead, otherwise one or two. In different sizes, cropped close (`object-position`), but no cut heads. Text on a photo only on a calm, dark area.
- **Header:** on a computer as the card says, it is part of the design. **On the phone: one row, the name and the menu button, nothing else.** The button for calling or writing stands on the first screen and is the last link inside `nav` (`<a class="btn" ...>`), so on the phone it is in the menu. Never the same button twice on the first screen of the phone.
- Missing pictures: one style in the whole example. If your row says generated: `website guide pictures`, "Generated pictures". Drawn: SVG in `images/`, one thing each, very large, right proportions, street scenes only in 10, with one outline and one set of colours. Rendered: the scenes in `design/pictures/` in your colours, small is enough now:
  `website render design/pictures/<name>.glsl drafts/<letter>/images/<name>.webp 900 600 16 --tokens drafts/<letter>/tokens.css`. Write no scenes. If there are none yet, draw. Only if your row says rendered, change one or two from `website guide scene`.
- **The usual page, in none but 5:** name left, links and a filled button right; headline left and picture right; then a list with thin lines and prices at the right end; then steps; then a dark footer with a large phone number. If yours comes out like this, it is wrong, however tidy it is.
- **Signs of a quickly made website, in none but 5:** cream with a serif, dark green or terracotta; equal cards in a row; picture and text changing sides; small capitals or a thin line above every heading;
  numbers in circles; everything centred; a quote in a box or band; three questions behind arrows; rounded boxes with shadows.
- At most two fonts. Text at least 17 px, better 18 to 20 on a computer, labels and small notes at least 15, lines up to 65 characters. **Letters that only the designer can read are the most common fault of bold pages.** Phone numbers as `tel:`, mail as `mailto:`.
- Keep the class names `.container`, `.section`, `.btn`, `.btn--secondary`. Each text is plain text in one element, the user changes it by click.

## Texts

Only facts from `docs/business.md`: no invented numbers, reviews, prices, awards, people or guarantees. Services, prices and contact as you were given them. The headline may be your own: what the customer gets, at most eight words. Below it one or two sentences: for whom, where, what is different. One clear button with what happens.
Below a price only what is included, or nothing. Short sentences, no empty phrases ("your competent partner"). No dash as a pause.

## What the check wants

- Colours: plain hex in `tokens.css`, elsewhere only `var(--color-...)`, `currentColor`, `transparent`, `color-mix()` of tokens. No `rgba()`, no `white`.
- `font-size`, `font-family`, `border-radius`, `box-shadow`, `margin`, `padding`, `gap` use tokens. `0`, `auto`, `%`, `em`, up to 3px and `clamp()` for spacing are fine.
- Text is `--color-text`, `--color-muted`, `--color-heading` on `bg` and `surface`, and `--color-on-X` on `X`, contrast at least 4.5:1. `--color-primary` and `--color-accent` are for areas, not for text on `bg`.
- Fonts: Archivo, Archivo Condensed, Instrument Sans, Jost, Beiruti, Ysabeau Office, Roboto Slab, Fraunces, Playfair Display, Lora, Space Grotesk, IBM Plex Mono (400, 700), JetBrains Mono; with a real italic Besley, Platypi, Vollkorn, Literata (only 300 and 900), Cardo (only 400); only for headlines Amatic SC (700), DM Serif Display (400).
  Inter, Manrope and Outfit stand on every second quickly made website: only in 5.
  Every other font of Google Fonts works too, stored with the website: `website font "<name or link>"` adds it and prints the value for `tokens.css`. If the user named a font or has a corporate font, use that one: `website font --own "<name>" <files from material/>`.
- Nothing from other websites, no `style` or `on...` attributes, no inline scripts, no `<form>` (a contact form comes later with the real pages, in an example a button stands there), one `h1`, title up to 60 characters, description 120 to 160, `alt`, `width` and `height` on every `<img>`, links lead to something that exists.
- Leave out links to pages that do not exist yet, also `impressum.html`.
