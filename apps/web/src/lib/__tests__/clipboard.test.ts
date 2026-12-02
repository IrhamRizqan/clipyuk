import { afterEach, describe, expect, it, vi } from "vitest";
import { copyTextToClipboard } from "../clipboard";

describe("copyTextToClipboard", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("writes via navigator.clipboard when document is focused", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    vi.stubGlobal("document", { hasFocus: () => true });

    const ok = await copyTextToClipboard("halo windah");

    expect(ok).toBe(true);
    expect(writeText).toHaveBeenCalledWith("halo windah");
  });

  it("does not throw NotAllowedError when document is unfocused and fallback fails", async () => {
    const writeText = vi
      .fn()
      .mockRejectedValue(new DOMException("Document is not focused.", "NotAllowedError"));
    const remove = vi.fn();
    const textarea = {
      value: "",
      style: {} as Record<string, string>,
      setAttribute: vi.fn(),
      select: vi.fn(),
      remove,
    };
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    vi.stubGlobal("document", {
      hasFocus: () => false,
      body: { appendChild: vi.fn() },
      createElement: vi.fn(() => textarea),
      execCommand: vi.fn(() => false),
    });

    const ok = await copyTextToClipboard("prompt live");

    expect(ok).toBe(false);
    expect(writeText).not.toHaveBeenCalled();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("falls back to execCommand copy when navigator.clipboard rejects", async () => {
    const writeText = vi
      .fn()
      .mockRejectedValue(new DOMException("Document is not focused.", "NotAllowedError"));
    const remove = vi.fn();
    const textarea = {
      value: "",
      style: {} as Record<string, string>,
      setAttribute: vi.fn(),
      select: vi.fn(),
      remove,
    };
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    vi.stubGlobal("document", {
      hasFocus: () => true,
      body: { appendChild: vi.fn() },
      createElement: vi.fn(() => textarea),
      execCommand: vi.fn(() => true),
    });

    const ok = await copyTextToClipboard("fallback text");

    expect(ok).toBe(true);
    expect(textarea.value).toBe("fallback text");
    expect(textarea.select).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
