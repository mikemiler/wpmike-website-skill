# WP Mike Website Skill

Build your website locally with Claude and launch it on [WP Mike Websites](https://apps.wpmike.com/websites/):
Claude pulls the current version, you change it together, and one command puts the new version online
(as a draft once your hosting is active, so you can look at it before it goes live).

## Install

**Claude Code (plugin, includes the connector):**

```
/plugin marketplace add mikemiler/wpmike-website-skill
/plugin install wpmike-website@wpmike
```

Then run `/mcp`, pick `wpmike` and sign in with the email address of your WP Mike account.

**Only the connector** (Claude Code):

```
claude mcp add --transport http wpmike https://apps.wpmike.com/websites/mcp
```

**Claude desktop or claude.ai:** Settings > Connectors > Add custom connector, URL `https://apps.wpmike.com/websites/mcp`.
To use the skill there, upload the folder `skills/wpmike-website` as a ZIP under Settings > Capabilities > Skills.

## Use

In your website folder, ask Claude for example:

- "Hol meine Website von WP Mike, ich will die Startseite ändern."
- "Stell die Website online."
- "Veröffentliche den Entwurf."

Claude never buys anything for you and publishes a draft only when you say so.

## What is in here

- `skills/wpmike-website/SKILL.md`: the workflow for Claude.
- `skills/wpmike-website/scripts/pack.py`: packs and checks the folder before the upload (Python 3, no extra packages).
- `.mcp.json`, `.claude-plugin/`: Claude Code plugin with the WP Mike connector.
- `assets/icon.png`: plugin icon.

Hosting rules: static files only (HTML, CSS, JS, images, fonts, videos, PDF), no PHP, at most 200 MB and 2,000 files.

## Data and network access

The plugin runs no hooks and nothing in the background. Claude only contacts these places, and only when you ask it to work on your website:

- **WP Mike connector** at `https://apps.wpmike.com/websites/mcp`: signs you in (email code) and lists, creates, uploads, publishes or downloads the websites in your WP Mike account. It receives the files and details Claude passes to the tools, never your conversation.
- **Website download** from `https://apps.wpmike.com/api/site-zip.php` (one-time link returned by `download_website`), fetched with `curl` into a temporary file.
- **ZIP upload** with `curl` to the one-time upload address returned by `get_upload_url`. It points to WP Mike's file storage at Supabase (`*.supabase.co`).
- **Your published website** on its WP Mike address, if Claude opens it to check the result.

`scripts/pack.py` runs only on your computer: it packs and checks the folder and makes no network connection. Every upload is checked automatically for abuse (partly with an AI model from Anthropic); see the privacy policy.

- Documentation: https://apps.wpmike.com/claude/
- Privacy policy: https://apps.wpmike.com/privacy/
- Terms: https://apps.wpmike.com/terms/
- Support: https://apps.wpmike.com/websites/contact or mike@wp-mike.com

## License

MIT, see `LICENSE`.
