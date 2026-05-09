import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const scanRoots = ['src/app', 'src/shared'].map((path) => join(root, path));
const bannedPhrases = [
  '허브를 여세요',
  '경험을 시작하세요',
  '선명하게',
  '바로 해결 가능한 화면',
  'Seat exchange, clearer',
];
const oversizedFontPattern = /fontSize:\s*(\d+(?:\.\d+)?)(?!\s*[/\d])/g;
const computedFontPattern = /fontSize:\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/g;

function listFiles(directory) {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    const stats = statSync(path);

    if (stats.isDirectory()) {
      return listFiles(path);
    }

    return /\.(tsx?|jsx?)$/.test(name) ? [path] : [];
  });
}

function lineNumber(source, index) {
  return source.slice(0, index).split('\n').length;
}

function currentStyleName(source, index) {
  const prefix = source.slice(0, index);
  const match = [...prefix.matchAll(/\n\s*([A-Za-z0-9_]+):\s*\{/g)].pop();
  return match?.[1] ?? '';
}

function isAllowedLargeFont(filePath, styleName) {
  const normalizedPath = filePath.replaceAll('\\', '/');
  return normalizedPath.endsWith('/src/app/(tabs)/home.tsx') && /brand/i.test(styleName);
}

const failures = [];

for (const file of scanRoots.flatMap(listFiles)) {
  const source = readFileSync(file, 'utf8');
  const displayPath = relative(root, file);

  for (const phrase of bannedPhrases) {
    let index = source.indexOf(phrase);
    while (index !== -1) {
      failures.push(`${displayPath}:${lineNumber(source, index)} banned copy "${phrase}"`);
      index = source.indexOf(phrase, index + phrase.length);
    }
  }

  for (const match of source.matchAll(oversizedFontPattern)) {
    const size = Number(match[1]);
    const styleName = currentStyleName(source, match.index ?? 0);

    if (size > 24 && !isAllowedLargeFont(file, styleName)) {
      failures.push(`${displayPath}:${lineNumber(source, match.index ?? 0)} fontSize ${size} exceeds non-brand max 24 in style "${styleName || 'unknown'}"`);
    }
  }

  for (const match of source.matchAll(computedFontPattern)) {
    const size = Number(match[1]) / Number(match[2]);
    const styleName = currentStyleName(source, match.index ?? 0);

    if (size > 24 && !isAllowedLargeFont(file, styleName)) {
      failures.push(`${displayPath}:${lineNumber(source, match.index ?? 0)} computed fontSize ${match[1]} / ${match[2]} exceeds non-brand max 24 in style "${styleName || 'unknown'}"`);
    }
  }
}

if (failures.length > 0) {
  console.error('PODO UI guardrail violations:');
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log('PODO UI guardrails passed.');
