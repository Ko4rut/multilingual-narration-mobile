/** Keep the backend path/query intact, replace the entire origin (including port). */
export function normalizeBackendAssetUrl(rawAssetUrl: string, apiBaseUrl: string): string {
  const asset = new URL(rawAssetUrl);
  const api = new URL(apiBaseUrl);
  if (!["http:", "https:"].includes(asset.protocol) || !["http:", "https:"].includes(api.protocol)) {
    throw new Error("Backend asset URL must use HTTP or HTTPS.");
  }
  const loopback = ["localhost", "127.0.0.1", "[::1]", "0.0.0.0"].includes(asset.hostname);
  const backendPath = asset.pathname.startsWith("/api/v1/assets/") ||
    asset.pathname.startsWith("/api/v1/offline/manifests/");
  // A public tunnel must use its configured origin, not the internal server port.
  const sameBackend = asset.hostname === api.hostname && backendPath;
  if (loopback || sameBackend) {
    return api.origin + asset.pathname + asset.search + asset.hash;
  }
  return asset.toString();
}
