export const config = {
  port: Number(process.env.PORT || 3000),
  kaaBaseUrl: process.env.KAA_BASE_URL || "https://kaa.lt",
  streamProxyBaseUrl: process.env.STREAM_PROXY_BASE_URL || `http://localhost:${process.env.PORT || 3000}`,
  corsOrigin: process.env.CORS_ORIGIN || "*",
  requestTimeoutMs: Number(process.env.REQUEST_TIMEOUT_MS || 20000)
};
