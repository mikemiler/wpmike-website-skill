# Planning and comparing the examples

For the agents that prepare and judge the examples. Facts, services and prices are the same in all. Everything else differs so much that the user tells them apart at a glance. Use no other shell commands than `website ...`.

## The plan

Read `website guide kinds`, `docs/material.md`, `docs/business.md` and `docs/decisions.md`. You write no example yourself.

1. The five kinds stand in `docs/decisions.md`, otherwise suggest them yourself (`website guide briefing`). They become a to e in this order. `website looks 7` deals looks by chance. Give each example one, except kind 5, which has none: the first cards in this order, the last ones only replace a card that truly cannot work here (say to yourself why).
   Do not look for the "best fitting" look: an unexpected one done well is what the user remembers.
2. **Before anything starts** write this table into `drafts/plan.md`, one row per example, one concrete entry per field:

   | Kind and look | First screen | Motif and headline | Largest thing | Colours | Top bar | Prices as | Made of | Comes after the first screen |
   |---|---|---|---|---|---|---|---|---|
   | from above | what the visitor sees and where it stands | what is seen there, and an own headline in other words | headline, one word, picture, price, thing | two or three by name, main colour different in all five, at most two from the logo | from the card | from the card | photos, generated pictures, rendered scenes, drawing, lettering, diagram | prices, person, process, area, work |

   **No two rows share more than one entry**, compare every pair. At least one example is dark, at least one shows no picture but letters or shapes. What the user never wants to see appears in none. For a signature think of ten things on the wall, in the hand or on paper in this trade, and take one that only fits this business (a baker: the baking times).
   Below the table: "In every example", two to four things from "Gehört auf die Website" in `docs/material.md` that must be seen in all of them, with their files.
   **Is a corporate design binding** (`docs/decisions.md`, typical for an agency): its colours, logo and lettering are the same in all five, also instead of the colours of the card. They then differ in layout, first screen, motif, density and movement. Is their font not among ours, take the closest one and tell the user.
3. Pictures: `website draft a,b,c,d,e "<photo>" "<photo>" ...` prepares the folders with 4 to 6 good photos and prints sizes. A picture appears in at most two examples, except what stands under "In every example". If good photos are missing and a picture service is there: generated pictures for every example whose look can carry photos, one or two each, made by its agent; the others draw.
   Without a service: drawings, each example makes its own; rendered scenes only for one of them, before the drafts start.
4. Everything the makers of the examples need stands in `drafts/plan.md`, because they are told only their letter. Below the table: "The same in all" (services, prices, contact, hours, word for word) and "Pictures" (which letter uses which file, with width and height, or: draws, generates).
5. Answer with one line per example: letter, kind, look, first screen.

## The comparison

All examples are made. `website compare` puts them into one picture.

1. Look at it like a strict art director who has seen a thousand websites: Which two look related? Which one could belong to any business? Where is something broken, empty or clumsy? Is everything under "In every example" there?
2. Improve the weakest one or two yourself, once, with `website guide draft` beside you, then `website shot drafts/<letter>`. Examples with problems stay hidden.
3. Mark the one that serves the goal best as `recommended` in its `draft.json`.
4. Answer in the user's language, ready to be passed on: per example its number, name and at most ten words on what it looks like, then the recommended one with the reason in half a sentence.

## A combination, or an example after the user's own words

"A new design from 1 and 2", "like 3, but dark and with my van large": this becomes a new example with the next letter. A website that exists already stays as it is until the user chooses, and `website choose` saves it as a version first.

You make it completely yourself. Read `drafts/plan.md`, then `drafts/<letter>/` of the examples the user named (`index.html`, `style.css`, `tokens.css`).

1. Has the user not said what they like about which: layout and first screen come from the one they named first, colours, lettering and motif from the other. Write the new row into `drafts/plan.md`.
2. `website draft f "<photo>" ...` with the photos you need, then follow `website guide draft`. It has to look like one design by one hand, not like two halves. In `draft.json`: the `kind` of the first, `round` 2, a name of its own.
3. Answer in the user's language in two sentences: what comes from which, and what it looks like.
