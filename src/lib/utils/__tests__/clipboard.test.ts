// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copyText } from "../clipboard";

type ExecCommand = (command: string) => boolean;

function setSecureContext(secure: boolean) {
  Object.defineProperty(window, "isSecureContext", { value: secure, configurable: true });
}

function setClipboard(writeText: ((text: string) => Promise<void>) | null) {
  Object.defineProperty(navigator, "clipboard", {
    value: writeText ? { writeText } : undefined,
    configurable: true,
  });
}

function setExecCommand(impl: ExecCommand) {
  const spy = vi.fn(impl);
  Object.defineProperty(document, "execCommand", { value: spy, configurable: true });
  return spy;
}

describe("copyText", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("uses the async Clipboard API in a secure context", async () => {
    setSecureContext(true);
    const writeText = vi.fn(() => Promise.resolve());
    setClipboard(writeText);
    const exec = setExecCommand(() => true);

    await expect(copyText("https://parsory.com/scan/1")).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith("https://parsory.com/scan/1");
    expect(exec).not.toHaveBeenCalled();
  });

  it("falls back to execCommand on plain-HTTP origins and cleans up", async () => {
    setSecureContext(false);
    const writeText = vi.fn(() => Promise.resolve());
    setClipboard(writeText);
    let copiedValue: string | null = null;
    const exec = setExecCommand((command) => {
      copiedValue = document.querySelector("textarea")?.value ?? null;
      return command === "copy";
    });

    const trigger = document.createElement("button");
    document.body.appendChild(trigger);
    trigger.focus();

    await expect(copyText("http://staging.parsory.com/domain/example.com")).resolves.toBe(true);
    expect(writeText).not.toHaveBeenCalled();
    expect(exec).toHaveBeenCalledWith("copy");
    expect(copiedValue).toBe("http://staging.parsory.com/domain/example.com");
    expect(document.querySelector("textarea")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("falls back when the Clipboard API rejects (permission denied)", async () => {
    setSecureContext(true);
    setClipboard(() => Promise.reject(new DOMException("denied", "NotAllowedError")));
    const exec = setExecCommand(() => true);

    await expect(copyText("text")).resolves.toBe(true);
    expect(exec).toHaveBeenCalledWith("copy");
  });

  it("reports failure when neither path can copy", async () => {
    setSecureContext(false);
    setClipboard(null);
    setExecCommand(() => false);
    await expect(copyText("text")).resolves.toBe(false);

    setExecCommand(() => {
      throw new Error("execCommand unsupported");
    });
    await expect(copyText("text")).resolves.toBe(false);
    expect(document.querySelector("textarea")).toBeNull();
  });
});
