/** Game asset path ("image/bgcg/cg001_1") to its CDN URL (loaded by the reader's browser). */
export function assetUrl(path: string): string {
  const clean = path.replace(/^\/+/, "").replace(/\.(png|jpe?g|webp)$/i, "");
  return `https://assets.huaxu.app/glb/${clean}.webp`;
}
