# Briefing

First agree on what the website is for, then design. The result is a short brief the user has approved: facts, goal, look, pages and the one message of each page. It should take the user a few minutes.

## 1. Material first

If nothing is there yet, the user drops everything into "Material" in the dashboard: photos, logo, texts, flyers, price lists, notes, whole folders, no matter how messy. That is better than the chat, because everything in the chat fills up this conversation. If they have very little, the chat is fine.

- Files and folders with a path: `website add "<path>" "<path>" ...`. It sorts, unpacks and converts. The originals stay where they are.
- Pictures or documents you only see in the chat, without a path: use what you see, and ask the user to drop the same files into "Material" in the dashboard, because you need the real files for the website.
- Text typed or pasted into the chat: save it word for word in `material/texts/chat.md`, at once.
- An old website, also one that is only named in the material: `website old <address>`.
- Websites they like or dislike, competitors: an agent opens them and answers with one sentence each what works and what this business does differently. Never copy texts, pictures or layouts, never name competitors on the website.

Then an agent reads everything with `website guide material`. You read only its summary, `docs/material.md`. While it works, ask how much they want to decide (step 2).
**Fewer than 4 good photos?** Then your first message with questions, whatever they want to decide, also has **one sentence** with 4 concrete pictures from their trade and their services, and nothing more about photos:

> Handyfotos helfen sehr: Hände an der Kette, Rad im Ständer, Laden von außen. Gern später, ich fange schon an.

Only when they ask for tips: "The shot list" in `website guide pictures`, it also says what happens when photos arrive. It is an offer, nothing waits for it.
**Then also one offer of generated pictures**, in the same message, only if `website status` says that no picture service is connected and you have no picture tool of your own (ChatGPT has one, there you simply use it):

> Soll ich bis dahin Bilder mit Google Gemini erzeugen? Einmal verbinden, 3 bis 5 Cent pro Bild, Guthaben meist ab 5 Dollar. **Ja, nein, oder: Entscheide du.**

After "connect" say where: in the dashboard under "Material", "Echte Bilder", the three steps stand there.
"Without" and "you decide" both mean: go on without, nobody spends their money for them. Write the answer into `docs/questions.md` as settled (`- [x] Generated pictures with Google Gemini? Without`), no answer counts as "without". **Never offer it a second time, never ask for the key**, it belongs only into the field in the dashboard. They can connect it at any time later.

**Never ask what the material already answers.** If it contradicts itself (two phone numbers, an old price), that is the first question.

## 2. How much do they want to decide?

Ask once. If the material is already there, ask this first and read afterwards. Skip it if they have already said it ("just start", "ask me everything").

| Answer | `userDecides` in `website.json` | What you ask |
|---|---|---|
| "You decide everything" | `nothing` | only missing must-have facts, all in one message |
| "Only the important things" (recommended) | `important` | at most four questions, missing facts included, all in one message |
| "I want a say in everything" | `everything` | topic by topic, one message each. "Decide the rest" works at any time |

It counts for the whole project, also for later sessions. Only the user changes it.

**Must-have facts:** name of the business, what it offers, where or for whom, one way to reach it. Without name and offer there are no examples. Everything else that is missing does not hold you up.

## 3. The questions

Every question comes with a concrete suggestion from the material as the first answer, and "you decide" as the last one. With the AskUserQuestion tool: up to four questions at once, up to four answers each, own words are always possible.
Without it, a short numbered list that can be answered in one line: "1a, 2 you decide, 3 rather blue". Facts like a phone number are asked as text, without "you decide".

| Topic | What you want to know |
|---|---|
| Existing website | Take over, make it modern, or completely new? What should stay? |
| Goal | What should a visitor do: call, write, come by, book somewhere? How would they notice after three months that the website works? A contact form is possible, it sends when the website is live with a plan. Do they already use a newsletter, booking or reservation service? Most can be connected, `website guide connect` |
| Customers | Who are the best customers, the ones they want more of? |
| Occasion | What has just happened when somebody starts to search, and what are they afraid of? |
| The one reason | Why this business and not the next one? One reason, not five |
| Proof | Years, certificates, finished work, real customer voices word for word. Does everyone who is quoted or shown agree? |
| Others | Competitors, websites they like or dislike, any trade. What about them? |
| Look | Which kinds of examples they want to see, below. And what they never want to see |
| Tone | Formal or informal address (German: Sie or du), matter of fact or personal |

