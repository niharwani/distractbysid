import { asc, eq } from "drizzle-orm";
import type { Db } from "../db/client";
import { homeBlocks } from "../db/schema";
import { DEFAULTS } from "./defaults";
import { BLOCK_KINDS, type BlockKind, type ParsedHomeBlock } from "./types";

// Fetch home blocks ordered by position. Unknown kinds are skipped so a
// future deprecation can't crash prod; disabled rows can be excluded via
// `onlyEnabled`.
export async function listHomeBlocks(db: Db, opts: { onlyEnabled?: boolean } = {}): Promise<ParsedHomeBlock[]> {
  const rows = await db
    .select()
    .from(homeBlocks)
    .orderBy(asc(homeBlocks.position));

  const parsed: ParsedHomeBlock[] = [];
  for (const row of rows) {
    if (opts.onlyEnabled && !row.enabled) continue;
    if (!BLOCK_KINDS.includes(row.kind as BlockKind)) continue;

    let data;
    try {
      data = JSON.parse(row.content);
    } catch {
      data = DEFAULTS[row.kind as BlockKind];
    }

    parsed.push({
      id: row.id,
      position: row.position,
      enabled: Boolean(row.enabled),
      block: { kind: row.kind as BlockKind, data } as ParsedHomeBlock["block"],
    });
  }
  return parsed;
}

export async function getHomeBlock(db: Db, id: number): Promise<ParsedHomeBlock | null> {
  const row = await db.select().from(homeBlocks).where(eq(homeBlocks.id, id)).limit(1);
  if (!row[0]) return null;
  if (!BLOCK_KINDS.includes(row[0].kind as BlockKind)) return null;
  let data;
  try {
    data = JSON.parse(row[0].content);
  } catch {
    data = DEFAULTS[row[0].kind as BlockKind];
  }
  return {
    id: row[0].id,
    position: row[0].position,
    enabled: Boolean(row[0].enabled),
    block: { kind: row[0].kind as BlockKind, data } as ParsedHomeBlock["block"],
  };
}
