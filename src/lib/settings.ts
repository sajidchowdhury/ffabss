/**
 * Site settings reader with an in-memory cache — PROJECT_PLAN.md §10.
 * Call invalidateSettingsCache() after any admin settings mutation.
 */
import { db } from "@/lib/db";

export type SettingsMap = Record<string, string>;

type CacheEntry = { values: SettingsMap; groups: Record<string, string[]> };

const globalForSettings = globalThis as unknown as { __fabssSettingsCache?: CacheEntry | null };

export function invalidateSettingsCache(): void {
  globalForSettings.__fabssSettingsCache = null;
}

async function load(): Promise<CacheEntry> {
  const cached = globalForSettings.__fabssSettingsCache;
  if (cached) return cached;

  const rows = await db.siteSetting.findMany({ select: { key: true, value: true, group: true } });
  const values: SettingsMap = {};
  const groups: Record<string, string[]> = {};
  for (const row of rows) {
    values[row.key] = row.value;
    (groups[row.group] ??= []).push(row.key);
  }
  const entry: CacheEntry = { values, groups };
  globalForSettings.__fabssSettingsCache = entry;
  return entry;
}

export async function getSettings(): Promise<SettingsMap> {
  return (await load()).values;
}

export async function getSetting(key: string, fallback = ""): Promise<string> {
  const { values } = await load();
  return values[key] || fallback;
}

export async function getSettingsGroup(group: string): Promise<SettingsMap> {
  const { values, groups } = await load();
  const result: SettingsMap = {};
  for (const key of groups[group] ?? []) result[key] = values[key];
  return result;
}
