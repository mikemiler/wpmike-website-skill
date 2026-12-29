# Pages, texts, search engines

## Home page

The approved plan in `website.json` says what is on the page, not how many sections it has. Five strong ones beat nine thin ones:

1. **What, for whom, where?** The `h1` says what the customer gets and names the offer, the place is in it or right below. One button, the phone number as the second way.
2. **What do I get, what does it cost?** Each service in one to three sentences, with a link to its own page. The most important one gets the space, small ones a dense list.
3. **Can I trust them?** Facts that can be proved, the person or team, real customer voices word for word with the name. They stand where they support something, not each in its own section.
4. **How does it work?** The way from the first call to the result.
5. **What if?** Real questions that are not answered above, the answer in the first sentence. Up to five stand open, more in `<details><summary>`.
6. **How do I reach them?** Phone, mail, address, opening hours, a contact form if the brief wants one (`website guide connect`; it can be seen at once and sends when the website is live with a plan). Instead of a map a link "Route planen" to `https://www.google.com/maps/search/?api=1&query=<address>`.
   Newsletter, booking, map or video of another provider: only as a box that loads after a click, see the same guide.
7. **Footer:** name, address, phone, mail, all pages, legal pages, real profiles in social networks.

New sections follow "Design" in `website guide draft`. A dark or strong colour at most every third time.

## Other pages

One page per thing people search for, not per idea. Each has an own `h1`, an own large picture, answers "what is it, for whom, how does it work, where, what does it cost (if known), how do I start", ends with the contact button
and links to related pages. At least 200 words of real content, otherwise it stays a section of the home page. Files in small letters with hyphens: `fenster-aufarbeiten.html`.

## Texts

- Texts of the user stay theirs: correct mistakes, shorten carefully, leave nothing important out.
- What the customer gets comes before how it is done. Concrete things instead of praise: "Abends ist die Wohnung wieder bewohnbar" instead of "saubere Arbeit".
- **Below a price stands what is included**, in the words of the user: "Bremsen, Schaltung und Licht einstellen, Kette ölen". If you do not know it, write nothing there, not a sentence that sounds nice ("Du weißt, was dein Rad braucht"),
  and ask: `- [ ] What is included in ...?` in `docs/questions.md`. The same counts for every line below a heading: it adds a fact, or it goes.
- Headings say something: "Neue Fenster ohne Staub im Wohnzimmer" instead of "Unsere Leistungen". Buttons say what happens: "Termin vereinbaren".
- One voice on all pages: "ich" if one person works there, "wir" for a team. The name of the owner stands where they are introduced, not as a third voice: "Wir schauen es uns an", not once "ich", once "wir" and once "Jonas kommt vorbei".
- The same step has the same words on every button: always "E-Mail schreiben", never also "Nachricht schreiben".
- Say the whole job first, then the small one: "Wir bauen ganze Treppen und erneuern einzelne Stufen", not "Wir kümmern uns auch um Teile Ihrer Treppe". Only what they really do.
- One or two sentences do not fill a section. Add real content from `docs/business.md`, or put it together with its neighbour, or make the block low and close. No small text next to a tall picture in a lot of empty space.
- No empty phrases, no dash as a pause, correct quotation marks („so“), real umlauts.

## Search engines and AI answers

Every page:

- `<title>`: "Offer in place | Name", at most 60 characters, different on every page. `description`: 120 to 160 characters, concrete, with place and benefit, different on every page.
- `og:title`, `og:description`, `og:type`, `og:image` with a relative path to the best picture, landscape. Do not write `canonical` or your own web address: they are added when the website goes live.
- One `h1`, then `h2`, `h3` without jumps. Descriptive file names and `alt` for pictures. The hero picture without `loading="lazy"` and with `fetchpriority="high"`, all others with `loading="lazy"`.

Home page, structured data as `<script type="application/ld+json">`: the fitting type (`Dentist`, `Electrician`, `Restaurant`, `HairSalon`, `HousePainter`, otherwise `LocalBusiness`; `ProfessionalService` for advice) with name, description, address, telephone, email,
`openingHoursSpecification`, `areaServed`, `sameAs`. Only what is known and also visible on the page. For the questions section also `FAQPage` with the same words, for own service pages `Service`.

AI answers quote pages that answer clearly: say in the first sentences who, what and where in complete words, name the place and the services instead of "we" and "here", put the answer directly below a question, keep numbers and facts in text and not only in pictures.
Name, address and phone are written the same way everywhere.

**Old website:** if its pages had other addresses (`material/old-website/` names them), write into `website.json` where they lead: `"redirects": { "/leistungen/": "leistungen.html", "/kontakt.html": "index.html#kontakt" }`. Links and search results keep working.

## Your own check

Read every page like a new customer and correct:

- The one message is clear in five seconds, the wanted step is easy to find, everything matches the brief.
- Everything that was visible in the chosen example (`drafts/<letter>/index.html`) is still there, or you tell the user where it went and why.
- One voice, one form of address, one name for every button, on all pages.
- All pictures have one style, and each shows this trade at first glance.
- On the phone the header is one row, name and menu button, and no button stands twice on the first screen.
- No sentence that makes the offer smaller than it is, no section with a lot of empty space around one or two sentences.
