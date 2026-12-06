// Prepares out/web for the Capacitor Android build:
// - writes the runtime settings.js that index.html expects (Docker renders this
//   from settings.js.template via envsubst; the Android build has no server)
// - removes source maps so they are not shipped inside the APK
import { readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const webDir = fileURLToPath(new URL('../out/web', import.meta.url));
const settingsFile = fileURLToPath(new URL('../out/web/settings.js', import.meta.url));

writeFileSync(
    settingsFile,
    [
        '/* Generated for the Android build by scripts/prepare-android.mjs */',
        'window.ANALYTICS_DISABLED = "true";',
        '',
    ].join('\n'),
    'utf8',
);

let removed = 0;
for (const entry of readdirSync(webDir, { recursive: true })) {
    if (typeof entry === 'string' && entry.endsWith('.map')) {
        rmSync(join(webDir, entry), { force: true });
        removed += 1;
    }
}

console.log(`Wrote ${settingsFile} and removed ${removed} source map(s).`);
