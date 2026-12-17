import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { expect, it } from 'vitest';
const source = ts.transpileModule(readFileSync('app.config.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
function config(env: Record<string, string>) {
  const exports = {} as any;
  new Function('exports', 'process', source)(exports, { env });
  return exports.default;
}
it('keeps the OSM OTA compatible with installed Android 1.2.2 without a Maps key', () => {
  const android = config({ APP_ENV: 'production', SARKE_PLATFORM: 'android' });
  expect(android.version).toBe('1.2.2');
  expect(android.runtimeVersion).toEqual({ policy: 'appVersion' });
  expect(android.android.versionCode).toBe(7);
  expect(android.android.package).toBe('ge.sarke2.app');
  expect(android.extra.eas.projectId).toBe('14e23efd-e215-4bb7-8ddd-963aa15622da');
  expect(android.android.config?.googleMaps?.apiKey).toBeUndefined();
});
it('preserves the separate default/iOS release', () => {
  const ios = config({ APP_ENV: 'production' });
  expect(ios.version).toBe('1.2.1');
  expect(ios.extra.eas.projectId).toBe('ab800403-36c4-4673-8dd8-dfc75b66d14b');
});
