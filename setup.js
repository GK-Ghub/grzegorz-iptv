/**
 * IPTV Player - Setup Script
 * 
 * Run this from your project folder:
 *   node setup.js
 * 
 * Or double-click setup.bat instead.
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const PROJECT_DIR = 'C:/Users/kuzma/Desktop/IPTV';
const M3U_SOURCE = 'C:/Users/kuzma/Downloads/tv_channels_5c789c3dc7_plus.m3u';
const M3U_DEST = path.join(PROJECT_DIR, 'tv_channels_5c789c3dc7_plus.m3u');

console.log('========================================');
console.log('  IPTV Player - Setup Script');
console.log('========================================\n');

// Step 1: Copy M3U file
console.log('[1/3] Copying M3U file...');
try {
  if (!fs.existsSync(M3U_SOURCE)) {
    console.error('\n✗ Source file not found:', M3U_SOURCE);
    console.log('\nPlease copy your .m3u file to:');
    console.log('  C:\\Users\\kuzma\\Downloads\\');
    console.log('Then run this script again.\n');
    process.exit(1);
  }
  
  fs.copyFileSync(M3U_SOURCE, M3U_DEST);
  const stats = fs.statSync(M3U_DEST);
  console.log(`  ✓ Copied successfully (${(stats.size / 1024 / 1024).toFixed(2)} MB)\n`);
} catch (err) {
  console.error('✗ Error copying M3U file:', err.message, '\n');
  process.exit(1);
}

// Step 2: Install npm dependencies
console.log('[2/3] Installing npm dependencies...');
try {
  execSync('npm install', { 
    cwd: PROJECT_DIR, 
    stdio: 'inherit' 
  });
  console.log('  ✓ Dependencies installed successfully\n');
} catch (err) {
  console.error('\n✗ npm install failed.');
  console.log('Make sure Node.js is installed (run: node --version)\n');
  process.exit(1);
}

// Step 3: Summary
console.log('[3/3] Setup complete!\n');
console.log('========================================');
console.log('  To start the app, run:');
console.log('');
console.log('  cd ' + PROJECT_DIR);
console.log('  npm run dev');
console.log('');
console.log('  Then open: http://localhost:5173');
console.log('========================================\n');
