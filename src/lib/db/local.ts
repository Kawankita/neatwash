import "server-only";

import { promises as fs } from "node:fs";
import path from "node:path";
import { createSeedData, type DatabaseShape } from "@/lib/seed";

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "neatwash.json");

interface DbGlobal {
  __neatwash?: {
    data: DatabaseShape | null;
    queue: Promise<unknown>;
  };
}

const globalStore = globalThis as unknown as DbGlobal;

function store() {
  if (!globalStore.__neatwash) {
    globalStore.__neatwash = { data: null, queue: Promise.resolve() };
  }
  return globalStore.__neatwash;
}

async function writeFileAtomic(data: DatabaseShape) {
  await fs.mkdir(DATA_DIR, { recursive: true, mode: 0o700 });
  const tmp = `${DATA_FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), { encoding: "utf8", mode: 0o600 });
  await fs.rename(tmp, DATA_FILE);
}

async function load(): Promise<DatabaseShape> {
  const state = store();
  if (state.data) return state.data;

  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw) as DatabaseShape;
    if (Array.isArray(parsed.orders) && Array.isArray(parsed.services)) {
      state.data = parsed;
      return parsed;
    }
  } catch {
    // First run or unreadable store: fall through to seeding.
  }

  const seeded = createSeedData();
  state.data = seeded;
  await writeFileAtomic(seeded).catch(() => undefined);
  return seeded;
}

/** Read-only access to the local JSON store. Treat the returned object as immutable. */
export async function readLocalDb(): Promise<DatabaseShape> {
  return load();
}

/**
 * Serialized read-modify-write. The callback may mutate `db` in place; the
 * updated snapshot is persisted before the promise resolves.
 */
export async function mutateLocalDb<T>(mutator: (db: DatabaseShape) => T | Promise<T>): Promise<T> {
  const state = store();
  const task = state.queue.then(async () => {
    const db = await load();
    const result = await mutator(db);
    await writeFileAtomic(db);
    return result;
  });
  state.queue = task.then(
    () => undefined,
    () => undefined,
  );
  return task;
}

export async function resetLocalDbForTests() {
  const state = store();
  state.data = createSeedData();
  await writeFileAtomic(state.data);
}
