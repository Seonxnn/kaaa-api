export type Poster = {
  formats?: string[];
  sm?: string;
  hq?: string;
  aspectRatio?: number;
};

export type AnimeItem = {
  title?: string;
  title_en?: string;
  title_original?: string;
  synopsis?: string;
  slug?: string;
  type?: string;
  year?: number;
  season?: string;
  rating?: string;
  status?: string;
  genres?: string[];
  poster?: Poster;
  watch_uri?: string;
  start_date?: string;
  episode_number?: number;
  episode_string?: string;
  episode_title?: string;
  episode_duration?: number;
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
  episode_slug?: string;
  servers?: EpisodeServer[];
  prev_ep_slug?: string;
  next_ep_slug?: string;
  thumbnail?: Poster;
  thumbnail_url?: string;
  broadcast_day?: string;
  broadcast_time?: string;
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
