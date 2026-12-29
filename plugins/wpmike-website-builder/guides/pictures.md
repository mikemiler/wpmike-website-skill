# Pictures

A website without large pictures looks unfinished, except a poster (kind 7). Plan the pictures before the layout.

**How many:** 4 to 6 large ones if pictures lead, otherwise one or two good ones, each in another size.

**Two or three good real photos carry a whole website**: one very large, the same one again as a close crop (hands, material, a detail, with `object-fit` and `object-position`, only if the crop still has about 1000 px),
one as a wide band. A section without a good photo needs no substitute: large words, a price list, a customer voice or a coloured area is a finished design.

**What:** the world of this trade: rooms, material, tools, the finished work, the moment that matters to the customer. **A stranger who sees only the picture has to name the trade at first glance.** For a bicycle repair that is a bicycle, a wheel, a chain, not a bowl of washers.

**One style per website and per example.** Photos are always welcome. Everything else is of one kind: generated, rendered or drawn. If the most important motifs of this trade cannot be rendered
(see "always look modelled" below: a bicycle, a cake, a dog), draw all of them. If a rendered motif fails later, all others become drawings too, or the odd one goes.

## Where they come from, best first

1. **Photos of the user.** `material/overview-1.png` shows all of them with their names, look at good ones in full size.
   Good are bright, sharp photos with one clear motif, from about 1000 px width. Dark, blurred, tiny ones stay out, say so kindly. `website photo "material/photos/IMG 1.jpg" site/images/altbau-decke.webp` makes them small
   enough for the web (longest side 1600, another size as third value) and prints `width` and `height`. The new name says what is in the picture. If people other than the user are recognisable, ask once whether they agree.
   Never change what a photo shows.
2. **Generated pictures that look like photos**, as soon as a service is there: your own picture tool (ChatGPT), or Google Gemini (`website status`: "Gemini connected"). Then every place without a good photo gets one, in the examples too, without asking, and nothing is rendered or drawn, except in an example whose look is a drawing or only letters. See below.
3. **Rendered scenes**: this computer renders what you describe, in the colours of `tokens.css`.
4. **Drawn SVG**, if nothing else works. One thing per picture, very large, cut off at the edges like a poster, in right proportions, three colours and one line width in all of them. No collections of small tools, street scenes and houses only in kind 10, all with one outline. Where they are the trade (architect, carpenter), exact plans, sections and elevations are right.
   After a change of colours change them in the SVG files too.

Never show invented teams, customers, before and after pairs or reference projects, and never present a picture as a photo of the user, their shop or their work.

## Generated pictures

```
website image "<description in English>" site/images/hobel-und-spaene.webp --ratio 3:2 --size 2K
website image "<description>" site/images/zinken.webp --ratio 4:5 --like site/images/hobel-und-spaene.webp
```

- Up to a minute each, several at the same time are fine. `--size 2K` (about 5 US cents) for pictures wider than half of the page, without it about 3 cents. It prints the price. No quotation marks inside of the description.
- Ratios: 1:1, 2:3, 3:2, 3:4, 4:3, 4:5, 5:4, 9:16, 16:9, 21:9. Take the one of the place on the page. If the hero is cropped to a tall phone, make a second one in 4:5 with `--like`.
- `--like` takes over light, colours and film of a picture, or changes that picture as you describe ("the same picture, but the mug is gone"). Make the most important picture first, then all others with `--like` it: one photographer took them all. A photo of the user goes to Google that way: only one without people, and only after their yes.
- The description is kept in `design/pictures/<name>.txt`, change it there and run the command again for another version. For an example the letter stands in front: `b-<name>.txt`.
- In the five examples: one or two pictures each, 1K, at most ten in all. At most 40 per website, then the program stops and you ask the user.
- **In ChatGPT** describe the picture to your built-in tool in the same way. It saves a file by itself, usually the newest one below `~/.codex/generated_images/`, and cannot be told where. Take it over: `website photo "<that file>" site/images/<name>.webp 2000`, and write the description into `design/pictures/<name>.txt` yourself.
  If there is no new file, your version does not save pictures: say so, ask the user to save the picture from the chat into the folder of the website, or use the sources 3 and 4. Never pretend that a picture is there.

### Describe a photo, not an idea

"A joiner in his workshop, high quality" gives the picture everybody has seen. Decide every line, write three to six full sentences:

