// THE ONE iPHONE COMMAND, run on the Mac with the iPhone plugged in and unlocked:  npm run ios:phone
// Builds the Paper Nest app, installs it on the phone and opens it. The app shows the live link, so screen changes
// never need this again; it is only for the iPhone app's own code (the Drop button, widgets, notifications).
import { execSync } from 'node:child_process';
import { readFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

if (process.platform !== 'darwin') throw new Error('Run this on the Mac.');
const run = (c) => execSync(c, { stdio: 'inherit' });
const BUILD = join(homedir(), '.papernest', 'build');
mkdirSync(BUILD, { recursive: true });
const APP_ID = 'com.ginzgroup.papernest';

// the latest code, its packages, and the native project brought up to date
run('git checkout -- ios/App/App.xcodeproj/project.pbxproj ios/App/CapApp-SPM/Package.swift 2>/dev/null || true');
run('git pull --rebase --autostash -q origin main');
run('npm install --no-audit --no-fund --loglevel=error');
run('npx cap sync ios');

// the plugged-in iPhone
const f = join(BUILD, 'devices.json');
execSync(`xcrun devicectl list devices --json-output "${f}"`, { stdio: 'ignore' });
const phone = (JSON.parse(readFileSync(f, 'utf8')).result?.devices || [])
  .find(d => d.hardwareProperties?.platform === 'iOS' && d.connectionProperties?.tunnelState !== 'unavailable');
if (!phone) { console.log('\nNO iPHONE FOUND — plug it in, unlock it, and run this again.'); process.exit(1); }

// build, install, open — the long build output goes to a file; only errors are shown
const log = join(BUILD, 'build.log'), derived = join(BUILD, 'derived');
try {
  execSync(`xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -destination "id=${phone.hardwareProperties.udid}" -derivedDataPath "${derived}" -allowProvisioningUpdates build > "${log}" 2>&1`, { stdio: 'inherit', shell: '/bin/bash' });
} catch (e) {
  let lines = '';
  try { lines = execSync(`grep -iE "error:|FAILED|No profiles|Provisioning|denied" "${log}" | head -20`, { shell: '/bin/bash' }).toString(); } catch {}
  console.log(`\nBUILD FAILED — the reason:\n${lines || '(no error line found)'}\nThe whole log: ${log}`);
  process.exit(1);
}
run(`xcrun devicectl device install app --device ${phone.identifier} "${join(derived, 'Build/Products/Debug-iphoneos/App.app')}"`);
run(`xcrun devicectl device process launch --device ${phone.identifier} ${APP_ID}`);
console.log(`\nPaper Nest installed on ${phone.deviceProperties?.name || 'your iPhone'} and opened.`);
