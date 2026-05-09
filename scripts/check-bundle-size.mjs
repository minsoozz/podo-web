import { gzipSync } from 'node:zlib';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const distDir = join(root, 'dist');

const budgets = {
  maxTotalBytes: Number(process.env.BUNDLE_BUDGET_TOTAL_BYTES ?? 2_500_000),
  maxJavaScriptBytes: Number(process.env.BUNDLE_BUDGET_JS_BYTES ?? 1_900_000),
  maxJavaScriptGzipBytes: Number(process.env.BUNDLE_BUDGET_JS_GZIP_BYTES ?? 550_000),
};

function listFiles(directory) {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    const stats = statSync(path);

    if (stats.isDirectory()) {
      return listFiles(path);
    }

    return [path];
  });
}

function formatKiB(bytes) {
  return `${(bytes / 1024).toFixed(1)} KiB`;
}

let files;

try {
  files = listFiles(distDir);
} catch (error) {
  console.error(`Bundle size check could not read ${relative(root, distDir)}. Run "npm run build" first.`);
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}

const metrics = files.reduce(
  (accumulator, file) => {
    const size = statSync(file).size;
    const relativePath = relative(root, file);
    const isJavaScript = file.endsWith('.js');

    accumulator.totalBytes += size;

    if (isJavaScript) {
      const contents = readFileSync(file);
      const gzipBytes = gzipSync(contents, { level: 9 }).length;

      accumulator.jsBytes += size;
      accumulator.jsGzipBytes += gzipBytes;
      accumulator.jsFiles.push({
        path: relativePath,
        rawBytes: size,
        gzipBytes,
      });
    }

    return accumulator;
  },
  {
    totalBytes: 0,
    jsBytes: 0,
    jsGzipBytes: 0,
    jsFiles: [],
  },
);

metrics.jsFiles.sort((left, right) => right.rawBytes - left.rawBytes);

const failures = [];

if (metrics.totalBytes > budgets.maxTotalBytes) {
  failures.push(`total dist size ${formatKiB(metrics.totalBytes)} exceeds budget ${formatKiB(budgets.maxTotalBytes)}`);
}

if (metrics.jsBytes > budgets.maxJavaScriptBytes) {
  failures.push(`total JavaScript size ${formatKiB(metrics.jsBytes)} exceeds budget ${formatKiB(budgets.maxJavaScriptBytes)}`);
}

if (metrics.jsGzipBytes > budgets.maxJavaScriptGzipBytes) {
  failures.push(`total gzipped JavaScript size ${formatKiB(metrics.jsGzipBytes)} exceeds budget ${formatKiB(budgets.maxJavaScriptGzipBytes)}`);
}

console.log('Bundle size summary');
console.log(`- total dist: ${formatKiB(metrics.totalBytes)}`);
console.log(`- total js raw: ${formatKiB(metrics.jsBytes)}`);
console.log(`- total js gzip: ${formatKiB(metrics.jsGzipBytes)}`);

if (metrics.jsFiles.length > 0) {
  console.log('- largest js files:');
  for (const file of metrics.jsFiles.slice(0, 5)) {
    console.log(`  ${file.path} raw=${formatKiB(file.rawBytes)} gzip=${formatKiB(file.gzipBytes)}`);
  }
}

if (failures.length > 0) {
  console.error('Bundle size budget failed:');
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log('Bundle size budget passed.');