| Decide | Instead of |
|---|---|
| **One moment** from this trade that only insiders know: glue squeezing out of a joint, flour on the edge of a scale | a person posing with a tool |
| **Place and hour:** a brick workshop in a back yard, a November morning | "in a modern studio" |
| **One light** and where it comes from: a tall window on the left, the rest falls into shadow | bright from everywhere |
| **Lens and distance:** 50 mm, one metre away, at the height of the bench. What is sharp, what melts away | everything sharp, seen from above |
| **Material and wear:** scratched beech, dull steel, a chipped handle, a thumb print, a few crumbs. Something is slightly crooked | clean, glossy, new |
| **Colours** from `tokens.css` in words, on one or two real things: a door in dark bottle green. Name the mood of the rest: warm greys, raw wood | the brand colour as light or mist over everything |
| **Free area** where the headline stands: "the right third is a plain wall in shadow" | hoping |

End every description with what must not be there: "No text, no letters, no logos, no labels, no watermark."

- **People:** best none, their traces say enough. If somebody is needed: from behind, or cropped at the shoulders, at work, never smiling at the camera. Hands only holding one simple thing in a way you could copy. Never children, patients or customers.
- **One series, one sentence:** write light and film once ("Overcast daylight from one side, muted colours, soft contrast, fine grain, photographed on 35 mm film") and put it word for word into every description. Vary distance: one wide, two medium, two very close.
- Too smooth, glossy, orange and blue, everything glowing, blurred lights in the background: that is what people recognise as made by AI. Say "ordinary, slightly untidy, documentary".
- **Look at every picture in full size:** fingers, handles, blades, screws, letters, reflections, things that end nowhere, the right tool for the job, right size of things to each other. Would someone of this trade laugh? Then make it again, with the fault named ("the plane lies flat on the board, its blade points down"). After two failures take a simpler motif.

**Joiner, top of the home page**, `--ratio 3:2 --size 2K`:

> A hand plane rests on the edge of an old oak window frame that is clamped to a workbench, just put down in the middle of the work. Long thin shavings curl over the bench and have fallen to the floor. A small brick workshop in a back yard, ten o'clock on a November morning. The only light is overcast daylight from a tall window on the left, the back of the room falls into shadow. Photographed from one metre away at the height of the bench with a 50 mm lens: the plane and the first hand's width of the frame are sharp, the clamps and a door painted in dark bottle green behind them melt away. The beech bench is scratched and stained with glue, the old white paint on the frame is flaking, the steel of the plane is dull. The right third is only the plain wall in shadow, calm, for a headline. Muted colours, soft contrast, fine grain, documentary, 35 mm film. No people, no text, no letters, no logos, no watermark.

**Midwife, section about home visits**, `--ratio 4:5`:

> The corner of a lived-in bedroom, shortly after breakfast. A worn brown leather bag stands open on a wooden chair, a folded cotton cloth and a wooden listening horn lie on top. Beside it an unmade bed with creased linen in warm off-white, a half empty glass of water on the floor, a knitted baby blanket in dusty rose over the back of the chair, one stitch pulled. Soft morning sun comes through a thin curtain from the right and leaves one narrow stripe on the wall. Photographed standing, from two metres away, with a 35 mm lens slightly from above: the bag is sharp, the window is a little too bright. Quiet and ordinary, nothing arranged. Muted colours, soft contrast, fine grain, documentary, 35 mm film. No people, no text, no letters, no logos, no watermark.

### Honest

- A generated picture shows the world of the trade, never "our workshop", "our team", "a kitchen we built". Neither the picture nor the text beside it, its `alt` or file name says so.
- Every one that somebody could take for a real photo gets a small visible caption directly at the picture, `<figcaption>`, in the language of the website: "Bild: KI-generiert" ("Picture: made with AI"). On a hero it stands small in a corner, readable. The footer says it as well: "Einige Bilder auf dieser Website sind KI-generiert." The EU asks for this since August 2026 when a made picture could be taken for a real one (AI Act, article 50). In the examples the captions are there too.
- Rendered and drawn pictures: the footer says that pictures are illustrations. With only real photos neither is needed.

### Connected later

"I have connected Gemini" can come at any moment. Ask nothing, do not explain it again:

1. `website status` has to say "Gemini connected". If not, tell them what is missing: in the dashboard under "Material", "Echte Bilder", the green word "Verbunden" must appear.
2. Before the examples: go on, with generated pictures. While the user is choosing: leave the examples, the chosen one gets its pictures.
3. With a website: replace every rendered and drawn picture, largest first, never a photo of the user and never a drawing that is the idea of the design. New `alt`, `width`, `height`, caption and footer, look at the pages (`website shot`), delete the old pictures and scenes, then `website log "..."`.
4. Answer: how many pictures, about what they cost, where to look at them. The questions about missing photos stay open, real ones are still better.

If `website image` says that key, credit or billing is the problem, pass that on in one plain sentence, once, and go on with the sources 3 and 4.

## The shot list

If there are fewer than 4 good photos, send a list in the same message as the questions of the briefing: 4 to 6 pictures from **their** trade
and their services, possible with a phone in ten minutes, each with one plain tip. Example for a joiner, in the user's language:

