import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { App } from "./App";
import { SOURCE_CODE_URL } from "./config";

function mockFetch(ok: boolean) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: "ok" }), { status: ok ? 200 : 500 }),
    ),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("App", () => {
  it("zeigt Titel und Link zum Quellcode", () => {
    mockFetch(true);
    render(<App />);
    expect(screen.getByText("Process Mining Lernwerkzeug")).toBeInTheDocument();
    expect(screen.getByText("Vollständig mit KI erstellt")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Quellcode/ })).toHaveAttribute(
      "href",
      SOURCE_CODE_URL,
    );
  });

  it("meldet erreichbaren Server", async () => {
    mockFetch(true);
    render(<App />);
    expect(await screen.findByText("Server erreichbar")).toBeInTheDocument();
  });

  it("meldet nicht erreichbaren Server", async () => {
    mockFetch(false);
    render(<App />);
    expect(await screen.findByText("Server nicht erreichbar")).toBeInTheDocument();
  });
});
