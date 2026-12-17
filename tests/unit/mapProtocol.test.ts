import { describe, expect, it } from 'vitest';
import { parseMapMessage, scriptJson } from '../../components/maps/mapProtocol';

describe('map bridge', () => {
  it('rejects malformed, out of bounds and non-coordinate messages', () => {
    for (const raw of ['null', '{', '{}', JSON.stringify({ type: 'press', latitude: 91, longitude: 0 }), JSON.stringify({ type: 'press', latitude: '41', longitude: 44 }), JSON.stringify({ type: 'drag', latitude: 41, longitude: 44 }), ' '.repeat(2049)]) expect(parseMapMessage(raw)).toBeNull();
  });
  it('accepts coordinates without losing precision', () => {
    const value = { type: 'drag', id: '0', latitude: 41.71234567, longitude: 44.82345678 };
    expect(parseMapMessage(JSON.stringify(value))).toEqual(value);
  });
  it('prevents script termination while round-tripping bridge data', () => {
    const input = { color: '</script><script>alert(1)</script>&\u2028' };
    const serialized = scriptJson(input);
    expect(serialized).not.toContain('<');
    expect(JSON.parse(serialized)).toEqual(input);
  });
});