> You have no photos of your work yet. These five would help most, your phone is good enough:
> 1. **Your hands planing or sanding a window frame.** Close, from the side, by daylight at the window or gate. No face needed, so nobody has to agree.
> 2. **A corner of an old window you have just finished.** Go so close that it fills the picture.
> 3. **The same kind of corner before the work.** Same distance, same side.
> 4. **Your workbench with the tools you really use.** Put away bottles, cables and packaging, leave the shavings.
> 5. **A cupboard or a door at a customer's home.** Phone held sideways, straight from the front, lamps off, curtains open. Ask the customer first.
>
> Wipe the lens, no flash, no filter. You can send them later, I start without them.

- **Never wait for photos.** Mention the list again with the finished website.
- Write one line for every missing photo into `docs/questions.md`, with its place: `- [ ] Photo: hands planing a window frame, for the top of the home page (now a generated picture: images/shavings.webp)`.
- When photos arrive: `website add`, look at them, put them where the list says, largest places first, delete the substitute with its scene or description, write a new `alt`, take the caption away, tick the line off. When no substitute is left, take the note out of the footer.

## Rendered scenes

**What makes them look like toys**, and what to do instead:

| Toy | Grown up |
|---|---|
| A whole small object in an empty room | A close-up that fills the picture and is cut off at the edges: a corner, a joint, an edge, a surface. The camera is 0.3 to 2.5 m away |
| Everything in the colours of the brand | Wood, plaster, stone, linen, steel, brass in their own muted colours. The brand colour on **one** thing, painted furniture or a bowl, in sunlight a little darker: `PRIMARY * .6` |
| Smooth, clean surfaces | `wood()`, `fbm()` in the colour, `relief()` for grain, brush marks and pores, `edges()` and `corners()` for wear and dirt |
| Even light from the front | One low, large light from the side or from behind (`SUN_SIZE` .05 to .13), dark surroundings (`SKY` about .2), deep shadows. Something outside of the picture throws part of the shadow |
| Everything sharp | `FOCUS` on the motif, `APERTURE` .005 to .012, the background melts away |

**These always look modelled, do not render them:** people, hands, animals, food and bread, plants, cushions and draped cloth, machines, cars, phones and laptops, complete tools and instruments, whole houses and rooms seen from outside like a doll's house.
Take a photo from the shot list, a close-up of the material instead (the oiled worktop instead of the loaf, the plastered wall instead of the painter), or a section with large words. If anything looks like a computer game, go closer, take things away, or drop the picture. Whole constructions of beams and boards (roof frame, carport) look good.

**Quiet company for the motifs that show the trade**, never the hero and never the only pictures: the worktop with its real material, a wall with window light, shelves with calm rows, plain jars and bowls, stacked material, one well made corner.
For the hero choose the calmest motif that still shows the trade, 1500 x 1000, with the motif in the right half if the headline stands on the left, and look at the crop on the phone.

One file per picture in `design/pictures/`. What several scenes share goes into `design/pictures/parts.glsl`, which you write yourself (`#include "parts.glsl"`, example: `website guide scene parts`). Scene and picture have the same name: `werkbank-aus-eiche.glsl` and `images/werkbank-aus-eiche.webp`. The scene belongs to the design
system: after a change of colours `website render all` makes all of them again in the new ones, in the background, one to three minutes each. The first line may say how large the picture is: `// size 1500 1000`.

```
website render design/pictures/shelf.glsl history/shots/shelf.webp 480 320 10          # first look, about ten seconds
website render design/pictures/shelf.glsl site/images/shelf.webp 1500 1000 80          # finished, one to three minutes, in the background, at most two at a time
```

The colours come from `site/tokens.css`. For an example add `--tokens drafts/a/tokens.css`.

**Start from an example and change it.** `website guide scene close-drawer` prints one:

| Example | What it is, and what it becomes with small changes |
|---|---|
| `close-wall` | Light of a window on plaster, oak shelf, one bowl in the brand colour. The calmest one, good behind words, says nothing about the trade |
| `close-timber` | Stacked boards with end grain. Bricks, slabs, books, paper, boxes: rows of the same thing, each a little different |
| `close-drawer` | Corner of a drawer with dovetails in front of painted furniture. Any joint, edge or corner of good work |
| `close-window` | Corner of a window with worn paint and a blurred garden. Views from inside, doors, frames, sills |
| `close-cupboard` | Built-in shelves, cropped. Shops, practices, offices, kitchens |
| `close-bench` | Wooden surface with shavings and the blade of a chisel. Any table top with a few small things, the front one sharp |

A scene describes shapes by distance (signed distance functions, GLSL). Lengths in metres, y is up, the camera looks from EYE to LOOK. `close-wall` is the shortest one, read it first: `map` returns the nearest shape and the number of its material, `material` its look,
`relief` (optional) a height in metres that only tilts the light and costs next to nothing.

