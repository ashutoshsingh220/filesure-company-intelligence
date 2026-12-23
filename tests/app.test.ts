// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/app/App";

interface FetchResponse {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}

let container: HTMLDivElement;
let root: Root;

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

async function renderApp() {
  await act(async () => {
    root.render(createElement(App));
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe("App company heading states", () => {
  it("shows a neutral loading heading while the data request is pending", async () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise<FetchResponse>(() => undefined)));

    await renderApp();

    expect(container.querySelector("h1")?.textContent).toBe("Loading company data…");
    expect(container.textContent).not.toContain("Tarangini Packaging Private Limited");
  });

  it("shows a neutral unavailable heading and a readable error when loading fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 503, json: async () => null } satisfies FetchResponse));

    await renderApp();

    expect(container.querySelector("h1")?.textContent).toBe("Company data unavailable");
    expect(container.textContent).not.toContain("Tarangini Packaging Private Limited");
    const alert = container.querySelector('[role="alert"]');
    expect(alert).not.toBeNull();
    expect(alert?.textContent).toContain("Company data could not be loaded");
    expect(alert?.textContent).toContain("HTTP 503");
  });

  it("shows the company name supplied by successfully loaded data", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ company: "Correct Source Company Limited", filings: [] }),
    } satisfies FetchResponse));

    await renderApp();

    expect(container.querySelector("h1")?.textContent).toBe("Correct Source Company Limited");
    expect(container.textContent).toContain("No filing records are available");
  });
});
