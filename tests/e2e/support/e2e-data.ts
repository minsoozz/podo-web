import { randomInt } from 'node:crypto';

let uniqueCounter = 0;

function nextUniqueSeed() {
  uniqueCounter += 1;
  return `${Date.now().toString(36)}-${process.pid.toString(36)}-${uniqueCounter.toString(36)}`;
}

export function uniqueText(prefix: string, maxLength?: number) {
  const value = `${prefix}-${nextUniqueSeed()}`;

  if (!maxLength || value.length <= maxLength) {
    return value;
  }

  return value.slice(0, maxLength);
}

export function uniquePhoneNumber() {
  uniqueCounter += 1;
  const workerIndex = Number(process.env.TEST_WORKER_INDEX ?? '0');
  const numericSeed =
    (Date.now() + process.pid + workerIndex * 1_000_000 + uniqueCounter + randomInt(0, 100_000)) % 100_000_000;
  return `010${String(numericSeed).padStart(8, '0')}`;
}
