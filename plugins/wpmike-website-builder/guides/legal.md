# Legal pages

They are a careful start, no legal advice. Tell the user that once. Use only details the user gave. If a required one is missing, leave the line out and put the question into `docs/questions.md`.
Same header, footer and design as the other pages, one narrow column, `h1` and `h2`. These words are longer than a phone is wide: keep their soft hyphens (`&shy;`), also in the menu. Links to both in the footer of every page.

## Germany: `impressum.html`

Ask for, all at once: full name of the business with legal form, owner or managing director, street address (no PO box), phone, mail; if it exists: register court and number, VAT ID (USt-IdNr., never the tax number).
Regulated professions (tax adviser, architect, lawyer, doctor, midwife) also: professional title and the country that awarded it, chamber or supervising authority, professional rules and where to read them, professional liability insurance.

```
Impressum
Angaben gemäß § 5 DDG
<Name of the business with legal form>
<First name and last name of the owner, for a sole trader>
<Street and number>, <postcode and town>

Vertreten durch: <managing director>                                             only GmbH, UG, GbR, AG
Kontakt: Telefon <...>, E-Mail <...>
Registereintrag: <court>, <number>                                               only if there is one
Umsatzsteuer-Identifikationsnummer gemäß § 27a UStG: <...>                       only if there is one
Berufsbezeichnung: <...>, verliehen in <country>                                 only regulated professions, also the next two
Zuständige Kammer oder Aufsichtsbehörde: <name, address>                         trades: Handwerkskammer
Berufsrechtliche Regelungen: <names>, einsehbar unter <link>
Berufshaftpflichtversicherung: <insurer, address>, Geltungsbereich: <...>        only if there is one
Verantwortlich für redaktionelle Inhalte: <name, address>                        only with a blog or news

Verbraucher&shy;streit&shy;beilegung
Wir sind nicht bereit oder verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.
```

Austria: "Informationen gemäß § 5 ECG und § 25 MedienG", with Unternehmensgegenstand, Firmenbuchnummer, Gewerbebehörde. Switzerland: name, address, mail; the privacy page follows the DSG. Ask the user to have both checked.

## Germany: `datenschutz.html`

Fits a website of this plugin as it is: no cookies, no statistics, nothing from other servers before a click. In the form of address of the website. If it has a contact form or a box with content of another provider, add the parts below.

```
Datenschutz&shy;erklärung

1. Verantwortlicher
<Name, address, mail, phone>

2. Das Wichtigste
Diese Website verwendet keine Cookies, keine Analyse- oder Trackingdienste und bindet keine Inhalte anderer Anbieter ein. Schriften und Bilder werden vom selben Server geladen. Wir verarbeiten personenbezogene
Daten nur, soweit es für die Bereitstellung dieser Website und die Beantwortung Ihrer Anfragen nötig ist.

3. Hosting und Server-Logfiles
Diese Website wird von der WP Mike LLC, Fort Lauderdale, USA, auf einem Server in den Niederlanden gehostet. Mit ihr besteht ein Vertrag zur Auftragsverarbeitung. Soweit dabei Daten in die USA gelangen können, gelten
die Standardvertragsklauseln der EU-Kommission. Beim Aufruf speichert der Server automatisch Angaben, die Ihr Browser übermittelt: IP-Adresse, Datum und Uhrzeit, aufgerufene Seite, zuvor besuchte Seite, Browser und
Betriebssystem. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Unser berechtigtes Interesse ist der sichere und stabile Betrieb der Website. Die Logfiles werden nach spätestens 14 Tagen gelöscht, sofern sie nicht zur
Aufklärung von Sicherheitsvorfällen gebraucht werden.

4. Kontakt per E-Mail oder Telefon
Wenn Sie uns schreiben oder anrufen, verarbeiten wir Ihre Angaben, um Ihre Anfrage zu beantworten. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO, wenn es um einen Vertrag oder seine Vorbereitung geht, sonst Art. 6 Abs. 1
lit. f DSGVO. Wir löschen die Daten, sobald die Anfrage erledigt ist und keine gesetzlichen Aufbewahrungspflichten bestehen.

5. Ihre Rechte
Sie haben das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) und Widerspruch (Art. 21). Sie können sich außerdem bei
einer Datenschutz-Aufsichtsbehörde beschweren.

6. Links zu anderen Websites                                                                                                                     only if there are any
Erst wenn Sie einen Link anklicken, verlassen Sie unsere Website. Für das Angebot dort gilt die Datenschutzerklärung des jeweiligen Anbieters.

Stand: <month and year>
```

