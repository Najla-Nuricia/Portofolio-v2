import { timingSafeEqual } from "node:crypto";
import { R2Storage } from "@emdash-cms/cloudflare/storage/r2";
import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import { OptionsRepository } from "emdash";
import { getDb } from "emdash/runtime";
import { applySeed, loadSeed } from "emdash/seed";
import type portfolio from "../../../seed/seed.json";

const checkpoint = "portfolio:initial-import";
const tables = [
  "ec_profile",
  "ec_tools",
  "ec_projects",
  "ec_experience",
  "ec_education",
  "ec_artworks",
] as const;

function matchesKey(header: string | null, key: string): boolean {
  if (!header) return false;
  const encoder = new TextEncoder();
  const actual = encoder.encode(header);
  const expected = encoder.encode(`Bearer ${key}`);
  if (actual.byteLength !== expected.byteLength) return false;
  return timingSafeEqual(actual, expected);
}

export const POST: APIRoute = async ({ request }) => {
  const key = env.PORTFOLIO_IMPORT_KEY;
  if (!key || !matchesKey(request.headers.get("authorization"), key)) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  const db = await getDb();
  const options = new OptionsRepository(db);
  const step = await options.get<number | "done">(checkpoint);
  if (step === "done") {
    return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  }

  const seed = await loadSeed();
  const content = seed.content!;
  const { projects, tools, profile, ...rest } = content;
  if (step === null) {
    // Even unpublished or trashed entries mean the editor owns this database.
    const checks = await env.DATABASE.batch(
      tables.map((table) => env.DATABASE.prepare(`SELECT 1 FROM ${table} LIMIT 1`)),
    );
    const existing = checks.some((result) => result.results.length > 0);
    if (existing || (await options.get("emdash:setup_complete"))) {
      await options.set(checkpoint, "done");
      return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
    }
    await options.setIfAbsent(checkpoint, 0);
  }

  // Resolve tool references in each project batch. Publish the profile last.
  const index = step ?? 0;
  const project = projects[index];
  if (project) {
    const mediaFiles: Record<string, string> = {};
    // EmDash otherwise treats a failed remote download as a nullable image.
    const data = structuredClone(
      project.data,
    ) as (typeof portfolio.content.projects)[number]["data"];
    const images = [data.cover, ...(data.gallery ?? []).map((item) => item.image)];
    await Promise.all(
      images.map(async (image) => {
        const url = new URL(image.$media.url);
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Cannot import ${url.pathname}: ${response.status}`);
        const file = url.pathname.split("/").pop()!;
        mediaFiles[file] = (await response.bytes()).toBase64();
        Reflect.deleteProperty(image.$media, "url");
        Object.assign(image.$media, { file });
      }),
    );
    await applySeed(
      db,
      { ...seed, content: { tools, projects: [{ ...project, data }] } },
      {
        includeContent: true,
        onConflict: "skip",
        storage: new R2Storage(env.ART_BUCKET),
        mediaFiles,
      },
    );
    await options.set(checkpoint, index + 1);
    return Response.json(
      { project: project.slug, completed: index + 1, total: projects.length },
      { status: 202, headers: { "Cache-Control": "no-store" } },
    );
  }

  await applySeed(
    db,
    { ...seed, content: { ...rest, profile } },
    { includeContent: true, onConflict: "skip" },
  );
  await options.set(checkpoint, "done");
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
};
