import { getSharedFile, type SharedFileResult } from "@/lib/shared-file.functions";

// Owner previews use the same delivery guard and expiry as other app viewers.
export async function loadSharedFile(slug: string): Promise<SharedFileResult> {
  try {
    const clean = slug.trim();
    if (!clean || !/^[A-Za-z0-9_-]{1,64}$/.test(clean)) return null;
    const result = await getSharedFile({ data: { slug: clean } });
    if (!result || "expired" in result) return result;
    if (!result.url || new URL(result.url).protocol !== "https:") return null;
    return result;
  } catch {
    return null;
  }
}