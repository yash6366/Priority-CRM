import { readFile } from "node:fs/promises";
import { starterSettings } from "../app/client-setup.mjs";
import { accounts } from "../server/accounts.mjs";
import { openStorage } from "../server/storage.mjs";
import { webServer } from "../server/http.mjs";

let runtimePromise;
const servers = new Map();

async function runtime() {
  if (!runtimePromise) {
    runtimePromise = (async () => {
      const config = JSON.parse(
        await readFile(new URL("../client.json", import.meta.url), "utf8"),
      );
      const storage = await openStorage({
        max: Number(process.env.PG_POOL_MAX || 1),
      });
      const auth = accounts(storage, starterSettings(config));
      if (!(await auth.host())) {
        const code = await auth.begin(process.env.CRM_SETUP_CODE);
        if (!process.env.CRM_SETUP_CODE)
          console.log("One-time Vercel setup code (30 min) " + code);
      }
      return {
        storage,
        auth,
      };
    })();
  }
  return runtimePromise;
}

export default async function handler(req, res) {
  try {
    const host = req.headers.host;
    if (typeof host !== "string" || !/^[a-z0-9.-]+(?::\d+)?$/i.test(host)) {
      res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "Invalid request host." }));
      return;
    }
    const origin = "https://" + host;
    let server = servers.get(origin);
    if (!server) {
      const { storage, auth } = await runtime();
      server = webServer({
        storage,
        auth,
        origin,
        external: process.env.CRM_EXTERNAL === "enabled",
        aiKey: process.env.OPENAI_API_KEY,
      });
      servers.set(origin, server);
    }
    server.emit("request", req, res);
  } catch (error) {
    console.error("Vercel function initialization failed", error.code || error.name);
    if (!res.headersSent && !res.writableEnded) {
      res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "Server initialization failed." }));
    }
  }
}
