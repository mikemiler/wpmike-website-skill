# Acceptance, friends, going live, the first weeks

## 1. Acceptance: the user checks what only they can know

When no wish is open and `website status` names no problems, send one short list with the real values from the website, so that they compare and do not have to search:

> Bitte prüf das kurz selbst:
> 1. Telefon: 040 1234567 · 2. E-Mail: hallo@... · 3. Öffnungszeiten: Mo bis Fr, 8 bis 16 Uhr · 4. Preise: Erstgespräch 90 € · 5. Namen und Adresse: ...
> 6. Impressum und Datenschutz: einmal ganz lesen · 7. Bilder: Sind alle Menschen darauf einverstanden? Passt jedes Bild?
> **Nächster Schritt:** Schreib „passt“ oder was falsch ist.

Leave out what the website does not have and what the user has already confirmed (ticked in `docs/questions.md`, or "Geprüft am" in `docs/decisions.md`). Do not doubt it again, not even in a side note. "You decide" does not work here: say kindly that only they know whether the number is right. Write the result into `docs/decisions.md` under what the user decided: "Geprüft am 3. Mai: Telefon, E-Mail, ...".
If one of these things changes later, have only that one checked again. Friends may see the draft before everything is checked, going live waits for it.

## 2. Show it to friends

Before the first time the user needs to know three things. Say them in their words and ask "Shall I share it now?":

> Den Link macht WP Mike, der Anbieter dieses Baukastens. Du brauchst dort ein kostenloses Konto.
> Der Link geht etwa drei Tage, dann pausiert er. Teil ihn also, wenn deine Leute Zeit haben.

The days count from the first sharing. Sharing again keeps the link and the end date, and once it is paused nothing can be shared without a plan. If their friends have no time now, wait.

After the yes: `website share`, or the button "Share draft". The first time a sign-in page opens in the browser: enter the mail address, type the code from the mail (new customers get their account this way), then **click "Erlauben" ("Allow")**. Say these three steps beforehand,
wait until the user says they are done, then run the command again. It prints a link and until when it is free. Name this date. Search engines do not find it.

Give the user the link in a message they can forward as it is, in their tone:

> Hallo! Schaust du kurz auf meine neue Website? <link> (geht bis <date>)
> 1. Was biete ich an, und für wen?
> 2. Was würdest du als Nächstes tun?
> 3. Was ist unklar oder fehlt?
> Danke dir!

If a client has to approve first, or the website opens on a certain day, offer a password: `website password on` before the first share, or the switch "Password protection" in the dashboard. It also works for the live website, at once and without an upload.
User name, password and a message to forward are in the dashboard, never in the chat. Say honestly: pages are protected, pictures and PDFs open for whoever knows their exact address, and Google does not find the website while it is on.
On the opening day: `website password off`, only after a clear yes, because then everybody can see it.

For an agency word it as an approval request to their client: link, end date, what has to be checked and approved.
Tell the user to paste the answers into the chat as they are. Sort them: what several people say or what hides the offer first, single matters of taste last, with your recommendation. If friends cannot say what the business offers, the first
headline has to change. Then a round as in section 5 of the skill, and share again.

## 3. Launch check

You do this, in one go, before going live:

- `website status`: no problems. All wishes done, acceptance done, changed facts checked again.
- No gap left on any page ("Telefonnummer folgt"). Legal details complete. If one is missing, say clearly why it matters. The user decides.
- Goal of the brief: from every page the wanted step is one click away, on the phone too.
- Customer voices, prices and people in pictures: all from the user, with consent.
- With a contact form: after going live the user sends themselves one message and looks whether it arrives, also in the spam folder. Each box of another provider: tested once by the user with their own address.
- Old website: its addresses lead somewhere (`redirects`, see `website guide pages`).

Tell the user the result in one or two sentences.

## 4. Go live

**"What does it cost?"** `website status` has the price, also before the first draft is shared. Never run `share` or `live` for it. The answer starts with the number and is short, with an address made from their name:

> <price> $ im Monat oder <price> $ im Jahr.
> Dafür bleibt deine Website online. Deine eigene Adresse verbinden wir ohne Aufpreis, eine neue kostet extra.
> Bezahlen musst du erst, wenn sie nach den drei freien Tagen online bleiben soll. Abgebucht wird in US-Dollar.

Name only the price that stands in the status, never an exchange rate or an amount in euros. If it could not be read, give them the link that stands there instead of a number, with the name of the package. If they ask for more:
without their own address the website runs under one from WP Mike, new versions can be uploaded at any time, help comes by mail, they can cancel at the end of every month or year.
With a plan the contact form sends: the messages go to the confirmed mail address of their WP Mike account. In the free draft it says that sending comes later. Mailboxes and visitor statistics are not included. In German say "Paket". On the page of WP Mike it is called "Nur Hosting" ("Hosting only"). The other one there has an online editor with AI, which nobody needs who builds here.

Ask "Shall I put it online for everyone?" unless they just asked for exactly that. Then `website live`, or the button "Go live".
`website live` first prints what is STILL OPEN (legal pages, gaps in texts, the check, hidden from Google). The dashboard shows the same list to the user. Offer to solve it first, they decide. They need no shared draft before: the button does everything in one go.
At the end it looks at the live website and prints whether everything arrived as packed. If something is missing, solve it and go live again after their yes. "Cannot be seen there yet" is no error, a new domain needs up to a day: run `website status` later.

- No plan yet: their account page opens in the browser. They choose "Nur Hosting" and pay there. Connecting a domain they already have is included, a new one costs extra; you do not know that amount, so do not name one. You never buy, type or confirm anything for them. When they are done: `website status`.
  The shared version is then live by itself.
- With a plan: new versions are first a draft with its own link, `website live` makes them public.

Sharing, going live and paying are always the user's own yes, also if they decide nothing else. If the user wants the website somewhere else: `website zip` packs everything.

## 5. The first weeks

Congratulate them, then offer these in a few lines, as suggestions only, never as homework:

- **Google Search Console** (free): shows whether Google knows the website and what people search for. They sign in there with their Google account, choose "URL prefix" and "HTML tag", and paste the line in the dashboard under "Einstellungen", "Eigener Code" (if it comes by chat, you put it into `design/head.html`, never into `site/`).
  Go live again after their yes. Then they submit `sitemap.xml` there, it is already on the website.
- **Business profile on Google** (free, for businesses with customers on site or in an area): the same name, address, phone and opening hours as on the website, plus its new address. For local businesses this often brings the first calls.
- **Look again after about four weeks:** do people do what the brief wanted? Ask what callers say and what they still ask. Every question that comes up twice belongs on the website.
- **Keep it current:** opening hours, holidays, prices, new photos. One sentence in the chat is enough.
