// Writes public/.well-known/{apple-app-site-association,assetlinks.json} from .env so the
// hosted site lets iOS/Android open gift and fundraiser links in the installed app.
// Run via `npm run web:export` (or directly). Files are skipped when their env var is unset.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo;
const dir = new URL('../public/.well-known/', import.meta.url);
mkdirSync(dir, { recursive: true });

const team = process.env.APPLE_TEAM_ID?.trim();
const aasa = new URL('apple-app-site-association', dir);
if (team) {
  const appID = `${team}.${app.ios.bundleIdentifier}`;
  writeFileSync(
    aasa,
    JSON.stringify({ applinks: { apps: [], details: [{ appID, paths: ['/gift/*', '/fund/*'] }] } }, null, 2) + '\n',
  );
  console.log(`[well-known] apple-app-site-association for ${appID}`);
} else {
  rmSync(aasa, { force: true });
  console.log('[well-known] APPLE_TEAM_ID not set: skipping apple-app-site-association');
}

const prints = (process.env.ANDROID_SHA256_CERT_FINGERPRINTS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const links = new URL('assetlinks.json', dir);
if (prints.length) {
  writeFileSync(
    links,
    JSON.stringify(
      [
        {
          relation: ['delegate_permission/common.handle_all_urls'],
          target: { namespace: 'android_app', package_name: app.android.package, sha256_cert_fingerprints: prints },
        },
      ],
      null,
      2,
    ) + '\n',
  );
  console.log(`[well-known] assetlinks.json for ${app.android.package}`);
} else {
  rmSync(links, { force: true });
  console.log('[well-known] ANDROID_SHA256_CERT_FINGERPRINTS not set: skipping assetlinks.json');
}
