const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const root = process.cwd();
const siteDir = path.join(root, '_site');
const forbidden = [
  'admin',
  'dashboard',
  'login',
  'logout',
  'roles',
  'permissions',
  'audit',
  'leads',
  'affiliates',
  'benchmark',
  'blog resources'
];

function buildIfMissing() {
  if (!fs.existsSync(siteDir)) {
    console.log('Running eleventy build...');
    execSync('npm run build', { stdio: 'inherit' });
  }
}

function walk(dir, files = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (entry.isFile() && full.endsWith('.html')) files.push(full);
  }
  return files;
}

function scan() {
  const results = [];
  const files = walk(siteDir);
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8').toLowerCase();
    for (const term of forbidden) {
      if (content.includes(term)) {
        results.push({ file, term });
      }
    }
  }
  return results;
}

buildIfMissing();
const hits = scan();

if (hits.length > 0) {
  console.error('Forbidden strings found in _site output:');
  hits.forEach((h) => {
    const rel = path.relative(root, h.file);
    console.error(`- ${rel}: ${h.term}`);
  });
  process.exit(1);
}

console.log('verify-build: OK (no forbidden strings found).');
