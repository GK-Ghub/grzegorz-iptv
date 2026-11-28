# IPTV Player — Full Documentation

## Project Overview

A React-based IPTV media player that parses M3U playlist files and organizes content into three categories: **Movies**, **TV Series**, and **Live TV Channels**. The application features a sidebar navigation with content-type tabs, category filters, responsive dark-themed UI, and an embedded video player.

---

## Project Structure

```
IPTV/
├── package.json              # Dependencies and scripts
├── vite.config.js            # Vite build configuration
├── index.html                # HTML entry point
├── README.md                 # This file
├── setup.bat                 # Windows batch setup script
├── setup.js                  # Node.js setup script
├── public/
│   └── vite.svg              # Favicon
└── src/
    ├── main.jsx               # React entry point (creates root)
    ├── App.jsx                # Main app component (state + M3U loading)
    ├── data/
    │   └── parseM3U.js        # Generic M3U parser (no hardcoded URLs)
    ├── components/
    │   ├── Layout.jsx             # Main layout with sidebar + header
    │   ├── CategoryBrowser.jsx    # Renders category sections with grids
    │   ├── MovieCard.jsx          # Movie display card (Watch + Download)
    │   ├── SeriesCard.jsx         # Series display card (click for episodes)
    │   ├── ChannelCard.jsx        # TV channel / episode card
    │   └── VideoPlayer.jsx        # Modal video player
    └── styles/
        └── main.css       # All styling (CSS variables, responsive)
```

---

## M3U File Structure (Generic Description)

The M3U file is a standard IPTV playlist format. Here is its structure:

### File Header

```
#EXTM3U
```

Every M3U file starts with this declaration line.

### Entry Format

Each channel/movie/series is represented by **two lines**:

**Line 1 — Metadata line** (starts with `#EXTINF`):
```
#EXTINF:-1 tvg-id="..." tvg-name="..." tvg-logo="..." group-title="CATEGORY",Display Name
```

**Line 2 — Stream URL**:
```
http://streaming-server.example.com/path/to/stream
```

### Metadata Fields

| Attribute | Description |
|-----------|-------------|
| `tvg-id` | Optional internal identifier (may be empty) |
| `tvg-name` | Human-readable name, often includes prefix like `PL-VIP\|` |
| `tvg-logo` | URL to the poster/image (e.g., TMDB-style image URLs) |
| `group-title` | Category label used for filtering (e.g., `PL\| POLAND VIP`, `SERIALE`) |

**The display name** is the text after the last comma on the EXTINF line.

### Content Categorization

The application categorizes entries by examining the **stream URL on line 2**:

| URL Pattern | Content Type | Example |
|-------------|-------------|---------|
| Contains `/movie/` | **Movie** | `http://server/path/movie/.../file.mkv` |
| Contains `/series/` | **TV Series** | `http://server/path/series/.../episode.mp4` |
| Neither of the above | **Live TV Channel** | `http://server/path/.../channel` |

### Movie Entries

Movies are identified by the `/movie/` path segment in the URL.

**Example entry:**
```
#EXTINF:-1 tvg-name="Movie Title (2024)" tvg-logo="https://image.tmdb.org/...jpg" group-title="|PL| KOMEDIE",Movie Title (2024)
http://streaming-server.example.com/movie/uuid/filename.mkv
```

- **Title** is extracted from `tvg-name` (or the display name after the comma)
- **Year** is parsed from a 4-digit number in parentheses, e.g., `(2024)`
- **Poster** comes from `tvg-logo`
- **Category** comes from `group-title` (e.g., `KOMEDIE`, `DRAMAT`, `HORROR`, `ROMANS`, `BAJKI`)

### TV Series Entries

TV series are identified by the `/series/` path segment in the URL.

**Example entry:**
```
#EXTINF:-1 tvg-name="Show Name S01 E4665" tvg-logo="https://image.tmdb.org/...jpg" group-title="SERIALE",Show Name S01 E4665
http://streaming-server.example.com/series/uuid/episode.mp4
```

The application groups episodes by extracting the **series name** (text before the `Sxx Exx` pattern) and listing all episodes under that series.

**Episode naming pattern:** `S01 E4665` → Season 01, Episode 4665

### Live TV Channel Entries

Live channels have no `/movie/` or `/series/` path segment.

**Example entry:**
```
#EXTINF:-1 tvg-id="TVN" tvg-name="PL-VIP| TVN RAW" tvg-logo="https://server/picons/TVN.png" group-title="PL| POLAND VIP",PL-VIP| TVN RAW
http://streaming-server.example.com/uuid/channel
```

