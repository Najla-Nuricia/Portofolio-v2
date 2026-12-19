import { getEmDashCollection } from "emdash";
import type { Project } from "../../emdash-env";

export function imageUrl(image: Project["cover"]) {
  return image.src ?? `/_emdash/api/media/file/${image.meta?.storageKey}`;
}

export async function getProjects() {
  const { entries, error } = await getEmDashCollection("projects", {
    orderBy: { start_date: "desc" },
  });
  if (error) throw error;
  return entries;
}

export type ProjectEntry = Awaited<ReturnType<typeof getProjects>>[number];

export async function getPortfolio() {
  const [profile, work, projects, education, artworks] = await Promise.all([
    getEmDashCollection("profile", { limit: 1 }),
    getEmDashCollection("experience", { orderBy: { position: "asc" } }),
    getProjects(),
    getEmDashCollection("education", { orderBy: { position: "asc" } }),
    getEmDashCollection("artworks", { orderBy: { featured: "desc", position: "asc" } }),
  ]);
  for (const result of [profile, work, education, artworks]) {
    if (result.error) throw result.error;
  }
  return {
    settings: profile.entries[0]?.data,
    work: work.entries,
    projects,
    education: education.entries,
    art: artworks.entries.map(({ id, data }) => ({
      id,
      name: data.title,
      src: imageUrl(data.image),
      featured: !!data.featured,
    })),
  };
}
