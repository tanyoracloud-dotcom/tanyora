import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const slugInput = z.object({
  slug: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/),
});

export type SharedFileRecord = {
  name: string;
  file_type: string;
  mime: string | null;
  size: number;
  storage_path: string | null;
  views: number;
  source: string;
  header_text: string | null;
  footer_text: string | null;
  expires_at: string | null;
};

export type SharedFileResult =
  | null
  | { expired: true }
  | {
      name: string;
      file_type: string;
      mime: string | null;
      size: number;
      views: number;
      source: string;
      header_text: string | null;
      footer_text: string | null;
      expires_at: string | null;
      url: string;
    };

export async function resolveSharedFile(
  lookup: () => Promise<{ data: SharedFileRecord | null; error: unknown }>,
  sign: (path: string, ttlSeconds: number) => Promise<{ data: { signedUrl?: string } | null; error?: unknown }>,
): Promise<SharedFileResult> {
  try {
    const { data: file, error } = await lookup();
    if (error || !file) return null;
    if (file.expires_at !== null) {
      const expiry = Date.parse(file.expires_at);
      if (!Number.isFinite(expiry)) return null;
      if (expiry <= Date.now()) return { expired: true };
    }
    if (!file.storage_path) return null;
    const { data, error: signingError } = await sign(file.storage_path, 3 * 3600);
    if (signingError || !data?.signedUrl || new URL(data.signedUrl).protocol !== "https:") return null;
    return {
      name: file.name,
      file_type: file.file_type,
      mime: file.mime,
      size: file.size,
      views: file.views,
      source: file.source,
      header_text: file.header_text,
      footer_text: file.footer_text,
      expires_at: file.expires_at,
      url: data.signedUrl,
    };
  } catch {
    return null;
  }
}

export const getSharedFile = createServerFn({ method: "POST" })
  .inputValidator((input: { slug: string }) => slugInput.parse(input))
  .handler(async ({ data }): Promise<SharedFileResult> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return resolveSharedFile(
      async () => {
        const res = await supabaseAdmin
          .from("files")
          .select("name,file_type,mime,size,storage_path,views,source,header_text,footer_text,expires_at")
          .eq("slug", data.slug)
          .maybeSingle();
        return { data: res.data as SharedFileRecord | null, error: res.error };
      },
      async (path, ttl) => {
        const res = await supabaseAdmin.storage.from("files").createSignedUrl(path, ttl);
        return { data: res.data, error: res.error };
      },
    );
  });