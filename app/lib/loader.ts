import type { ZodType } from "zod";
import { manifestSchema, tableSchema, timelineSchema, videoMapSchema, type GroupTable, type Timeline, type VideoMap } from "./schemas";

export async function fetchValidated<T>(path: string, schema: ZodType<T>): Promise<T> {
  const res = await fetch(`/data/${path}`);
  if (!res.ok) throw new Error(`Could not load ${path} (${res.status})`);
  const parsed = schema.safeParse(await res.json());
  if (!parsed.success) throw new Error(`${path} failed validation: ${parsed.error.issues[0]?.message ?? "invalid"}`);
  return parsed.data;
}

export interface DemoData { ch1: Timeline; ch2: Timeline; table: GroupTable; video: VideoMap }

export async function loadDemo(): Promise<DemoData> {
  await fetchValidated("manifest.json", manifestSchema);
  const [ch1, ch2, table, video] = await Promise.all([
    fetchValidated("demo/ch1_signals.json", timelineSchema),
    fetchValidated("demo/ch2_signals.json", timelineSchema),
    fetchValidated("demo/group_e_table.json", tableSchema),
    fetchValidated("demo/video_map.json", videoMapSchema),
  ]);
  return { ch1, ch2, table, video };
}
