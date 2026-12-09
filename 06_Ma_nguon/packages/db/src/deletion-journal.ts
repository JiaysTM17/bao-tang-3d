import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { sha256Hex } from "@bt3d/domain";
import type { DeletionJournalEntry } from "./types.js";

export interface TombstoneLine {
  subjectTokenHash: string;
  visitorSessionId: string;
  deletedAt: string;
  batchId: string;
}

export const DELETION_JOURNAL_RETENTION_DAYS = 28;

export async function appendDeletionJournal(params: {
  journalDir: string;
  batchId: string;
  tombstone: TombstoneLine;
  now?: Date;
}): Promise<DeletionJournalEntry> {
  const now = params.now ?? new Date();
  const dateFolder = now.toISOString().slice(0, 10);
  const relKey = `deletion-journal/${dateFolder}/${params.batchId}.ndjson`;
  const absPath = path.join(params.journalDir, relKey);
  await mkdir(path.dirname(absPath), { recursive: true });

  const ndjsonLine = `${JSON.stringify(params.tombstone)}\n`;
  await writeFile(absPath, ndjsonLine, { encoding: "utf8", flag: "a" });
  const fileBytes = await readFile(absPath);
  const checksum = sha256Hex(fileBytes);
  const expiresAt = new Date(
    now.getTime() + DELETION_JOURNAL_RETENTION_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();

  return {
    id: `dj_${params.batchId}`,
    journalKey: relKey,
    sha256: checksum,
    expiresAt,
    createdAt: now.toISOString(),
  };
}

export async function readRecentTombstones(
  journalDir: string,
  cutoffDate: Date = new Date(Date.now() - DELETION_JOURNAL_RETENTION_DAYS * 24 * 60 * 60 * 1000),
): Promise<TombstoneLine[]> {
  const root = path.join(journalDir, "deletion-journal");
  const entries: TombstoneLine[] = [];
  let folders: string[];
  try {
    folders = await readdir(root);
  } catch {
    return entries;
  }

  for (const folder of folders.sort()) {
    const folderDate = new Date(`${folder}T00:00:00Z`);
    if (Number.isNaN(folderDate.getTime()) || folderDate < cutoffDate) continue;
    const files = await readdir(path.join(root, folder));
    for (const file of files.filter((f) => f.endsWith(".ndjson"))) {
      const content = await readFile(path.join(root, folder, file), "utf8");
      for (const line of content.split("\n")) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        entries.push(JSON.parse(trimmed) as TombstoneLine);
      }
    }
  }
  return entries;
}
