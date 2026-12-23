import { afterEach, describe, expect, test, vi } from "vitest";
import { api, ApiError, errorMessage, NETWORK_MESSAGE } from "./client";

function reply(status: number, body: unknown) {
  return Promise.resolve(
    new Response(body === null ? null : JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("api", () => {
  test("sends JSON and reads JSON", async () => {
    const fetchMock = vi.fn(() => reply(201, { id: 1, name: "Harbor Lane Freight" }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await api<{ id: number }>("/organizations", "POST", { name: "Harbor Lane Freight" });
    expect(result.id).toBe(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/organizations");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
    expect(init.body).toBe('{"name":"Harbor Lane Freight"}');
  });

  test("the server's message and fields reach an ApiError", async () => {
    vi.stubGlobal("fetch", () =>
      reply(422, { message: "Check the highlighted fields.", fields: { email: "Enter a valid email address." } }),
    );
    const error = await api("/contacts", "POST", {}).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toBe("Check the highlighted fields.");
    expect((error as ApiError).fields).toEqual({ email: "Enter a valid email address." });
    expect((error as ApiError).status).toBe(422);
    expect((error as ApiError).network).toBe(false);
  });

  test("a network failure is told apart from a refusal", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));
    const error = (await api("/deals").catch((e: unknown) => e)) as ApiError;
    expect(error.network).toBe(true);
    expect(error.message).toBe(NETWORK_MESSAGE);
    vi.stubGlobal("fetch", () => Promise.resolve(new Response("Bad gateway", { status: 502 })));
    const proxied = (await api("/deals").catch((e: unknown) => e)) as ApiError;
    expect(proxied.network).toBe(true);
  });

  test("204 gives nothing", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(new Response(null, { status: 204 })));
    expect(await api("/deals/1", "DELETE")).toBeUndefined();
  });
});

test("an error with no message from the server gets a general one", async () => {
  vi.stubGlobal("fetch", () => reply(400, { detail: "x" }));
  const error = (await api("/deals").catch((e: unknown) => e)) as ApiError;
  expect(error.network).toBe(false);
  expect(errorMessage(error)).toBe("The request couldn't be completed. Try again.");
  expect(errorMessage(new Error("internal detail"))).toBe("Something went wrong. Try again.");
});
