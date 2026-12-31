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
status: canon      # canon = true in the world, seen or not; toybox = possible; planned = the next session's prep only
draft: true        # optional: canon that is still being worked on
compass: One line  # core crew and toybox people and arcs: their answer to the campaign's questions, in brief
race: Elf          # race, class, location, faction, religion and session become tags
session: 4
---
```

## Canon and toys

- **Canon** is true in the world, whether or not the players have seen it. The `session` field shows what has come up at the table.
- **Toys** can contradict each other, but not canon. Record it on either toy, and both get a banner and a tag:

  ```yaml
  contradicts:
    the-vikings-medal: Here the clan stays on the island.
  ```
- **When something becomes canon,** check every toy against it. If one contradicts it, add the canon page to that toy's `contradicts`. It is then flagged as needing a change, and the build log warns about it. If a whole toy page is switched to canon, toys already marked against it are flagged automatically.
- **Canon never leans on a toy.** Toys can link to canon, not the reverse. Automatic links follow this, and the build log warns about hand-made ones. When a page mixes both, split it.
- **Promote only what gets used.** When a toy comes up in play, only the part that happened becomes canon.
- **Planned** is only for the next session's prep, in `content/prep/`.
- **Crew without a name** stay in `content/people/crew/` with `status: toybox`, except the navigator, who is canon. The job is canon; the person isn't yet.
- **The compass:** `content/compass.md` holds the questions asked of every story. It is canon, so it never mentions toys. Core crew, and toybox people and arcs, need a `compass:` line that sums up their answer. A longer answer can go in an "On the compass" section. Pages without one flag themselves, and get the tag `toybox/no-compass` or `canon/no-compass`. The DM settles the line, so don't fill one in as a guess.

## The toybox

`content/toybox/` holds NPCs, battle maps, encounters and ideas that aren't canon, but could be used later.

- Give each one its own page with `status: toybox` and the `type` that fits. It lists itself on the toybox page and the home page.
- To use one, move its file to the folder it belongs in and change `status` to `canon`. Links to its name follow it.

## Campaigns

`content/campaigns/` holds what happened at the table. *Journey to the End of the Earth* is the current campaign, with its sessions in `journey/`. The one-shots are separate campaigns in the same world. The `campaign` field tags a page with the one it belongs to.

## Linking

- The first mention of a page's title or alias in each section links to it automatically, on every page.
- Write `[[sereth-valanthe]]` or `[[sereth-valanthe|the first mate]]` to add a link by hand.
- Add `autolink: false` to a page whose name is also an ordinary word, or `nolink: [Edric]` to stop one name linking on one page.
- `{{list:people/crew}}` lists every page in that folder, and `{{list:people/crew toybox}}` only those with that status.
- If a toy and a canon page claim the same name, canon gets the link. Otherwise a name claimed by two pages isn't linked. The build log warns about it.

## Boxes

`> [!read]` description · `> [!lore]` summary · `> [!rules]` sidebar · `> [!secret]` DM only · `> [!planned]` next session only · `> [!proposed]` suggestion to confirm · `> [!quote]` sample line · `> [!statblock]` stats

## Images

- Show an image with `![[fleet-night.webp]]`. The format doesn't matter: a `.jpg` or `.png` with the same name works too.
- Upload images to `content/assets/` on GitHub with **Add file > Upload files**. This works from a phone browser.
- Claude can save text to this repo but not images, so those are uploaded by hand.
- Until an image is uploaded, its page shows a short note in its place.

## Rules for this repo

- One home per fact: details go on that thing's own page, and other pages link to it.
- No real names of players, and no notes about how they play. The repo is public.
- `quartz/styles/custom.scss` holds the look, and `tools/prepare.mjs` does the linking and tags.
