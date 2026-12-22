// Small helpers for dev.mjs, kept apart so they can be tested.
import net from "node:net";

/** The command names to spawn on each platform. Windows needs npm.cmd and uv.exe. */
export function commandNames(platform = process.platform) {
  const windows = platform === "win32";
  return { npm: windows ? "npm.cmd" : "npm", uv: windows ? "uv.exe" : "uv" };
}

/** Resolves true if nothing is listening on host:port. */
export function isPortFree(port, host = "127.0.0.1") {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => server.close(() => resolve(true)));
    server.listen({ port, host, exclusive: true });
  });
}

/** The first of the ports that's taken, or null. */
export async function firstTakenPort(ports, host = "127.0.0.1") {
  for (const port of ports) {
    if (!(await isPortFree(port, host))) return port;
  }
  return null;
}

/** True if version text such as "v24.1.0" is at least `major`. */
export function nodeIsRecentEnough(version, major = 24) {
  const found = /^v?(\d+)\./.exec(version);
  return Boolean(found) && Number(found[1]) >= major;
}

/** Resolves true once `url` answers with a success, or false if it hasn't within `timeoutMs`. */
export async function waitForReply(url, timeoutMs = 60_000, intervalMs = 250) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const reply = await fetch(url);
      if (reply.ok) return true;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  return false;
}