These are displayed as channel cards with logo and name.

### File Statistics (from the actual file)

| Content Type | Approximate Count |
|-------------|------------------|
| Movies | ~50,000+ entries |
| TV Series Episodes | ~80,000+ entries (grouped into hundreds of series) |
| Live TV Channels | ~1,000+ entries |
| Total Lines | ~130,000+ lines |

### Categories Extracted

The `group-title` attribute defines categories. Common patterns include:

- **Movies**: `|PL| FILMY 4K`, `|PL| KOMEDIE`, `|PL| DRAMAT`, `|PL| HORROR/THRILLER`, `|PL| ROMANS/MIŁOŚĆ`, `|PL| BAJKI`, `|PL| AKCJA/SENSACJA/KRYMINAŁ`, etc.
- **Series**: `|PL| POLSKIE SERIALE / PROGRAMY`, `SERIALE`, etc.
- **Live TV**: `PL\| POLAND VIP`, `PL\| SPORTOWE`, `PL\| EUROSPORTS`, `PL\| INFORMACYJNE`, etc.

---

## Application Architecture

### Data Flow

```
M3U File (public/)
    │
    ▼
App.jsx — fetches file on mount
    │
    ▼
parseM3U.js — parses and categorizes
    │
    ├── channels[]  (Live TV)
    ├── movies[]    (Movies with title, year, logo, group)
    └── series[]    (Series with episodes grouped by show name)
    │
    ▼
Layout.jsx — renders sidebar + content
    │
    ├── Sidebar: Content-type tabs + category list
    ├── Main: Category sections with grids
    └── VideoPlayer: Modal player for selected content
```

### Component Responsibilities

| Component | Role |
|-----------|------|
| `App.jsx` | Loads M3U file, manages global state (data, categories, filters, search) |
| `Layout.jsx` | Renders sidebar (tabs, categories, search), stats header, main content, player modal |
| `CategoryBrowser.jsx` | Renders a category section grid with "Load more" pagination |
| `MovieCard.jsx` | Displays movie poster, title, year, Watch + Download buttons |
| `SeriesCard.jsx` | Displays series poster, episode count; clicking opens episode list |
| `ChannelCard.jsx` | Displays channel logo/name or episode label; clicking plays stream |
| `VideoPlayer.jsx` | Modal overlay with HLS-aware `<video>` player, copy URL, external link |

### State Management

```
App.jsx state:
  - data: { channels[], movies[], series[], categories{} }
  - loading: boolean
  - error: string | null
  - categories: string[] (category names)
  - selectedCategory: string
  - contentType: 'all' | 'movies' | 'series' | 'channels'
```

### User Interactions

| Action | Result |
|--------|--------|
| Click **Movies** tab | Filter to movies only |
| Click **Series** tab | Filter to TV series only |
| Click **TV** tab | Filter to live channels |
| Click **All** tab | Show all content types |
| Click a **category** in sidebar | Filter by that category |
| Click a **movie** | Opens video player (Watch) |
| Click **Download** on movie | Downloads the stream file |
| Click a **series** card | Opens episode list view |
| Click an **episode** | Opens video player |
| Click a **channel** | Opens video player |
| Press **Escape** | Closes video player |

---

## M3U Parser (`parseM3U.js`)

The parser is **generic** — it contains no hardcoded URLs, IP addresses, or server paths. It works with any M3U file following the standard format.

### Parsing Logic

1. Read the file as text, split by newlines
2. Iterate through lines looking for `#EXTINF` markers
3. For each `#EXTINF`, read the next line as the URL
4. Extract metadata from the EXTINF line:
   - `tvg-name` → display name
   - `tvg-logo` → poster URL
   - `group-title` → category
5. Categorize by URL pattern:
   - `/movie/` → Movie object
   - `/series/` → Episode (grouped under a series)
   - Otherwise → Channel (Live TV)
6. For series: group episodes by series name (extracted by removing `Sxx Exx` pattern)

### Output Structure

```javascript
{
  channels: [
    { id, url, name, logo, group, type: 'channel' }
  ],
  movies: [
    { id, url, name, title, year, logo, group, type: 'movie' }
  ],
  series: [
    {
      name: 'Series Name',
      logo: 'poster-url',
      group: 'category',
      totalEpisodes: 4700,
      episodes: [
        { id, url, episodeLabel, season, episode, logo, name }
      ]
    }
  ],
  categories: {
    channelGroups: ['Group A', 'Group B', ...],
    movieGroups: ['Group C', 'Group D', ...],
    seriesGroups: ['Group E', ...]
  }
}
```

