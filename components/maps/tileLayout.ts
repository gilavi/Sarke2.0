export type Tile = { key: string; uri: string; left: number; top: number; size: number };
const TILE_SIZE = 256;

/** Only the tiles intersecting a single visible card, aligned to its location pin. */
export function cardTiles(latitude: number, longitude: number, width: number, height: number, anchorX = 0.6, anchorY = 0.34): Tile[] {
  if (![latitude, longitude, width, height].every(Number.isFinite) || width <= 0 || height <= 0 || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return [];
  const zoom = 16, count = 2 ** zoom;
  const lat = Math.max(-85.0511, Math.min(85.0511, latitude)) * Math.PI / 180;
  const x = (longitude + 180) / 360 * count * TILE_SIZE;
  const y = (1 - Math.log(Math.tan(lat) + 1 / Math.cos(lat)) / Math.PI) / 2 * count * TILE_SIZE;
  const left = x - width * anchorX, top = y - height * anchorY;
  const tiles: Tile[] = [];
  for (let row = Math.floor(top / TILE_SIZE); row <= Math.floor((top + height - 0.001) / TILE_SIZE); row++) {
    for (let col = Math.floor(left / TILE_SIZE); col <= Math.floor((left + width - 0.001) / TILE_SIZE); col++) {
      if (row < 0 || row >= count) continue;
      const wrapped = ((col % count) + count) % count;
      const key = `${zoom}/${wrapped}/${row}`;
      tiles.push({ key, uri: `https://tile.openstreetmap.org/${key}.png`, left: col * TILE_SIZE - left, top: row * TILE_SIZE - top, size: TILE_SIZE });
    }
  }
  return tiles;
}