### With a contact form

An own part after 4, the numbers below move on. The heading keeps this `id`, the checkbox in the form leads there and the check looks for it:

```
<h2 id="contact-form">5. Kontaktformular</h2>
Wenn Sie uns über das Kontaktformular schreiben, verarbeiten wir Ihren Namen, Ihre E-Mail-Adresse, Ihre Nachricht und die Angaben, die Sie freiwillig machen, <name the further fields>, um Ihre Anfrage zu beantworten. Unser Hoster (siehe 3.)
nimmt die Nachricht entgegen und schickt sie uns als E-Mail. Sie wird nicht auf der Website veröffentlicht. Zum Schutz vor Missbrauch zählt der Server für kurze Zeit, wie viele Nachrichten von einer IP-Adresse kommen.
Rechtsgrundlage ist Ihre Einwilligung (Art. 6 Abs. 1 lit. a DSGVO) und, wenn es um einen Vertrag oder seine Vorbereitung geht, Art. 6 Abs. 1 lit. b DSGVO. Sie können die Einwilligung jederzeit widerrufen, eine kurze Nachricht an uns genügt.
Wir löschen die Daten, sobald die Anfrage erledigt ist und keine gesetzlichen Aufbewahrungspflichten bestehen.
```

### With content of another provider

In 2 replace "und bindet keine Inhalte anderer Anbieter ein" with "und lädt Inhalte anderer Anbieter erst, wenn Sie auf den Knopf dafür klicken". Then one part for each provider, with the name that stands in `data-provider`:

```
6. <Newsletter-Anmeldung | Terminbuchung | Karte | Video> von <provider>
Auf dieser Website können Sie <die Newsletter-Anmeldung | ...> von <company, address, country> laden. Vorher werden keine Daten dorthin übertragen. Erst wenn Sie auf den Knopf klicken, verbindet sich Ihr Browser mit <provider>.
Dabei erfährt <provider> Ihre IP-Adresse, Angaben zu Browser und Gerät und von welcher Website Sie kommen, dazu das, was Sie dort eingeben. <provider> kann dabei auch Cookies oder ähnliche Techniken verwenden.
Dabei können Daten in Länder außerhalb der EU gelangen, zum Beispiel in die USA.                                          leave out only if the provider rules it out
Rechtsgrundlage ist Ihre Einwilligung durch den Klick (Art. 6 Abs. 1 lit. a DSGVO, § 25 Abs. 1 TDDDG). Sie gilt nur für diesen Aufruf der Seite: Laden Sie die Seite neu, ist der Inhalt wieder aus. Für die Zukunft können Sie sie jederzeit widerrufen,
indem Sie den Inhalt nicht mehr laden<, und den Newsletter bestellen Sie über den Link in jeder E-Mail ab>.
Mehr dazu in der Datenschutzerklärung von <provider>: <link>
```

Company, address and link come from the privacy page of the provider, never from memory. If you cannot look them up, ask the user to copy them, and put it into `docs/questions.md`. For a newsletter or a booking the user usually needs a contract for data processing (Auftragsverarbeitung) with the provider: tell them once, it is mostly one click in their account there.
A button that only opens the page of a provider needs nothing of this, only part "Links zu anderen Websites".

### Something else changes

If the user hosts the website somewhere else (`website zip`), section 3 names that company instead, and the contact form does not send there. Whatever is added or taken away later, this page has to change with it.

## Other countries

`privacy.html` in the language of the website with the same six points: who is responsible, no cookies and no tracking, hosting and log files, contact, rights under the law of that country, links. With a contact form or content of other providers the parts above too, translated, also with `id="contact-form"`. Name of the business, address and contact in the footer.
Ask the user which details their country requires.
