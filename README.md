# Enter the Breach

The campaign wiki. Site: https://scicatt.github.io/EnterTheBreach/

Every page is a markdown file in `content/`. Pushing to `main` rebuilds the site.

## Adding a page

Put the file in the folder that fits and start it with a fields block:

```yaml
---
title: First Mate Sereth Valanthe
aliases: [Sereth Valanthe, Sereth]   # other names that should link here
type: npc          # pc, npc, place, faction, religion, session, prep, arc, lore, item, map, encounter, idea
status: canon      # canon = has come up at the table; planned = it hasn't yet; toybox = loose material
race: Elf          # race, class, location, faction, religion and session become tags
session: 4
---
```

## The toybox

`content/toybox/` holds NPCs, battle maps, encounters and ideas that aren't canon or planned, but could be used later.

- Give each one its own page with `status: toybox` and the `type` that fits. It lists itself on the toybox page and the home page.
- To use one, move its file to the folder it belongs in and change `status` to `planned`, or to `canon` once it has come up at the table. Links to its name follow it.

## Linking

- The first mention of a page's title or alias in each section links to it automatically, on every page.
- Write `[[sereth-valanthe]]` or `[[sereth-valanthe|the first mate]]` to add a link by hand.
- Add `autolink: false` to a page whose name is also an ordinary word, or `nolink: [Edric]` to stop one name linking on one page.
- `{{list:people/crew}}` lists every page in that folder.
- A name claimed by two pages isn't linked. The build log warns about it.

## Boxes

`> [!read]` description · `> [!lore]` summary · `> [!rules]` sidebar · `> [!secret]` DM only · `> [!planned]` not yet played · `> [!proposed]` suggestion to confirm · `> [!quote]` sample line · `> [!statblock]` stats

## Images

- Show an image with `![[fleet-night.webp]]`. The format doesn't matter: a `.jpg` or `.png` with the same name works too.
- Upload images to `content/assets/` on GitHub with **Add file > Upload files**. This works from a phone browser.
- Claude can save text to this repo but not images, so those are uploaded by hand.
- Until an image is uploaded, its page shows a short note in its place.

## Rules for this repo

- One home per fact: details go on that thing's own page, and other pages link to it.
- No real names of players, and no notes about how they play. The repo is public.
- `quartz/styles/custom.scss` holds the look, and `tools/prepare.mjs` does the linking and tags.
