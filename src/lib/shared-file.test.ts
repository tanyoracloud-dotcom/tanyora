import { beforeEach, describe, expect, it, vi } from "vitest";
import { resolveSharedFile, type SharedFileRecord } from "./shared-file.functions";

const lookup = vi.fn();
const sign = vi.fn();
const file: SharedFileRecord = {
  name: "My photo.jpg",
  file_type: "image",
  mime: "image/jpeg",
  size: 1024,
  storage_path: "free-owner/photo.jpg",
  views: 0,
  source: "original",
  header_text: null,
  footer_text: null,
  expires_at: null,
};
beforeEach(() => {
  vi.clearAllMocks();
  sign.mockResolvedValue({ data: { signedUrl: "https://example.com/guarded-photo" } });
});
describe("installed app owner viewing", () => {
  it.each(["image", "video", "audio", "pdf", "other"])("opens an owner's %s without any premium profile lookup", async (file_type) => {
    lookup.mockResolvedValue({ data: { ...file, file_type }, error: null });
    const res = await resolveSharedFile(lookup, sign);
    expect(res).toMatchObject({ name: "My photo.jpg", file_type, url: "https://example.com/guarded-photo" });
    expect(res).not.toHaveProperty("storage_path");
    expect(res).not.toHaveProperty("owner_id");
    expect(sign).toHaveBeenCalledWith("free-owner/photo.jpg", 10800);
  });
  it("keeps an expired owner's share blocked", async () => {
    lookup.mockResolvedValue({ data: { ...file, expires_at: "2000-01-01T00:00:00Z" }, error: null });
    expect(await resolveSharedFile(lookup, sign)).toEqual({ expired: true });
    expect(sign).not.toHaveBeenCalled();
  });
  it("never substitutes an external URL when guarded signing is denied", async () => {
    lookup.mockResolvedValue({ data: file, error: null });
    sign.mockResolvedValue({ data: null, error: { message: "Blocked" } });
    expect(await resolveSharedFile(lookup, sign)).toBeNull();
  });
  it("rejects metadata errors even if a row is present", async () => {
    lookup.mockResolvedValue({ data: file, error: { message: "Denied" } });
    expect(await resolveSharedFile(lookup, sign)).toBeNull();
    expect(sign).not.toHaveBeenCalled();
  });
  it("rejects malformed expiry without signing", async () => {
    lookup.mockResolvedValue({ data: { ...file, expires_at: "invalid" }, error: null });
    expect(await resolveSharedFile(lookup, sign)).toBeNull();
    expect(sign).not.toHaveBeenCalled();
  });
  it("blocks expiry at the exact current instant", async () => {
    const clock = vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-10-27T08:00:00Z"));
    try {
      lookup.mockResolvedValue({ data: { ...file, expires_at: "2026-10-27T08:00:00Z" }, error: null });
      expect(await resolveSharedFile(lookup, sign)).toEqual({ expired: true });
      expect(sign).not.toHaveBeenCalled();
    } finally { clock.mockRestore(); }
  });
  it.each([null, {}, { signedUrl: "" }, { signedUrl: "javascript:alert(1)" }, { signedUrl: "invalid-url" }])("rejects absent or unsafe signing data %j", async data => {
    lookup.mockResolvedValue({ data: file, error: null });
    sign.mockResolvedValue({ data });
    expect(await resolveSharedFile(lookup, sign)).toBeNull();
  });
  it("never opens an external-only row instead of guarded storage", async () => {
    lookup.mockResolvedValue({ data: { ...file, storage_path: null }, error: null });
    expect(await resolveSharedFile(lookup, sign)).toBeNull();
    expect(sign).not.toHaveBeenCalled();
  });
  it.each(["metadata", "signing"])("fails closed on a thrown %s error", async operation => {
    lookup.mockResolvedValue({ data: file, error: null });
    (operation === "metadata" ? lookup : sign).mockRejectedValue(new Error("Network failed"));
    expect(await resolveSharedFile(lookup, sign)).toBeNull();
  });
});