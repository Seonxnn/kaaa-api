import { config } from "./config.js";
import { fetchText } from "./http.js";
import { absoluteUrl, extractAstroProps, extractKaaState, posterUrl } from "./kaaParser.js";
import type { AnimeItem, Episode, StreamInfo, StreamSubtitle } from "./types.js";

const ALPHABETS = ["0-9", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("")];

export class KaaClient {
  constructor(private readonly baseUrl = config.kaaBaseUrl) {}

  async home() {
    const state = await this.pageState("/");
    const data = state.data?.[0] || {};
    return {
      featured: this.normalizeItems(data.featured || []),
      latest: this.normalizeItems(data.latestShow || []),
      trending: this.normalizeItems(data.trending || [])
    };
  }

  async search(query: string, limit = 20) {
    const term = query.trim().toLowerCase();
    if (!term) return [];

    const home = await this.home();
    const initial = [...home.latest, ...home.featured, ...home.trending];
    const found = new Map<string, AnimeItem>();

    for (const item of initial) {
      if (this.matches(item, term) && item.slug) found.set(item.slug, item);
    }

    for (const alphabet of ALPHABETS) {
      if (found.size >= limit) break;
      try {
        const items = await this.animeByAlphabet(alphabet);
        for (const item of items) {
          if (found.size >= limit) break;
          if (this.matches(item, term) && item.slug) found.set(item.slug, item);
        }
      } catch {
        // KAA occasionally returns transient errors for list pages; keep partial search usable.
      }
    }

    return [...found.values()].slice(0, limit);
  }

  async anime(slug: string) {
    const state = await this.pageState(`/anime/${encodeURIComponent(slug)}`);
    const data = state.data?.[0] || {};
    const show = this.normalizeItem(data.anime || data.show || data.item || {});
    const episodes = this.normalizeItems(data.episodes || data.episodeList || []);

    return {
      ...show,
      slug: show.slug || slug,
      episodes
    };
  }

  async watch(showSlug: string, episodeSlug: string) {
    const state = await this.pageState(`/${encodeURIComponent(showSlug)}/${encodeURIComponent(episodeSlug)}`);
    const episode = state.data?.[0]?.episode as Episode | undefined;
    if (!episode) throw new Error("Episode data was not found");

    return this.normalizeEpisode(episode);
  }

  async stream(showSlug: string, episodeSlug: string, serverName?: string): Promise<StreamInfo> {
    const episode = await this.watch(showSlug, episodeSlug);
    const server =
      episode.servers?.find((item) => item.shortName?.toLowerCase() === serverName?.toLowerCase()) ||
      episode.servers?.find((item) => item.name?.toLowerCase() === serverName?.toLowerCase()) ||
      episode.servers?.[0];

    if (!server?.src) throw new Error("No stream server was found for this episode");

    const playerUrl = absoluteUrl(this.baseUrl, server.src);
    const playerHtml = await fetchText(playerUrl, {
      headers: {
        referer: absoluteUrl(this.baseUrl, `/${showSlug}/${episodeSlug}`)
      }
    });
    const props = extractAstroProps(playerHtml);
    const manifest = props.manifest as string | undefined;
    const subtitles = Array.isArray(props.subtitles) ? (props.subtitles as StreamSubtitle[]) : [];

    return {
      manifest,
      proxiedManifest: manifest ? `${config.streamProxyBaseUrl}/api/kaa/proxy?url=${encodeURIComponent(manifest)}` : undefined,
      subtitles,
      thumbnails: props.thumbnails,
      source: props.source,
      playerUrl,
      server
    };
  }

  async animeByAlphabet(alphabet: string) {
    const state = await this.pageState(`/anime?alphabet=${encodeURIComponent(alphabet)}`);
    const data = state.data?.[0] || {};
    const items = data.anime || data.items || data.results || data.shows || [];
    return this.normalizeItems(items);
  }

  private async pageState(path: string) {
    const html = await fetchText(absoluteUrl(this.baseUrl, path));
    return extractKaaState(html);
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

  private normalizeEpisode(episode: Episode): Episode {
    return {
      ...this.normalizeItem(episode),
      thumbnail_url: posterUrl(this.baseUrl, episode.thumbnail, "thumbnail"),
      servers: episode.servers || []
    };
  }

  private matches(item: AnimeItem, term: string) {
    return [item.title, item.title_en, item.slug, item.synopsis].filter(Boolean).some((value) => String(value).toLowerCase().includes(term));
  }
}
