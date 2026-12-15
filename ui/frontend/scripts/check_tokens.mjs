import fs from 'node:fs';
import path from 'node:path';

const srcDir = path.resolve('src');
const tokensFile = path.resolve('src/styles/tokens.css');

const violations = [];
const pattern = /#[0-9a-fA-F]{3,8}\b|rgb\(|hsl\(/g;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (/\.(ts|tsx|css|js|jsx)$/.test(entry.name)) {
      if (path.resolve(full) === tokensFile) continue;
      const content = fs.readFileSync(full, 'utf8');
      const lines = content.split('\n');
      lines.forEach((line, idx) => {
        const matches = line.match(pattern);
        if (matches) {
          violations.push(`${path.relative(srcDir, full)}:${idx + 1}: ${matches.join(', ')}`);
        }
      });
    }
  }
}

walk(srcDir);

if (violations.length > 0) {
  console.error('Raw colour token violations found outside src/styles/tokens.css:');
  for (const v of violations) console.error('  ' + v);
  process.exit(1);
}

console.log('check_tokens: OK (0 raw colour violations)');
