import { Router } from "express";
import { KaaClient } from "./kaaClient.js";
import { fetchRaw } from "./http.js";

export const router = Router();
const kaa = new KaaClient();

// --- Health ---
router.get("/health", (_req, res) => {
  res.json({ ok: true });
});

// --- Home page ---
router.get("/api/kaa/home", async (_req, res, next) => {
  try {
    res.json(await kaa.home());
  } catch (error) {
    next(error);
  }
});

// --- Search ---
router.get("/api/kaa/search", async (req, res, next) => {
  try {
    const q = String(req.query.q || "");
    const limit = Number(req.query.limit || 20);
    res.json({ query: q, results: await kaa.search(q, limit) });
  } catch (error) {
    next(error);
  }
});

// --- Anime details (show info + episodes) ---
router.get("/api/kaa/anime/:slug", async (req, res, next) => {
  try {
    res.json(await kaa.anime(req.params.slug));
  } catch (error) {
    next(error);
  }
});

// --- Episodes list (paginated, by language) ---
router.get("/api/kaa/anime/:slug/episodes", async (req, res, next) => {
  try {
    const lang = String(req.query.lang || "ja-JP");
    const page = Number(req.query.page || 1);
    res.json(await kaa.fetchEpisodes(req.params.slug, lang, page));
  } catch (error) {
    next(error);
  }
});

// --- Episode / Watch data ---
router.get("/api/kaa/watch/:showSlug/:episodeSlug", async (req, res, next) => {
  try {
    res.json(await kaa.watch(req.params.showSlug, req.params.episodeSlug));
  } catch (error) {
    next(error);
  }
});

// --- Stream (resolves player → manifest) ---
router.get("/api/kaa/stream/:showSlug/:episodeSlug", async (req, res, next) => {
  try {
    const server = req.query.server ? String(req.query.server) : undefined;
    res.json(await kaa.stream(req.params.showSlug, req.params.episodeSlug, server));
  } catch (error) {
    next(error);
  }
});

// --- M3U8 / Segment Proxy ---
router.get("/api/kaa/proxy", async (req, res, next) => {
  try {
    const url = String(req.query.url || "");
    const referer = String(req.query.referer || "");
    const origin = String(req.query.origin || "");

    if (!url || !/^https?:\/\//i.test(url)) {
      res.status(400).json({ error: "A valid url query parameter is required" });
      return;
    }

    const headers: Record<string, string> = {};
    if (referer) headers["referer"] = referer;
    if (origin) headers["origin"] = origin;

    const range = req.header("range");
    if (range) headers["range"] = range;

    const upstream = await fetchRaw(url, { headers });
    const contentType = upstream.headers.get("content-type") || "";
    
    // Set CORS headers
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "*");

    const lowerUrl = url.toLowerCase();
    const isM3u8 = contentType.includes("mpegurl") || lowerUrl.includes(".m3u8");
    const isSegment = lowerUrl.includes("segment") || lowerUrl.endsWith(".ts") || lowerUrl.endsWith(".jpg");

    if (isM3u8) {
      const text = await upstream.text();
      res.type("application/vnd.apple.mpegurl");
      res.setHeader("Cache-Control", "no-store");
      res.send(rewritePlaylist(text, url, referer, origin));
      return;
    }

    // Passthrough important headers
    const passthroughHeaders = [
      "content-type",
      "content-length",
      "content-range",
      "accept-ranges",
      "cache-control",
      "etag",
      "last-modified",
    ];

    for (const header of passthroughHeaders) {
      const value = upstream.headers.get(header);
      if (value) res.setHeader(header, value);
    }

    if (isSegment && !res.getHeader("Content-Type")) {
      res.type("video/mp2t");
    }

    const body = Buffer.from(await upstream.arrayBuffer());
    res.send(body);
  } catch (error) {
    next(error);
  }
});

function rewritePlaylist(playlist: string, playlistUrl: string, referer?: string, origin?: string) {
  const proxify = (uri: string) => {
    const absolute = new URL(uri, playlistUrl).toString();
    const params = new URLSearchParams();
    params.set("url", absolute);
    if (referer) params.set("referer", referer);
    if (origin) params.set("origin", origin);
    return `/api/kaa/proxy?${params.toString()}`;
  };

  return playlist
    .split("\n")
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;

      if (trimmed.startsWith("#")) {
        // Handle URI="..." attributes (e.g. for keys or alternative streams)
        return line.replace(/URI="([^"]+)"/g, (_, uri) => `URI="${proxify(uri)}"`);
      }

      return proxify(trimmed);
    })
    .join("\n");
}
