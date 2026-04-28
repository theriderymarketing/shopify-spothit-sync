import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

/**
 * State file is a tiny JSON committed to the repo by the GitHub Actions
 * workflow. Stores the highest Shopify customer id we've already pushed to
 * Spot-Hit, plus a last-run timestamp for visibility.
 */
export async function readState(path) {
  try {
    const raw = await readFile(path, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      lastCustomerId: Number(parsed.lastCustomerId) || 0,
      lastRunAt: parsed.lastRunAt || null,
      totalSynced: Number(parsed.totalSynced) || 0,
    };
  } catch (err) {
    if (err.code === 'ENOENT') {
      return { lastCustomerId: 0, lastRunAt: null, totalSynced: 0 };
    }
    throw err;
  }
}

export async function writeState(path, state) {
  await mkdir(dirname(path), { recursive: true });
  const next = {
    lastCustomerId: Number(state.lastCustomerId) || 0,
    lastRunAt: state.lastRunAt || new Date().toISOString(),
    totalSynced: Number(state.totalSynced) || 0,
  };
  await writeFile(path, JSON.stringify(next, null, 2) + '\n', 'utf8');
  return next;
}
