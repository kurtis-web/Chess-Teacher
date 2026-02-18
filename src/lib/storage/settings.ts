import { db } from "./db";

/**
 * Retrieve a setting value by key, or undefined if the key does not exist.
 */
export async function getSetting(key: string): Promise<string | undefined> {
  const row = await db.settings.get(key);
  return row?.value;
}

/**
 * Set (insert or update) a key-value setting.
 */
export async function setSetting(key: string, value: string): Promise<void> {
  await db.settings.put({ key, value });
}

/**
 * Delete a setting by key.
 */
export async function deleteSetting(key: string): Promise<void> {
  await db.settings.delete(key);
}

/**
 * Return all settings as a plain object.
 */
export async function getAllSettings(): Promise<Record<string, string>> {
  const rows = await db.settings.toArray();
  const result: Record<string, string> = {};
  for (const row of rows) {
    result[row.key] = row.value;
  }
  return result;
}
