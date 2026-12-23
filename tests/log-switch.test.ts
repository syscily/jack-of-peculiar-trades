import { afterEach, describe, expect, it, vi } from "vitest";
import { readLogSwitch, rememberLogSwitch } from "@/lib/log-switch";

describe("the Instrument log's switch", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is on until it's switched off, and remembers either", () => {
    const saved = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => void saved.set(key, value),
    });
    expect(readLogSwitch()).toBe(true);
    rememberLogSwitch(false);
    expect(readLogSwitch()).toBe(false);
    rememberLogSwitch(true);
    expect(readLogSwitch()).toBe(true);
  });

  it("is on if storage is blocked", () => {
    const blocked = () => {
      throw new Error("denied");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    expect(() => rememberLogSwitch(false)).not.toThrow();
    expect(readLogSwitch()).toBe(true);
  });
});
