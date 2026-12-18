// SEND THE iPHONE APP TO TESTFLIGHT, run on the Mac:  npm run ios:ship
// Builds Paper Nest for the App Store and uploads it to App Store Connect, where it appears under TestFlight
// after Apple finishes processing it (usually 10–30 minutes). Needs the app record made once in App Store Connect
// (bundle ID com.ginzgroup.papernest) and your Apple ID signed in to Xcode (Xcode → Settings → Accounts).
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

if (process.platform !== 'darwin') throw new Error('Run this on the Mac.');
const run = (c) => execSync(c, { stdio: 'inherit', shell: '/bin/bash' });
const SHIP = join(homedir(), '.papernest', 'ship');
rmSync(SHIP, { recursive: true, force: true });
mkdirSync(SHIP, { recursive: true });
const TEAM = 'Z3X6P4YXUA';

// the latest code, its packages, and the native project brought up to date
run('git checkout -- ios/App/App.xcodeproj/project.pbxproj ios/App/CapApp-SPM/Package.swift 2>/dev/null || true');
run('git pull --rebase --autostash -q origin main');
run('npm install --no-audit --no-fund --loglevel=error');
run('npx cap sync ios');

// every upload needs a bigger build number than the last; the time does that (the app and its widgets share it)
const d = new Date(), p = (n) => String(n).padStart(2, '0');
const BUILD_NO = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}`;
const archive = join(SHIP, 'PaperNest.xcarchive'), log = join(SHIP, 'build.log');

const step = (label, cmd) => {
  console.log(`\n${label}…`);
  try { execSync(`${cmd} > "${log}" 2>&1`, { stdio: 'inherit', shell: '/bin/bash' }); }
  catch (e) {
    const lines = existsSync(log) ? readFileSync(log, 'utf8').split('\n').filter((l) => /error:|ERROR|No profiles|requires a provisioning|not found|App Store Connect/i.test(l)).slice(0, 12).join('\n') : '';
    console.log(`\n${label.toUpperCase()} FAILED — the reason:\n${lines || '(no error line found)'}\nThe whole log: ${log}`);
    process.exit(1);
  }
};

step('Building for the App Store', `xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release -destination "generic/platform=iOS" -archivePath "${archive}" -allowProvisioningUpdates CURRENT_PROJECT_VERSION=${BUILD_NO} archive`);

const opts = join(SHIP, 'ExportOptions.plist');
writeFileSync(opts, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>upload</string>
  <key>teamID</key><string>${TEAM}</string>
  <key>signingStyle</key><string>automatic</string>
  <key>manageAppVersionAndBuildNumber</key><false/>
</dict></plist>`);

step('Uploading to App Store Connect', `xcodebuild -exportArchive -archivePath "${archive}" -exportOptionsPlist "${opts}" -exportPath "${join(SHIP, 'export')}" -allowProvisioningUpdates`);

console.log(`\nUploaded Paper Nest 1.0 (${BUILD_NO}). It shows in App Store Connect → Paper Nest → TestFlight once Apple has processed it (usually 10–30 minutes).`);
