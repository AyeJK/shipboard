# Shipboard

A split-flap deploy board for Vercel. Every deployment across your projects shows up as a card that flips over like a departures board, with a build timer while it runs. When nothing has deployed for a while, the board turns into a flip clock.

It was made for a 1920×480 strip screen under a monitor, and it fits itself to whatever screen it's on: a strip, a normal monitor, a TV or a screen mounted on its side.

![Shipboard on a 1920×480 strip screen](docs/strip.png)

![The flip clock when nothing is deploying](docs/clock.png)

![Shipboard on a 16:9 monitor](docs/monitor.png)

**[Try the demo](https://shipboard-app.vercel.app/?demo)** (made-up projects, no token needed). The story of how it was built: [I made a Vercel dashboard and flip clock out of a spare screen](https://jeremykaye.com/blog/vercel-strip-flip-clock).

## Run your own

Shipboard is one HTML file. It runs in your browser and talks straight to the Vercel API with a token you give it. There is no server to run and no account to make, and it's meant to be run as your own copy: don't paste a token into someone else's.

Pick one of these.

### 1. Deploy to Vercel (recommended)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FAyeJK%2Fshipboard&project-name=shipboard&repository-name=shipboard)

This copies the repo to your GitHub and deploys it to your Vercel account. It's the only option that includes the small `api/icons` route, which fetches each project's site favicon to show on its card. Without it, cards use the project's Vercel avatar, or its initials.

### 2. GitHub Pages

Fork this repo, then in your fork go to **Settings → Pages**, choose **Deploy from a branch**, and pick `main` and `/ (root)`. Your board will be at `https://<you>.github.io/shipboard/`.

### 3. Open the file

Download [`index.html`](index.html) and open it in Chrome, Edge or Firefox. That's it. The browser keeps your token and settings for that file.

## Connect Vercel

The first time it opens, Shipboard asks for a Vercel access token. Make one at [vercel.com/account/tokens](https://vercel.com/account/tokens).

Vercel tokens can't be limited to read-only, so make one just for this board:

- **Scope** it to the team you want to watch.
- Give it an **expiration**. You can paste a new one any time.

The token is saved in your browser's local storage. It is sent to `api.vercel.com`, and, if you deployed to Vercel, to your own copy's `api/icons` route. Nowhere else. Shipboard only reads: your deployments, your projects and your teams.

## Using it

| | |
|---|---|
| **S** or right-click | Settings |
| Double-click | Fullscreen |
| **Esc** | Close settings |

**Settings** has three tabs:

- **Display:** background colour, an optional gradient, a background that follows the colour of the newest project, the clock (on or off, and how long the board waits before showing it) and a 24-hour clock.
- **Projects:** each project's name, colour and icon (its site icon, its initials or any image URL), and whether to hide it from the board.
- **Account:** which team to watch, change the token, or disconnect.

Settings are saved in the browser, so each screen can have its own.

### Commands from your PC

**Take commands from this PC** (Settings → Display, off by default) lets a program on the same computer choose what the board shows: the clock, the deploys or a short message. The board connects to `http://127.0.0.1:47655/screen` and listens for [server-sent events](https://developer.mozilla.org/docs/Web/API/Server-sent_events) like these:

```json
{ "show": "message", "text": "Dinner at 7", "until": 1767225600000 }
```

`show` is `clock`, `deploys`, `message` or `auto`, and `until` is when to go back to normal, in milliseconds. The board only listens. It never sends your token or anything about your projects. Chrome and Edge ask once for permission to connect to apps on this device. You need to bring your own program: it should answer with `Access-Control-Allow-Origin` set to your board's address.

### URL options

| | |
|---|---|
| `?demo` | Made-up projects and deploys, no token needed |
| `?setup` | Open the token screen |
| `?cols=4&rows=2` | Use this grid instead of fitting one to the screen |

### Install it as an app

In Chrome or Edge, use **Install** in the address bar (or the menu's **Apps → Install this site as an app**). It opens in its own window with no browser bars, which is what you want on a dedicated screen. This needs the hosted versions (1 or 2), not the downloaded file.

## How it works

- Polls `GET /v6/deployments` every 4 seconds while something is building and every 10 seconds otherwise.
- Reads `GET /v9/projects` every 30 minutes for project names and avatars, so renamed projects keep their cards.
- Learns how long each project usually takes to build from its recent deploys, for the progress bar and the time left.
- Hides the extra deploy Vercel makes when a branch is only synced with `main`.
- No build step, no dependencies, no analytics. The fonts are [Geist](https://vercel.com/font), loaded from jsDelivr.

## License

[MIT](LICENSE)