---

## Styling

All styles are in `src/styles/main.css` using CSS custom properties:

| Variable | Value | Usage |
|----------|-------|-------|
| `--bg-primary` | `#0f0f1a` | Page background |
| `--bg-secondary` | `#1a1a2e` | Sidebar / header |
| `--bg-card` | `#16213e` | Card backgrounds |
| `--text-primary` | `#eaeaea` | Main text |
| `--text-secondary` | `#a0a0b0` | Subtitles, labels |
| `--accent` | `#e94560` | Active states, highlights |
| `--success` | `#4ecca3` | Watch button |
| `--warning` | `#f9c74f` | Download button |

### Responsive Breakpoints

- **Desktop**: Sidebar visible, multi-column grid
- **Mobile** (`<768px`): Sidebar hidden, hamburger menu, single-column grids

---

## Downloading (SaveTo integration)

The **Save** button on movies/episodes does not play the file — it sends a download
request to a separate download manager service called **SaveTo**, which runs on
`http://localhost:8787`.

See `C:\Users\kuzma\Desktop\SaveTo` for the downloader project. It supports
resumable downloads, parallel streams, a queue, and pause/resume controls.

---

## Setup & Running

### Requirements

- Node.js (v18+)
- npm

### Important: The Application Cannot Read Files Directly

**The React application running in the browser CANNOT read files from your filesystem directly.** This is a fundamental browser security restriction — web applications have no access to the user's file system.

This means:
- The app **cannot** use `fs.readFileSync`, `readFile()`, or any Node.js file system API
- The app **cannot** open a file dialog and read the file contents directly
- The app **cannot** access `C:\Users\kuzma\Downloads\anything.m3u` from JavaScript

**How it works instead:**

1. **You drop the M3U file into the project root** (same folder as `package.json`)
2. **A small Vite middleware (`vite.config.js`) finds it on disk and streams it** at the fixed URL `/playlist.m3u`
3. **The browser's `fetch()` API requests `/playlist.m3u` over HTTP** — just like any other web resource
4. **The application receives the file content as text** and parses it client-side

The middleware looks for **any** `.m3u` or `.m3u8` file in the project root (or `public/`),
so you can replace the playlist with a new file without touching any code.

**Think of it this way:**
- The application is a **website** running in your browser
- Websites cannot read your hard drive — that would be a massive security vulnerability
- The file must be **hosted** (even locally by the dev server) and accessed via a **URL**

### Quick Start

```bash
# 1. Copy your M3U file into the project root (any .m3u/.m3u8 filename works)
copy "C:\Users\kuzma\Downloads\your_file.m3u" "C:\Users\kuzma\Desktop\IPTV\"

# 2. Install dependencies
npm install

# 3. Start development server
npm run dev

# 4. Open http://localhost:5173
```

Or double-click `setup.bat` in the project folder for an automated setup.

### Dependencies

| Package | Purpose |
|---------|---------|
| `react` ^18.3.1 | UI library |
| `react-dom` ^18.3.1 | DOM rendering |
| `react-icons` ^5.4.0 | Icon library (TV, film, sync icons) |
| `vite` ^5.4.11 | Build tool and dev server |

### Features (v2)

- **Search** — filter movies, series, and channels across the whole playlist
- **Pagination** — "Load more" buttons so huge lists (130K+ entries) don't freeze the browser
- **Deduplication** — duplicate stream URLs are removed at parse time
- **Episode sorting** — episodes are ordered numerically by season/episode
- **Title cleaning** — prefixes like `PL -`, `PL 4K -`, `PL-VIP|` are stripped from display titles
- **Image fallback** — broken poster URLs fall back to a placeholder
- **Copy stream URL** — player includes a one-click copy button
- **Error boundary** — uncaught render errors show a friendly reload screen instead of a blank page

---

## Key Design Decisions

1. **Generic parser** — No hardcoded URLs, IPs, or server paths. Works with any M3U file.
2. **URL-based categorization** — Content type is determined by the URL path (`/movie/`, `/series/`), not by metadata.
3. **Series grouping** — Episodes are grouped by extracting the series name from the `Sxx Exx` pattern in the display name.
4. **Category extraction** — All unique `group-title` values become filterable categories.
5. **Defensive rendering** — All components handle null/undefined data gracefully (no crashes on missing data).
6. **Native video** — Uses HTML5 `<video>` tag; external player link provided as fallback for unsupported stream formats.