- Colours: every `--color-...` token is there in capitals: `PRIMARY`, `ACCENT`, `DEEP`, `ON_PRIMARY`. Natural materials (wood, stone, brass) keep their own colour.
- Shapes, `c` is the centre, `h` half the size in x, y, z: `box(p, c, h)`, `rbox(p, c, h, r)` (rounded edges), `ball(p, c, r)`, `egg(p, c, h)` (stretched ball for
  knobs, handles, stones), `cyl(p, c, r, h)` (upright, h is half the height), `rod(p, a, b, r)` (from a to b), `ring(p, c, R, r)` (lying flat).
- Turned things (bottles, jars, bowls, vases, knobs): the radius depends on the height. `float R = .035 + .05 * smoothstep(-.02, .09, q.y);` then `max(abs(length(q.xz) - R) - .0025, abs(q.y - .04) - .04) * .7` is a bowl with a thin wall, without `abs` around the length it is solid. A straight bottle is `rbox` or `cyl` minus a small number for round edges.
- Tools: `cut(a, b)` takes b out of a, `min(a, b)` joins, `max(a, b)` keeps the common part, `repeat(p.x, step)` repeats along an axis.
  To turn a shape, turn the point first: `vec3 q = p - c; q.xz = turn(.5) * q.xz;` then build around zero. Angles in radians. `.xz` turns around the
  upright axis, `.xy` leans to the side, `.yz` to the front or back. If it leans the wrong way, change the sign.
- Materials: `matte(colour)`, `paint(colour)` (slightly glossy), `metal(colour)`, `lamp(light)`, or `Mat(colour, gloss 0 to 1, roughness 0 to 1, glow)`.
  Patterns: `noise(vec2)` and `fbm(vec2)` give 0 to 1, multiply the point for finer grain; `hash(number)` gives a fixed random number from 0 to 1.
- Wood: `wood(p, colour)` is solid wood with rings and pores, the fibres run along x and the cut ends show end grain. For other directions swap the axes: `p.yxz`, `p.zyx`. Give each board another place in the log: `wood(p + vec3(hash(n) * 9., 0, n * .04), colour)`.
  `grain(p)` is the same pattern as a number, for `relief`: `-.0002 * grain(p)`. Oak is about `vec3(.38, .235, .125)`, ash `vec3(.56, .41, .26)`, walnut `vec3(.16, .09, .05)`. On things smaller than a hand use half the colour contrast and no relief: `mix(colour, wood(p, colour), .5)`.
- Wear and dirt, inside `material`: `edges(p, n, .005)` is 1 at outer edges, `corners(p, n, .01)` is 1 in corners and gaps. `mix(1., .55, corners(p, n, .01))` times the colour makes any joint believable.
- `relief` for other surfaces: brush marks `.0001 * noise(p * vec3(6., 420., 420.))`, plaster `.003 * fbm(p.xy * 12.) + .0006 * fbm(p.xy * 160.)`, stone `.0006 * fbm(p * 120.)`, linen lying flat `.00025 * sin(p.x * 2600.) * sin(p.z * 2600.)`. If a surface looks like bark, the number in front is too large.
- `FOV` is the vertical angle in degrees, 25 to 30 for close-ups. The motif sits a little beside the middle, pages crop pictures.
- `FOCUS` is the distance from `EYE` that is sharp, `length(EYE - LOOK)` is a good start. `APERTURE` is about a hundredth of it, less for more sharpness. `FILM 1.` gives contrast and grain of a photo, only for pictures that fill their whole area.
- Light: `SUN_DIR` (towards the sun), `SUN` (about `vec3(2.9, 2.4, 1.8)`), `SUN_SIZE` (.012 hard sun, .13 a window), `SKY` (light of the surroundings). `EXPOSURE 1.2` makes everything brighter. `SKY` and `BACKDROP` may use the direction `d` of the view:
  brighter towards the window (`close-bench`), a blurred garden (`close-window`). A frame outside of the picture throws the shadow of a window (`close-wall`). A lamp has
  `LAMP` (about `vec3(1., .7, .35)`), `LAMP_AT` and `LAMP_SIZE`, see `sample-evening`.
- `BACKDROP vec4(r, g, b, 1)` fills the empty space. Without it, it is transparent, so a cut-open room or an object can stand on a coloured area.

**Many shapes are expensive.** From about 15 on, skip groups that are far away, with a box around the whole group: `float far = box(p, vec3(0, 1.8, .15), vec3(1.2, .2, .2)); if (far > .05) add(r, far, 1.); else { /* the group */ }`

Black areas come from a distance that is not a number (`pow` of a negative number, use `sq`), broken edges from a distance that is too large: multiply it by 0.5.
