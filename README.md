# WP Mike for Claude

## Website Builder

The plugin of this marketplace, for everybody who wants a website: Claude shows finished examples, you pick one, and it builds all pages on your computer. It needs no other plugin.

**Claude Code:**

```
/plugin marketplace add mikemiler/wpmike-website-skill
/plugin install wpmike-website-builder@wpmike
```

To get new versions automatically, run `/plugin`, open Marketplaces, pick `wpmike` and turn on auto-update.

**Claude app:** Plugins > Add > Add marketplace, enter `mikemiler/wpmike-website-skill`, turn on "Sync automatically" and add the plugin "WP Mike Website Builder".
Then click Code, choose Local and any folder, and type `/website`.

Did you install it from a ZIP file before? Remove that one first, so that you do not have it twice. Your websites stay: they are in their own folders, not in the plugin.

## Skill and connector without the Website Builder

For a website you already have as files. Do not use it together with the Website Builder, both answer to the same requests.

Build your website locally with Claude and launch it on [WP Mike Websites](https://apps.wpmike.com/websites/):
Claude pulls the current version, you change it together, and one command puts the new version online
(as a draft once your hosting is active, so you can look at it before it goes live).

### Install

**Claude Code:**

```
claude mcp add --transport http wpmike https://apps.wpmike.com/websites/mcp
```

Then run `/mcp`, pick `wpmike` and sign in with the email address of your WP Mike account. For the skill, copy the folder `skills/wpmike-website` to `~/.claude/skills/`.

**Claude desktop or claude.ai:** Settings > Connectors > Add custom connector, URL `https://apps.wpmike.com/websites/mcp`.
To use the skill there, upload the folder `skills/wpmike-website` as a ZIP under Settings > Capabilities > Skills.

### Use

In your website folder, ask Claude for example:

- "Hol meine Website von WP Mike, ich will die Startseite ändern."
- "Stell die Website online."
- "Veröffentliche den Entwurf."

Claude never buys anything for you and publishes a draft only when you say so.

## What is in here

- `skills/wpmike-website/SKILL.md`: the workflow for Claude.
- `skills/wpmike-website/scripts/pack.py`: packs and checks the folder before the upload (Python 3, no extra packages).
- `.claude-plugin/marketplace.json`: the marketplace, it offers only the Website Builder.
- `.claude-plugin/plugin.json`, `.mcp.json`: the skill and the connector as a plugin, no longer in the marketplace.
- `assets/icon.png`: plugin icon.
- `plugins/wpmike-website-builder/`: the Website Builder, a plugin of its own.

Hosting rules: static files only (HTML, CSS, JS, images, fonts, videos, PDF), no PHP, at most 200 MB and 2,000 files.

## Data and network access

This is about the skill and the connector. They run no hooks and nothing in the background. Claude only contacts these places, and only when you ask it to work on your website:

- **WP Mike connector** at `https://apps.wpmike.com/websites/mcp`: signs you in (email code) and lists, creates, uploads, publishes or downloads the websites in your WP Mike account. It receives the files and details Claude passes to the tools, never your conversation.
- **Website download** from `https://apps.wpmike.com/api/site-zip.php` (one-time link returned by `download_website`), fetched with `curl` into a temporary file.
- **ZIP upload** with `curl` to the one-time upload address returned by `get_upload_url`. It points to WP Mike's file storage at Supabase (`*.supabase.co`).
- **Your published website** on its WP Mike address, if Claude opens it to check the result.

`scripts/pack.py` runs only on your computer: it packs and checks the folder and makes no network connection. Every upload is checked automatically for abuse (partly with an AI model from Anthropic); see the privacy policy.

- Documentation: https://apps.wpmike.com/claude/
- Privacy policy: https://apps.wpmike.com/privacy/
- Terms: https://apps.wpmike.com/terms/
- Support: https://apps.wpmike.com/websites/contact or mike@wp-mike.com

## Release a new version of the Website Builder

1. Change the code in `plugins/wpmike-website-builder/`.
2. Raise `version` in `plugins/wpmike-website-builder/.claude-plugin/plugin.json`. Without a new number nobody gets the update. Do not add a `version` to `marketplace.json`.
3. Merge into `main`. Everybody with automatic updates gets it with one of their next sessions.

## License

MIT, see `LICENSE`.
