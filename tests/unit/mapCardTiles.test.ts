import { describe, expect, it } from 'vitest';
import { cardTiles } from '../../components/maps/tileLayout';
describe('company card tiles', () => {
  it('aligns the company location with the pin at 60% / 34%', () => {
    const tiles = cardTiles(0, 0, 400, 200);
    const center = tiles.find(tile => tile.key === '16/32768/32768');
    expect(center?.left).toBe(240);
    expect(center?.top).toBe(68);
  });
  it('covers the visible card exactly once, without downloading surrounding tiles', () => {
    const tiles = cardTiles(41.715, 44.827, 390, 180);
    expect(tiles.length).toBeLessThanOrEqual(6);
    for (let y = 1; y < 180; y += 15) for (let x = 1; x < 390; x += 15) {
      expect(tiles.filter(t => x >= t.left && x < t.left + t.size && y >= t.top && y < t.top + t.size)).toHaveLength(1);
    }
    expect(tiles.every(t => t.left < 390 && t.top < 180 && t.left + t.size > 0 && t.top + t.size > 0)).toBe(true);
  });
  it('rejects missing geometry and wraps the date line without invalid tile URLs', () => {
    expect(cardTiles(NaN, 44, 390, 180)).toEqual([]);
    expect(cardTiles(41, 44, 0, 180)).toEqual([]);
    expect(cardTiles(91, 44, 390, 180)).toEqual([]);
    const tiles = cardTiles(0, 180, 390, 180);
    expect(tiles.length).toBeGreaterThan(0);
    expect(tiles.every(t => { const [, x, y] = t.key.split('/').map(Number); return x >= 0 && x < 65536 && y >= 0 && y < 65536; })).toBe(true);
  });
});
