import { afterEach, expect, it, vi } from "vitest";
import { offlineTools } from "../frontend/src/offline";
import { getPreference, setPreference } from "../frontend/src/preferences";

afterEach(() => vi.unstubAllGlobals());

it("prepares only missing assets when switching OCR languages or repeating preparation", async () => {
  const stored = new Set<string>();
  const addAll = vi.fn(async (paths: string[]) => paths.forEach(path => stored.add(path)));
  vi.stubGlobal("caches", { open: async () => ({ addAll, match: async (path: string) => stored.has(path) }) });
  vi.stubGlobal("navigator", { serviceWorker: { controller: {} } });
  expect(await offlineTools("en", true)).toEqual({ notes: true, objects: true, text: true });
  await offlineTools("en", true);
  expect(addAll).toHaveBeenCalledTimes(1);
  await offlineTools("hi", true);
  expect(addAll).toHaveBeenLastCalledWith(["/vision/ocr/hin.traineddata"]);
});

it("keeps a session preference usable when browser storage is denied", () => {
  const denied = () => { throw new Error("Storage unavailable"); };
  vi.stubGlobal("localStorage", { getItem: denied, setItem: denied });
  expect(getPreference("drishti.test")).toBeNull();
  expect(setPreference("drishti.test", "hi")).toBe(false);
  expect(getPreference("drishti.test")).toBe("hi");
});
