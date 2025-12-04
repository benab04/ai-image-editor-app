// scripts/copy-vercel.js
const fs = require('fs');
const path = require('path');
const src = path.resolve(process.cwd(), 'vercel.json');
const destDir = path.resolve(process.cwd(), 'dist');
const dest = path.join(destDir, 'vercel.json');

if (!fs.existsSync(src)) {
  console.log('no vercel.json in project root, skipping copy.');
  process.exit(0);
}
if (!fs.existsSync(destDir)) {
  console.error('dist directory not found. Make sure to run export first.');
  process.exit(1);
}
fs.copyFileSync(src, dest);
console.log('copied vercel.json -> dist/vercel.json');
