# Valo Peeps Tourney Stats

A Valorant-themed stats site for the Valo Peeps tournament. It has a leaderboard, player profiles, match scoreboards, agent and map trends, records, awards and a head-to-head compare page.

The site is plain HTML, CSS and JavaScript in [`site/`](site/). There is no build step and nothing to install to view it.

## View it

Open `site/index.html` in a browser. Double-clicking it works.

To host it, upload the whole `site/` folder to any static host, such as GitHub Pages, Netlify or Cloudflare Pages.

## Update after a new tournament

1. Add the new year's rows to the `Events`, `Teams`, `Games` and `Performance` sheets of `Valorant Tourney Stats.xlsx`.
2. Rebuild the data file. You need Python with `openpyxl`:

   ```
   py -m pip install openpyxl
   py scripts/build_data.py
   ```

   The script prints warnings for things that look wrong, such as a game without 10 player rows or a win flag that doesn't match the score.
3. If someone played a brand-new agent or map, download its art too. This needs `pillow`:

   ```
   py -m pip install pillow
   py scripts/fetch_assets.py
   ```

Everything else, including awards, records and fun facts, is calculated in the browser from the data.

## Notes

- Real names from the `Teams` sheet are left out of the site on purpose, so it is safe to share publicly. Players appear by in-game name.
- Agent names are tidied up when the data is built: `Jet` becomes `Jett`, `Kay/o` becomes `KAY/O`, and `No` shows as an unknown agent.
- If two games share the same tracker.gg link, the later one gets no link, so the site never points to the wrong match.
- Agent and map images come from [valorant-api.com](https://valorant-api.com). Valorant and its art belong to Riot Games. This is a fan project under Riot's fan content policy.
