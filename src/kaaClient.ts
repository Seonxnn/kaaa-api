import { config } from "./config.js";
import { fetchJson, fetchText } from "./http.js";
import { absoluteUrl, extractKaaState, posterUrl, thumbnailUrl } from "./kaaParser.js";
import type { AnimeItem, Episode, StreamInfo, StreamSubtitle } from "./types.js";

export class KaaClient {
  constructor(private readonly baseUrl = config.kaaBaseUrl) {}

  /**
   * Fetch home page data from window.KAA state (SSR-embedded).
   */
  async home() {
    const html = await fetchText(absoluteUrl(this.baseUrl, "/"));
    const state = extractKaaState(html);
    const data = state.data?.[0] || {};
    return {
      featured: this.normalizeItems(data.featured || []),
      latest: this.normalizeItems(data.latestShow || []),
      trending: this.normalizeItems(data.trendingShow || []),
      popular: this.normalizeItems(data.popularShow || [])
    };
  }

  /**
   * Search using the home page data (KAA doesn't expose a public search API).
   * Falls back to filtering the latest/featured/trending shows.
   */
  async search(query: string, limit = 20) {
    const term = query.trim().toLowerCase();
    if (!term) return [];

    const home = await this.home();
    const initial = [...home.latest, ...home.featured, ...home.trending, ...home.popular];
    const found = new Map<string, AnimeItem>();

    for (const item of initial) {
      if (this.matches(item, term) && item.slug) found.set(item.slug, item);
      if (found.size >= limit) break;
    }

    return [...found.values()].slice(0, limit);
  }

  /**
   * Fetch anime details from the internal JSON API: GET /api/show/{slug}
   * Also fetches episodes for all available locales.
   */
  async anime(slug: string) {
    const showData = await fetchJson<any>(absoluteUrl(this.baseUrl, `/api/show/${encodeURIComponent(slug)}`));
    const show = this.normalizeItem({ ...showData, slug });

    // Fetch episodes for each available locale
    const locales: string[] = showData.locales || [];
    const allEpisodes: Episode[] = [];

    for (const lang of locales) {
      try {
        const epData = await this.fetchEpisodes(slug, lang);
        for (const ep of epData) {
          allEpisodes.push({
            ...ep,
            language: lang,
            show_slug: slug,
            // Build the full episode slug like "ep-1-ef8d41"
            episode_slug: `ep-${ep.episode_string || ep.episode_number}-${ep.slug}`,
            thumbnail_url: thumbnailUrl(this.baseUrl, ep.thumbnail)
          });
        }
      } catch {
        // Some locales may fail; continue with others
      }
    }

    return {
      ...show,
      slug,
      locales,
      episodes: allEpisodes
    };
  }

  /**
   * Fetch paginated episodes: GET /api/show/{slug}/episodes?lang={lang}&page={page}
   */
  async fetchEpisodes(slug: string, lang: string, page = 1): Promise<any[]> {
    const url = absoluteUrl(
      this.baseUrl,
      `/api/show/${encodeURIComponent(slug)}/episodes?lang=${encodeURIComponent(lang)}&page=${page}`
    );
    const data = await fetchJson<any>(url);
    return data.result || [];
  }

  /**
   * Fetch episode/watch data: GET /api/show/{showSlug}/episode/{episodeSlug}
   * episodeSlug format: "ep-{number}-{hash}" e.g. "ep-6-3986fe"
   */
  async watch(showSlug: string, episodeSlug: string): Promise<Episode> {
    const url = absoluteUrl(
      this.baseUrl,
      `/api/show/${encodeURIComponent(showSlug)}/episode/${encodeURIComponent(episodeSlug)}`
    );
    const data = await fetchJson<any>(url);

    return {
      ...this.normalizeItem(data),
      show_slug: data.show_slug || showSlug,
      slug: data.slug,
      episode_slug: episodeSlug,
      episode_title: data.episode_title,
      episode_number: data.episode_number,
      episode_string: data.episode_string,
      language: data.language,
      servers: data.servers || [],
      prev_ep_slug: data.prev_ep_slug,
      next_ep_slug: data.next_ep_slug,
      thumbnail: data.thumbnail,
      thumbnail_url: thumbnailUrl(this.baseUrl, data.thumbnail),
      broadcast_day: data.broadcast_day,
      broadcast_time: data.broadcast_time
    };
  }