**The kinds of examples** replace every question about taste. They are in `website guide kinds`. Show them as a numbered list in the chat, not with AskUserQuestion: name and half a sentence for this business ("3 Zum Ausprobieren: Besucher tippen an, was am Rad kaputt ist, und sehen den Preis"), a star at the five you suggest,
and "Which ones do you want to see, up to five? For example 1, 3, 7, or: you decide". Fewer than five: fill up with your suggestions. Suggest 1, 3 and 5, and for the other two what fits this business best: 11 with many things to sell, 12 with stories and advice, 13 with a small offer, 14 with a process worth seeing, 15 when customers ask a lot, 16 when dates matter, 9 if one person is the business, 8 for expensive or advisory services, 6 with strong photos, 7 or 10 without, 4 for the brave.
Leave out what does not work here (6 without photos). If they decide nothing, take your suggestion without asking. The five go into `docs/decisions.md`.

For "only the important things" take what the material leaves open, in this order: contradictions and missing must-have facts, goal, the one reason, the kinds of examples, customers and occasion. You decide the rest.
A vague answer ("modern", "good quality") gets one concrete follow-up with two or three examples to choose from, never a second one. Then decide yourself.

## 4. Write it down

- `docs/business.md`, in the user's language, readable for them: what they do, for whom, where; goal and how success shows; customers and their occasion; the one reason; services with one or two sentences each; proof; the person or team;
  contact details and opening hours; prices if wanted; look and what to avoid; form of address and tone; details for the legal notice; which photo is good for what; what must be on the home page (from "Gehört auf die Website" in `docs/material.md`, with the files).
  A missing fact stays visible as a gap: "Telefon: fehlt noch".
- `docs/questions.md`: `- [ ] question` for what is open, `- [x] question: answer` as soon as it is answered or confirmed, in a few of the user's words. Ticked is settled, in every later session too. Every service with a price but without its content gets a line: `- [ ] What is included in the inspection for 69 €?`. Every photo from the shot list gets a line with its place: `- [ ] Photo: hands planing a window frame, for the top of the home page`. Legal details go here now and are asked in section 4 of the skill.
- `docs/decisions.md`, one line each, under two headings in the user's language: "Von dir entschieden" and "Für dich entschieden (du kannst alles jederzeit ändern)". Everything they left to you goes under the second one, with the reason.
  If they overrule it later, move the line. Rejected ideas belong here too.
- `website.json`, in the user's language:

```json
{ "name": "...", "language": "de", "userDecides": "important", "pages": [ { "file": "index.html", "title": "Startseite", "purpose": "The one message of this page, and what visitors do here", "sections": ["...", "..."] } ] }
```

Pages: one page with everything if there is little content. Otherwise the home page plus own pages for what people search for, at most six. Always the legal pages: `impressum.html` and `datenschutz.html` for a German website, `privacy.html` otherwise.
`sections` in the order of the page, what convinces most comes first. Only sections there is real content for.

## 5. Show the brief and get a yes

At most seven short lines in the chat, no file names. For an agency also the page structure and SEO focus, worded so that their client can approve it:

> **Mein Plan für deine Website**
> **Für wen:** Eigentümer von Altbauten in Hamburg
> **Ziel:** Sie rufen an und machen einen Termin aus
> **Aussehen:** ruhig, hell, große Fotos, dein Dunkelgrün
> **Startseite:** Meisterbrief, Vorher-Nachher vom Rathaus, dein Vier-Schritte-Bild
> **Weitere Seiten:** Fenster aufarbeiten, Impressum, Datenschutz
> **Fehlt noch:** Telefonnummer

Then one question: "Fits" / "Change something" / "You decide".

- "Fits": write `"brief": "confirmed"` into `website.json`. "You decide": `"brief": "delegated"`. Go on with the examples.
- "Change something": change it, show the changed lines, `"brief": "confirmed"`, and go on without asking again.
- `userDecides` is `nothing`: show the brief, write `"brief": "delegated"`, say that they can object at any time, and go on without waiting.
