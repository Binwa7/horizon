import { addProtocol } from 'maplibre-gl';

/**
 * Map label glyphs are bundled as one JSON file of base64 protobuf ranges and
 * served through a custom protocol, so the app works on any static host.
 */
export const GLYPHS_URL = 'horizon-glyphs://{fontstack}/{range}';

let glyphs: Promise<Record<string, string>> | undefined;

export function registerGlyphs() {
  addProtocol('horizon-glyphs', async (params) => {
    glyphs ??= fetch(new URL('fonts/glyphs.json', document.baseURI)).then((r) => {
      if (!r.ok) throw new Error(`glyphs.json: HTTP ${r.status}`);
      return r.json();
    });
    const range = /(\d+-\d+)$/.exec(params.url)?.[1] ?? '';
    const b64 = (await glyphs)[range];
    if (!b64) throw new Error(`No glyphs for range ${range}`);
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { data: bytes.buffer };
  });
}
