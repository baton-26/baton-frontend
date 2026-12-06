import "server-only";
import { randomUUID } from "node:crypto";
import {
  link,
  mkdir,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";
/** 작업 폴더 내의 가장 최근에 완전히 저장된 버전을 읽는다. */
export async function latestRevision<T>(
  directory: string | undefined,
  initial: T,
): Promise<T> {
  if (!directory) return initial;
  let names: string[];
  try {
    names = await readdir(directory);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return initial;
    throw error;
  }
  const revision = names.reduce(
    (max, name) =>
      /^\d+\.json$/.test(name) ? Math.max(max, parseInt(name, 10)) : max,
    0,
  );
  return revision
    ? JSON.parse(await readFile(join(directory, revision + ".json"), "utf8"))
    : initial;
}

/** 동시에 저장해도 먼저 확정된 버전에서 다시 적용하도록 완성한 파일을 원자적으로 공개한다. */
export async function updateRevision<T extends { revision: number }>(
  directory: string,
  initial: T,
  update: (state: T) => T,
): Promise<T> {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  for (;;) {
    const before = await latestRevision(directory, initial);
    const next = update(before);
    if (next === before) return before;
    const after = { ...next, revision: before.revision + 1 };
    const stage = join(directory, randomUUID() + ".tmp");
    await writeFile(stage, JSON.stringify(after), { mode: 0o600, flag: "wx" });
    try {
      await link(stage, join(directory, after.revision + ".json"));
      return after;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    } finally {
      await rm(stage, { force: true });
    }
  }
}
