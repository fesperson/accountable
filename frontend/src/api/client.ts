// One fetch wrapper: JSON in and out, and an ApiError holding the server's message and fields.

export class ApiError extends Error {
  readonly status: number;
  readonly fields: Record<string, string>;
  /** True when the server couldn't be reached at all, as opposed to refusing the request. */
  readonly network: boolean;

  constructor(message: string, status: number, fields: Record<string, string> = {}, network = false) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fields = fields;
    this.network = network;
  }
}

export const NETWORK_MESSAGE = "Accountable's server can't be reached. Check that it's still running, then try again.";

type Method = "GET" | "POST" | "PATCH" | "DELETE";

export async function api<T>(path: string, method: Method = "GET", body?: unknown): Promise<T> {
  let reply: Response;
  try {
    reply = await fetch(`/api${path}`, {
      method,
      headers:
        body === undefined
          ? { Accept: "application/json" }
          : { Accept: "application/json", "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(NETWORK_MESSAGE, 0, {}, true);
  }
  if (reply.status === 204) return undefined as T;
  let payload: unknown;
  try {
    payload = await reply.json();
  } catch {
    payload = null;
  }
  if (!reply.ok) {
    const shaped = payload as { message?: unknown; fields?: unknown } | null;
    if (shaped && typeof shaped.message === "string") {
      const fields =
        shaped.fields && typeof shaped.fields === "object" ? (shaped.fields as Record<string, string>) : {};
      throw new ApiError(shaped.message, reply.status, fields);
    }
    // A proxy error with no body of ours means the backend isn't there
    if (reply.status >= 500) throw new ApiError(NETWORK_MESSAGE, reply.status, {}, true);
    throw new ApiError("The request couldn't be completed. Try again.", reply.status);
  }
  return payload as T;
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return "Something went wrong. Try again.";
}
