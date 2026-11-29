/**
 * Generic M3U/IPTV playlist parser.
 *
 * Content is categorized purely by the stream URL path — no hardcoded
 * hosts, IPs, or credentials are needed:
 *
 *   /series/  -> TV Series (episodes grouped by show name)
 *   /movie/   -> Movie
 *   otherwise -> Live TV channel
 */

export function parseM3U(content) {
  const lines = content.split(/\r?\n/);
  const channels = [];
  const movies = [];
  const seriesMap = new Map();
  const seenUrls = new Set();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line.startsWith('#EXTINF')) continue;

    const url = (lines[i + 1] || '').trim();
    if (!url.startsWith('http')) {
      i++; // skip the non-URL line
      continue;
    }
    i++; // consume the URL line

    // Deduplicate identical stream URLs
    if (seenUrls.has(url)) continue;
    seenUrls.add(url);

    const name = extractAttribute(line, 'tvg-name') || extractNameFromLine(line);
    const logo = extractAttribute(line, 'tvg-logo') || '';
    const group = extractAttribute(line, 'group-title') || 'Uncategorized';

    if (url.includes('/series/')) {
      const info = parseSeriesInfo(name);
      // Group by category + normalized name so two shows with the same
      // title in different categories don't get merged.
      const key = `${group}::${info.seriesName.toLowerCase()}`;

      if (!seriesMap.has(key)) {
        seriesMap.set(key, {
          name: info.seriesName,
          logo: logo,
          group: group,
          episodes: [],
        });
      }

      const series = seriesMap.get(key);
      if (!series.logo && logo) series.logo = logo;

      series.episodes.push({
        id: url,
        url: url,
        name: name,
        episodeLabel: info.episodeLabel,
        season: info.season,
        episode: info.episode,
        logo: logo,
      });
    } else if (url.includes('/movie/')) {
      const info = parseMovieInfo(name);
      movies.push({
        id: url,
        url: url,
        name: name,
        title: info.title,
        year: info.year,
        logo: logo,
        group: group,
        type: 'movie',
      });
    } else {
      const cleanName = cleanTitle(name);
      // Skip separator/header entries like "#### EURO SPORT ####"
      if (cleanName.startsWith('#')) continue;
      channels.push({
        id: url,
        url: url,
        name: cleanName,
        logo: logo,
        group: group,
        type: 'channel',
      });
    }
  }

  // Sort episodes numerically by season/episode
  for (const series of seriesMap.values()) {
    series.episodes.sort((a, b) => {
      if (a.season !== b.season) return a.season - b.season;
      return a.episode - b.episode;
    });
    series.totalEpisodes = series.episodes.length;
  }

  const series = [...seriesMap.values()].sort((a, b) =>
    a.name.localeCompare(b.name, 'pl')
  );
  movies.sort((a, b) => a.title.localeCompare(b.title, 'pl'));

  const dedupedChannels = dedupChannels(channels);
  dedupedChannels.sort((a, b) => a.name.localeCompare(b.name, 'pl'));

  return {
    channels: dedupedChannels,
    movies,
    series,
    categories: {
      channelGroups: [...new Set(dedupedChannels.map((c) => c.group))].sort(),
      movieGroups: [...new Set(movies.map((m) => m.group))].sort(),
      seriesGroups: [...new Set(series.map((s) => s.group))].sort(),
    },
  };
}

export function getUniqueGroups(data, type = 'all') {
  const groups = new Set();
  if (type === 'all' || type === 'channels') {
    data.channels.forEach((c) => groups.add(c.group));
  }
  if (type === 'all' || type === 'movies') {
    data.movies.forEach((m) => groups.add(m.group));
  }
  if (type === 'all' || type === 'series') {
    data.series.forEach((s) => groups.add(s.group));
  }
  return [...groups].sort();
}

