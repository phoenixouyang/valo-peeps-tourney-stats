# Valo Peeps Tourney Stats

Every year a group of my friends gets together for a Valorant tournament. Four teams, six matches, one day of clutches, throws and trash talk. This repo turns four years of that into a stats site anyone in the group can browse.

This is a side project made just for fun! The stats come from each match's tracker.gg page and are collected in a spreadsheet after every tournament.

![The home page, with the reigning champions card and the tournament totals](docs/home.webp)

<p align="center">
  <img src="docs/player.webp" alt="A player profile with ranking tiles and an ACS-per-match chart" width="68%">
  &nbsp;
  <img src="docs/mobile.webp" alt="The home page on a phone" width="24%">
</p>

## What's on the site

The site is styled after Valorant itself, taking inspiration from the game for fonts, colours and overall vibe. Below is a breakdown of the pages:

| Page | What you'll find |
|---|---|
| **Home** | This year's champions, every year's winning team and its MVP, and a few fun facts. |
| **Leaderboard** | Everyone ranked. Tap any column to sort, search by name, filter by year or minimum matches, and switch between per-match and total numbers. |
| **Players** | A card for everyone who has played, with bars showing which years they attended. |
| **Player profile** | Rankings against everyone else, an ACS chart for every match, a year-by-year breakdown, agents played, favourite teammates, career highlights and full match history. |
| **Matches** | Every match by year, shown on its map art. Open one for both teams' full scoreboards, half-time score, MVPs and a link to the round-by-round on tracker.gg. |
| **Agents & maps** | Pick and win rates by role and agent, each agent's biggest fan, and per-map facts like average length and each map's specialist. |
| **Records** | Best single-match performances, career totals, best per-match averages, and the Ace Club leaderboard. |
| **Compare** | Put two players side by side, stat by stat, with their record against each other and as teammates. |

### Getting around

- **The top bar** reaches every page. On phones it scrolls sideways.
- **Year buttons** on Leaderboard, Agents & maps, Records and Compare switch between all-time and a single tournament. The site remembers your choice.
- **Every name links** to that player's profile, and every match links to its scoreboard.
- **Links are shareable.** Each page has its own address, like `#leaderboard`, `#p-jasper` or `#m-20236`, so you can send someone straight to a profile or match.
- **Hover or tap** a bar in a profile's ACS chart to see that match's details.

## How it works

The site is three static files plus a generated data file.

```mermaid
flowchart LR
  A["Valorant Tourney Stats.xlsx"] -->|scripts/build_data.py| B["site/data.js"]
  C["valorant-api.com"] -->|scripts/fetch_assets.py| D["site/assets/ (agent and map art)"]
  B --> E["site/app.js"]
  D --> E
  E -->|renders| F["site/index.html"]
```

1. **The spreadsheet is the source of truth.** It has four sheets: `Events` for each tournament, `Teams` for who played on which team each year, `Games` for each match, and `Performance` for one row per player per match.
2. **`build_data.py` turns it into `site/data.js`.** It exports only the columns the site needs and tidies agent names, so `Jet` becomes `Jett` and `Kay/o` becomes `KAY/O`. It also sanity-checks the data and warns about things like a match without 10 player rows or a win flag that doesn't match the score.
3. **`fetch_assets.py` downloads agent icons and map art** from the public [valorant-api.com](https://valorant-api.com). It shrinks them to small WebP files, about 440 KB for the whole set, so the site stays fast on mobile data.
4. **`app.js` does all the maths in the browser.** It indexes the raw rows, works out standings, averages, records, rankings and teammate pairings, and renders each page as an HTML string. A small hash router picks the page from the URL. Searching and sorting redraw only the table or grid they affect, so they feel instant.

### Stack

| Part | Tools |
|---|---|
| Site | Plain HTML, CSS and JavaScript, with no dependencies |
| Fonts | [Anton](https://fonts.google.com/specimen/Anton), a free stand-in for Valorant's headline font, plus Barlow and Barlow Condensed, via Google Fonts |
| Charts and animation | Hand-drawn SVG and HTML bars, with the Web Animations API for the home page effects |
| Theming | CSS custom properties with `light-dark()`. Dark like the game, with a light palette built in for viewers who switch to it |
| Data scripts | Python 3 with `openpyxl` to read the spreadsheet and `Pillow` to resize images |

### Project layout

```
├── Valorant Tourney Stats.xlsx   the raw stats
├── scripts/
│   ├── build_data.py             spreadsheet → site/data.js
│   └── fetch_assets.py           agent and map art → site/assets/
├── site/                         the whole website
│   ├── index.html                page shell: header, footer, script tags
│   ├── styles.css                the Valorant-style theme
│   ├── app.js                    stats, pages and routing
│   ├── data.js                   generated, don't edit by hand
│   └── assets/                   agent icons and map banners
└── docs/                         screenshots for this README
```

## Run it locally

Clone the repo and open `site/index.html` in a browser. That's it, with nothing to install.

To host it, upload the `site/` folder to any static host, such as GitHub Pages, Netlify, Vercel or Cloudflare Pages.


## Credits

Designed and built by [Phoenix](https://phoenix-portfolio-tau.vercel.app/)

Not affiliated with or endorsed by Riot Games. Valorant and its agent and map art are trademarks or property of Riot Games, Inc., used under Riot's [Legal Jibber Jabber](https://www.riotgames.com/en/legal) fan content policy. Agent and map images come from [valorant-api.com](https://valorant-api.com).
