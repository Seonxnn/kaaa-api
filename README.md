# 🚀 Kaa Scraper API

<div align="center">
  <img src="https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white" />
  <img src="https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white" />
  <img src="https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white" />
  <img src="https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" />
</div>

---

A high-performance, robust TypeScript REST API designed to scrape metadata from `kaa.lt` and resolve HLS stream manifests. It includes a built-in M3U8 proxy to bypass CORS and referer restrictions, making it perfect for custom anime players.

## ✨ Features

- 🏠 **Home Page Scraper**: Get trending and recent releases.
- 🔍 **Global Search**: Search for any anime with limit control.
- 📑 **Detailed Info**: Comprehensive metadata including episode lists and synopsis.
- 📺 **Stream Resolver**: Extracts direct HLS (.m3u8) links from various servers.
- 🛡️ **Advanced Proxy**: Custom M3U8 proxy with referer/origin spoofing and playlist rewriting.
- ⚡ **Vercel Ready**: Optimized for serverless deployment.

## 📈 Current Status & Architecture

The scraper has been updated to handle the latest site changes (2026):

- ✅ **Home Feed**: Extracted via `window.KAA` state embedded in the SSR HTML.
- ✅ **Show Details**: Fetched via internal JSON API `GET /api/show/{slug}`.
- ✅ **Episode Lists**: Fetched via internal JSON API `GET /api/show/{slug}/episodes?lang={lang}`.
- ✅ **Watch/Episode Info**: Fetched via internal JSON API `GET /api/show/{slug}/episode/ep-{num}-{epSlug}`.
- ⚠️ **Parsing Note**: Previous versions tried to parse `window.KAA` for every page, which failed as the site is now an SPA where only the home page contains full state in the HTML. The scraper now correctly targets internal API routes.


## 🛠️ Getting Started

### Prerequisites
- Node.js (v18+)
- npm / yarn / pnpm

### Installation

```bash
git clone https://github.com/your-username/kaa-scraper-api.git
cd kaa-scraper-api
npm install
```

### Running Locally

```bash
npm run dev
```
The API will be available at `http://localhost:3000`.

---

## 📡 API Documentation

### 🟢 Health Check
`GET /health`
- **Response**: `{ "ok": true }`

### 🏠 Home Feed
`GET /api/kaa/home`
- **Description**: Fetches the home page content including "Trending" and "Recent Releases".

### 🔍 Search
`GET /api/kaa/search?q={query}&limit={20}`
- **Parameters**: 
  - `q`: Search query string.
  - `limit`: (Optional) Number of results to return.

### ℹ️ Anime Details
`GET /api/kaa/anime/:slug`
- **Description**: Fetches full metadata for a specific anime, including consolidated episode lists across all locales.
- **Example**: `/api/kaa/anime/one-piece-e498`

### 📑 Episode List
`GET /api/kaa/anime/:slug/episodes?lang={ja-JP}&page={1}`
- **Description**: Fetches paginated episodes for a specific language.


### 🎬 Watch Info
`GET /api/kaa/watch/:showSlug/:episodeSlug`
- **Description**: Gets specific episode details and available servers.

### 🔗 Stream Manifest
`GET /api/kaa/stream/:showSlug/:episodeSlug?server={serverName}`
- **Description**: Resolves the HLS manifest URL for an episode.
- **Parameters**:
  - `server`: (Optional) Specific server name (e.g., 'duck', 'bird').

### 🛡️ M3U8 Proxy
`GET /api/kaa/proxy?url={url}&referer={referer}&origin={origin}`
- **Description**: Proxies HLS streams and segments. Rewrites `.m3u8` files to ensure all segments also pass through the proxy.
- **Parameters**:
  - `url`: The encoded target URL.
  - `referer`: (Optional) Referer header to spoof.
  - `origin`: (Optional) Origin header to spoof.

---

## 🚀 Deployment

### Deploy to Vercel
1. Install Vercel CLI: `npm i -g vercel`
2. Run `vercel` in the project root.

The provided `vercel.json` ensures the Express app runs correctly in a serverless environment.

## ⚖️ Disclaimer
This project is for educational purposes only. The developers are not responsible for any misuse of this API. Ensure you comply with the terms of service of the target website.

---
<div align="center">
  Made with ❤️ for the Anime Community
</div>
