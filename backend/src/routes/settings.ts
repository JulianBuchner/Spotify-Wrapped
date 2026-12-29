import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { prisma } from "../db";

// ---------------------------------------------------------------------------
// /api/settings: accent colour and language of a person, on all devices. Same
// contract as server/routes/settings.ts in the repo App-Design, which the
// frontend is made from. The theme belongs to the device and stays in the browser.
// ---------------------------------------------------------------------------

const LANGUAGES = ["de", "en"];

/** Every setting with its check; null takes it back to the standard. */
const VALID: Record<string, (value: unknown) => boolean> = {
  accentColor: (v) => v === null || (typeof v === "string" && /^#[0-9a-f]{6}$/.test(v)),
  language: (v) => LANGUAGES.includes(v as string),
};

/**
 * The hub sets X-Hub-User and removes the one a client sends; the backend only listens on
 * loopback. Without the hub (dev) everybody is the same person.
 */
function userOf(request: FastifyRequest): string {
  const header = request.headers["x-hub-user"];
  return (Array.isArray(header) ? header[0] : header)?.trim() || "local";
}

async function readSettings(user: string) {
  const rows = await prisma.userSetting.findMany({ where: { user } });
  const stored = new Map(rows.map((r) => [r.key, r.value]));
  return { accentColor: stored.get("accentColor") ?? null, language: stored.get("language") ?? "de" };
}

const settingsRoutes: FastifyPluginAsync = async (app) => {
  app.get("/api/settings", async (request) => readSettings(userOf(request)));

  /** Only the given settings change. */
  app.patch("/api/settings", async (request, reply) => {
    const user = userOf(request);
    const body = request.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return reply.status(400).send({ error: "bad_request", message: "A JSON object is needed." });
    }
    const changes = Object.entries(body as Record<string, unknown>);
    for (const [key, value] of changes) {
      if (!Object.prototype.hasOwnProperty.call(VALID, key) || !VALID[key]!(value)) {
        return reply
          .status(400)
          .send({ error: "bad_request", message: `Invalid setting: ${key}`, details: { [key]: "invalid" } });
      }
    }
    await prisma.$transaction(
      changes.map(([key, value]) =>
        value === null
          ? prisma.userSetting.deleteMany({ where: { user, key } })
          : prisma.userSetting.upsert({
              where: { user_key: { user, key } },
              create: { user, key, value: String(value) },
              update: { value: String(value) },
            })
      )
    );
    return readSettings(user);
  });
};

export default settingsRoutes;
