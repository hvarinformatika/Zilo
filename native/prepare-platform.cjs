const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = __dirname;
const platform = process.argv[2];
if (!['android','ios'].includes(platform)) throw new Error('Specify android or ios.');
const url = new URL(process.env.ZILO_SERVER_URL || 'https://invalid.invalid');
if (!process.env.ZILO_SERVER_URL || url.protocol !== 'https:' || url.username || url.password ||
    url.pathname !== '/' || url.search || url.hash) {
  throw new Error('Set ZILO_SERVER_URL to the trusted HTTPS origin of your Zilo deployment (no path).');
}
const config = {
  appId: 'com.zilo.reader',
  appName: 'Zilo',
  webDir: 'www',
  server: { url: url.origin, cleartext: false }
};
fs.writeFileSync(path.join(root, 'capacitor.config.json'), JSON.stringify(config, null, 2));
const cliPackage = require('@capacitor/cli/package.json');
const cap = path.resolve(root, 'node_modules', '@capacitor', 'cli', typeof cliPackage.bin === 'string' ? cliPackage.bin : cliPackage.bin.cap);
const run = args => execFileSync(process.execPath, [cap, ...args], {cwd: root, stdio: 'inherit'});
if (!fs.existsSync(path.join(root, platform))) run(['add', platform]);
if (platform === 'android') {
const target = path.join(root, 'android/app/src/main/java/com/zilo/reader');
fs.mkdirSync(target, {recursive: true});
for (const name of ['MainActivity.java', 'ZiloMonetPlugin.java']) {
  fs.copyFileSync(path.join(root, 'android-template', name), path.join(target, name));
}
}
run(['sync', platform]);