/** Clean a group-title like "|PL| POLSKIE FILMY 4K" for display. */
export function formatGroup(group) {
  if (!group) return 'Uncategorized';
  return group.replace(/^[\s|_-]+|[\s|_-]+$/g, '').trim() || 'Uncategorized';
}

/* ------------------------------------------------------------------
   Channel quality deduplication
   ------------------------------------------------------------------ */

const QUALITY_RANKS = {
  '4K': 6,
  UHD: 6,
  FHD: 5,
  FULLHD: 5,
  HD: 4,
  SD: 2,
  RAW: 2,
};

function extractQuality(name) {
  let base = (name || '').trim();
  const m = base.match(/\b(4K|UHD|FHD|FULLHD|HD|SD|RAW|HEVC|H265|H264)\b\s*$/i);
  if (m) {
    const tag = m[1].toUpperCase();
    base = base.slice(0, m.index).trim();
    return { base, quality: tag, rank: QUALITY_RANKS[tag] ?? 3 };
  }
  return { base, quality: '', rank: 3 };
}

function normalizeKey(s) {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Keep only the best-quality version of each channel within a category.
 * e.g. "TVN24 FHD" + "TVN24 HD" -> keep "TVN24 FHD" only.
 */
function dedupChannels(channels) {
  const best = new Map(); // key -> { channel, rank }
  for (const ch of channels) {
    const { base, rank } = extractQuality(ch.name);
    const key = `${ch.group}::${normalizeKey(base)}`;
    const existing = best.get(key);
    if (!existing || rank > existing.rank) {
      best.set(key, { channel: ch, rank });
    }
  }
  return [...best.values()].map((e) => e.channel);
}

/* ------------------------------------------------------------------ */

function extractAttribute(line, attr) {
  const regex = new RegExp(`${attr}="([^"]*)"`, 'i');
  const match = line.match(regex);
  return match ? match[1] : null;
}

function extractNameFromLine(line) {
  const commaIndex = line.lastIndexOf(',');
  return commaIndex !== -1 ? line.substring(commaIndex + 1).trim() : '';
}

/** Strip common playlist prefixes like "PL -", "PL 4K -", "PL-VIP|". */
function cleanTitle(name) {
  let s = (name || '').trim();
  s = s.replace(/^[\s|_-]+/, '');
  // strip leading region/quality tokens (repeated to catch "PL 4K -")
  // the lookahead requires a separator so "Plac Zabaw" is not mangled
  const token =
    /^(PL|POL|ENG|EN|DE|CZ|SK|UK|US|VIP|4K|UHD|FHD|HD|RAW|LEKTOR|NAPISY)(?=[-–:|\s]|$)\s*[-–:|]*\s*/i;
  for (let i = 0; i < 2; i++) {
    s = s.replace(token, '');
  }
  s = s.replace(/^[\s|_-]+/, '');
  return s.trim();
}

function parseSeriesInfo(name) {
  // "KLAN S01 E4665"  /  "Show S1E2"
  const m = name.match(/S(\d+)\s*E(\d+)/i);
  if (m) {
    const season = parseInt(m[1], 10);
    const episode = parseInt(m[2], 10);
    const base = cleanTitle(name.replace(/\s*S\d+\s*E\d+/i, ''));
    return {
      seriesName: base || cleanTitle(name),
      season,
      episode,
      episodeLabel: `S${String(season).padStart(2, '0')} E${episode}`,
    };
  }
  return {
    seriesName: cleanTitle(name),
    season: 0,
    episode: 0,
    episodeLabel: '',
  };
}

function parseMovieInfo(name) {
  const title = cleanTitle(name);
  const yearMatch = title.match(/\b(19|20)\d{2}\b/);
  const year = yearMatch ? yearMatch[0] : '';
  const clean = year
    ? title.replace(year, '').replace(/\s*\(\s*\)\s*/g, ' ').replace(/\s+/g, ' ').trim()
    : title;
  return { title: clean || title, year };
}
