import vm from "node:vm";
import he from "he";

export function absoluteUrl(baseUrl: string, pathOrUrl: string) {
  return new URL(pathOrUrl, baseUrl).toString();
}

export function posterUrl(baseUrl: string, poster?: { hq?: string; sm?: string }, kind = "poster") {
  const id = poster?.hq || poster?.sm;
  if (!id) return undefined;
  return absoluteUrl(baseUrl, `/image/${kind}/${id}.webp`);
}

export function thumbnailUrl(baseUrl: string, thumbnail?: { hq?: string; sm?: string }) {
  return posterUrl(baseUrl, thumbnail, "thumbnail");
}

export function extractKaaState(html: string): any {
  const marker = "window.KAA=";
  const start = html.indexOf(marker);
  if (start < 0) {
    throw new Error("Could not find window.KAA state in page");
  }

  const scriptEnd = html.indexOf("</script>", start);
  const code = html.slice(start + marker.length, scriptEnd).trim().replace(/;$/, "");
  const sandbox = vm.createContext({});
  return new vm.Script(`(${code})`).runInContext(sandbox, { timeout: 1000 });
}

export function extractAstroProps(html: string): any {
  const match = html.match(/<astro-island\b[^>]*\bprops="([^"]+)"/i);
  if (!match) {
    throw new Error("Could not find player props");
  }

  const decoded = he.decode(match[1]);
  return decodeAstroValue(JSON.parse(decoded));
}

function decodeAstroValue(value: any): any {
  if (!Array.isArray(value)) {
    if (value && typeof value === "object") {
      return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, decodeAstroValue(entry)]));
    }

    return value;
  }

  const [type, payload] = value;
  if (type === 0) return decodeAstroValue(payload);
  if (type === 1 && Array.isArray(payload)) return payload.map(decodeAstroValue);
  if (type === 2) return new RegExp(payload);
  if (type === 3) return new Date(payload);
  if (type === 4 && Array.isArray(payload)) return new Map(payload.map(decodeAstroValue));
  if (type === 5 && Array.isArray(payload)) return new Set(payload.map(decodeAstroValue));
  if (type === 7) return new URL(payload);

  return payload;
}