  /**
   * Fetch streaming info: resolves the player URL from server to get the manifest.
   */
  async stream(showSlug: string, episodeSlug: string, serverName?: string): Promise<StreamInfo> {
    const episode = await this.watch(showSlug, episodeSlug);
    const server =
      episode.servers?.find((s) => s.shortName?.toLowerCase() === serverName?.toLowerCase()) ||
      episode.servers?.find((s) => s.name?.toLowerCase() === serverName?.toLowerCase()) ||
      episode.servers?.[0];

    if (!server?.src) throw new Error("No stream server was found for this episode");

    // The server src is already an absolute URL to the player
    const playerUrl = server.src.startsWith("http") ? server.src : absoluteUrl(this.baseUrl, server.src);

    // Try to extract manifest from the player page
    let manifest: string | undefined;
    let subtitles: StreamSubtitle[] = [];

    try {
      const playerHtml = await fetchText(playerUrl, {
        headers: {
          referer: absoluteUrl(this.baseUrl, `/${showSlug}/${episodeSlug}`)
        }
      });

      // Try multiple extraction methods
      manifest = this.extractManifestFromPlayer(playerHtml);
      subtitles = this.extractSubtitlesFromPlayer(playerHtml);
    } catch {
      // If player fetch fails, return what we have
    }

    return {
      manifest,
      proxiedManifest: manifest
        ? `${config.streamProxyBaseUrl}/api/kaa/proxy?url=${encodeURIComponent(manifest)}`
        : undefined,
      subtitles,
      playerUrl,
      server
    };
  }

  /**
   * Fetch anime list by alphabet: uses the home page window.KAA data
   */
  async animeByAlphabet(alphabet: string) {
    const html = await fetchText(absoluteUrl(this.baseUrl, `/anime?alphabet=${encodeURIComponent(alphabet)}`));
    const state = extractKaaState(html);
    const data = state.data?.[0] || {};
    const items = data.anime || data.items || data.results || data.shows || data.latestShow || [];
    return this.normalizeItems(items);
  }

  // --- Private helpers ---

  private extractManifestFromPlayer(html: string): string | undefined {
    // Method 1: Look for HLS manifest URL in the player HTML
    const hlsPatterns = [
      /src\s*[:=]\s*["']([^"']+\.m3u8[^"']*)/i,
      /file\s*[:=]\s*["']([^"']+\.m3u8[^"']*)/i,
      /source\s*[:=]\s*["']([^"']+\.m3u8[^"']*)/i,
      /manifest\s*[:=]\s*["']([^"']+\.m3u8[^"']*)/i,
      /url\s*[:=]\s*["']([^"']+\.m3u8[^"']*)/i,
      /["'](https?:\/\/[^"']+\.m3u8[^"']*)/i
    ];

    for (const pattern of hlsPatterns) {
      const match = html.match(pattern);
      if (match?.[1]) return match[1];
    }

    // Method 2: Try Astro island props (legacy fallback)
    try {
      const astroMatch = html.match(/<astro-island\b[^>]*\bprops="([^"]+)"/i);
      if (astroMatch) {
        const he = require("he");
        const decoded = he.decode(astroMatch[1]);
        const props = JSON.parse(decoded);
        if (props.manifest) {
          return Array.isArray(props.manifest) ? props.manifest[1] || props.manifest[0] : props.manifest;
        }
      }
    } catch {
      // Not an Astro page
    }

    return undefined;
  }

  private extractSubtitlesFromPlayer(html: string): StreamSubtitle[] {
    const subtitles: StreamSubtitle[] = [];
    try {
      // Look for subtitle/track elements
      const trackPattern = /<track[^>]+src="([^"]+)"[^>]*label="([^"]*)"[^>]*srclang="([^"]*)"/gi;
      let match;
      while ((match = trackPattern.exec(html)) !== null) {
        subtitles.push({ src: match[1], name: match[2], language: match[3] });
      }

      // Look for subtitles in JSON data
      const subJsonPattern = /subtitles\s*[:=]\s*(\[[^\]]+\])/i;
      const subMatch = html.match(subJsonPattern);
      if (subMatch) {
        try {
          const parsed = JSON.parse(subMatch[1]);
          if (Array.isArray(parsed)) {
            for (const sub of parsed) {
              subtitles.push({
                src: sub.src || sub.url || sub.file,
                name: sub.name || sub.label || sub.language,
                language: sub.language || sub.lang || sub.srclang
              });
            }
          }
        } catch {
          // Ignore JSON parse errors
        }
      }
    } catch {
      // Ignore extraction errors
    }
    return subtitles;
  }

  private normalizeItems(items: any[]): AnimeItem[] {
    return Array.isArray(items) ? items.map((item) => this.normalizeItem(item)) : [];
  }

  private normalizeItem(item: any): AnimeItem {
    return {
      ...item,
      poster_url: posterUrl(this.baseUrl, item.poster),
      watch_url: item.watch_uri ? absoluteUrl(this.baseUrl, item.watch_uri) : undefined,
      anime_url: item.slug ? absoluteUrl(this.baseUrl, `/anime/${item.slug}`) : undefined
    };
  }

  private matches(item: AnimeItem, term: string) {
    return [item.title, item.title_en, item.slug, item.synopsis]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(term));
  }
}
