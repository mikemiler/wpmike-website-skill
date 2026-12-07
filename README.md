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

Hosting rules: static files only (HTML, CSS, JS, images, fonts, videos, PDF), no PHP, at most 200 MB and 2,000 files.
