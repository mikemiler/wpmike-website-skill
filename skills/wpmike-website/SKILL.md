---
name: wpmike-website
description: Build a static website (HTML, CSS, JavaScript) locally and launch or update it on WP Mike Websites (apps.wpmike.com). Use when the user wants to edit their WP Mike website locally, pull the current version, upload a new version, put a local website online, check a draft, or publish it. Needs the WP Mike Websites MCP connector.
---

# WP Mike Websites: build locally, launch with one command

WP Mike Websites hosts static websites (HTML, CSS, JavaScript, images, fonts, videos).
The user builds the site in a local folder with you; this skill pulls it from and pushes it to WP Mike
through the MCP connector `wpmike` (tools `list_websites`, `get_website`, `create_website`,
`download_website`, `get_upload_url`, `import_upload`, `publish_draft`, `discard_draft`).

## 0. Connector

If the WP Mike tools are missing, tell the user how to connect, then stop:

- Claude Code: `claude mcp add --transport http wpmike https://apps.wpmike.com/websites/mcp`, then `/mcp` and sign in.
- Claude desktop or claude.ai: Settings > Connectors > Add custom connector, URL `https://apps.wpmike.com/websites/mcp`.

Sign-in happens on apps.wpmike.com with the email address of their WP Mike account (a code is emailed).

## 1. Pick the website

Call `list_websites`.

- One uploaded website: use it.
- Several: ask which one.
- None, or the user wants a new one: `create_website` with the name. It is free; after the first upload it runs as a free preview.
- A website whose source is `ai` was built with the WP Mike AI. If its `plan.name` is `hosting`, work on it like an uploaded one: `download_website` first, then edit and upload. Its contact form script is not in the download (the hosting plan runs no server code), so replace the form with a mailto link or an external form service. If its plan is `ai`, it is edited online in the app; point the user to its `app_url`. Before buying, they can choose the hosting plan there instead.

Remember the `website_id` in the project folder in `.wpmike.json` (`{"website_id": "..."}`) so later sessions skip this step.
Add `.wpmike.json` to `.gitignore` if the folder is a git repository.

## 2. Pull the current version (only when needed)

When the local folder is empty, or the user wants to start from what is online:

1. `download_website` (`version: "live"`, or `"draft"` to continue a draft).
2. Download the ZIP with the returned curl command into a temporary file, never into the project folder itself.
3. Unpack it into the project folder. Ask before overwriting local files that differ.

Do not pull when the user already has local changes they want to keep.

## 3. Build locally

Work in the project folder like on any static site. Hard rules of the hosting:

- `index.html` at the top of the folder is the start page.
- No PHP or other server code (it is removed). No forms that post to the server: use a form service (Formspree, Tally, Basin) or a `mailto:` link.
- Only these file types are taken over: html, htm, css, js, mjs, map, json, xml, txt, webmanifest, ico, svg, png, jpg, jpeg, gif, webp, avif, bmp, woff, woff2, ttf, otf, eot, pdf, mp4, webm, ogg, mp3, m4a, wav, vtt, csv. No hidden files (`.htaccess` and other dotfiles are dropped).
- At most 200 MB and 2,000 files, folders at most 8 levels deep.
- File names: letters, digits, spaces and `. _ ~ ( ) + @ -`. Upper and lower case matter on the server: links must match exactly.
- Use relative links (`about.html`, `img/logo.png`), not links to an old domain.
- Every page needs `<title>`, a meta description, the viewport meta tag and `lang` on `<html>`.
- A website of a business in Germany needs an Impressum and a Datenschutz page.

Preview locally with any static server, for example `python3 -m http.server 8000` in the folder.

## 4. Launch: upload a new version

1. Pack and check: `python3 <skill folder>/scripts/pack.py <project folder>`.
   It writes `wpmike-upload.zip` next to the folder (not inside it), leaves out dotfiles, `node_modules` and the like,
   and prints problems the hosting would reject. Fix errors before uploading. Without Python, zip the
   contents of the folder yourself so that `index.html` is at the root of the ZIP.
2. `get_upload_url` with `size_bytes` of the ZIP.
3. Upload with the returned curl command (`--data-binary @<zip path>`). It must return HTTP 200.
4. `import_upload` with the returned `upload_path`.
5. Call `get_website` every 5 seconds until `status` is no longer `processing` (usually under a minute, longer for big videos).
6. Delete the local ZIP.

## 5. Report to the user

From `get_website`:

- `status: failed` or `last_upload.error`: say what went wrong in plain words and how to fix it, then repeat step 4.
- The check report (`report`, with `issues`): list errors first, then hints, each with its fix. Offer to fix what you can in the local files. The report never changes files on the server.
- Before the hosting is bought, the new version replaces the free preview right away: give the `live.url`.
  The free preview ends at `plan.preview_ends_at`. To keep it online the user buys hosting (`plan.price`) in the app: give `app_url`.
- After the hosting is bought, the new version is a **draft**: give `draft.url` and ask the user to look at it.

## 6. Publish the draft

Publishing replaces the live website. Call `publish_draft` with the `draft_version` only after the user has looked at
the draft and asked you in this conversation to publish it. A general "go ahead" from earlier does not count.
`discard_draft` throws the draft away, also only when the user asks.

## Never

- Buy, upgrade, cancel or order a domain through these tools. That happens in the app (`app_url`), by the user.
- Upload files the user did not want online (drafts, private notes, `.env`, source files with secrets). Check what `pack.py` lists.
- Publish without the user's explicit yes.
