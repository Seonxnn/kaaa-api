export type Poster = {
  formats?: string[];
  sm?: string;
  hq?: string;
  aspectRatio?: number;
};

export type AnimeItem = {
  title?: string;
  title_en?: string;
  synopsis?: string;
  slug?: string;
  type?: string;
  year?: number;
  rating?: string;
  poster?: Poster;
  watch_uri?: string;
  episode_number?: number;
  episode_string?: string;
  episode_title?: string;
  language?: string;
  locales?: string[];
  poster_url?: string;
  watch_url?: string;
  anime_url?: string;
};

export type EpisodeServer = {
  name: string;
  shortName?: string;
  src: string;
};

export type Episode = AnimeItem & {
  show_slug?: string;
  slug?: string;
  servers?: EpisodeServer[];
  prev_ep_slug?: string;
  next_ep_slug?: string;
  thumbnail?: Poster;
  thumbnail_url?: string;
};

export type StreamSubtitle = {
  language?: string;
  name?: string;
  src?: string;
};

export type StreamInfo = {
  manifest?: string;
  proxiedManifest?: string;
  subtitles: StreamSubtitle[];
  thumbnails?: string;
  source?: string;
  playerUrl: string;
  server: EpisodeServer;
};
