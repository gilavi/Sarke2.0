/** Data-only bridge between the local map document and React Native. */
export type Coordinate = { latitude: number; longitude: number };
export type MapPin = Coordinate & { id: string; draggable: boolean; color: string };
export type MapModel = { center: Coordinate; zoom: number; markers: MapPin[] };
export type MapMessage = { type: 'ready' } | ({ type: 'press' | 'drag' | 'marker'; id?: string } & Coordinate);

/** Validates public WebView messages before they can update a project location. */
export function parseMapMessage(raw: string): MapMessage | null {
  if (raw.length > 2048) return null;
  try {
    const value = JSON.parse(raw);
    if (value?.type === 'ready') return { type: 'ready' };
    if (!['press', 'drag', 'marker'].includes(value?.type)) return null;
    if (!Number.isFinite(value.latitude) || Math.abs(value.latitude) > 90 ||
      !Number.isFinite(value.longitude) || Math.abs(value.longitude) > 180) return null;
    if (value.type !== 'press' && typeof value.id !== 'string') return null;
    return value;
  } catch { return null; }
}

/** Escapes data embedded in an inline script; no HTML or JavaScript is accepted. */
export function scriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, c => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
}

/** Converts native longitude span to a conservative zoom for a phone viewport. */
export function zoomForDelta(delta = 0.02): number {
  return Math.max(2, Math.min(18, Math.round(Math.log2(360 / Math.max(delta, 0.001)))));
}
