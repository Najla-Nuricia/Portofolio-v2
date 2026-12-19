import { validateSeed } from "emdash/seed";
import { expect, test } from "vitest";
import seed from "../seed/seed.json";

test("EmDash accepts the initial portfolio and its content", () => {
  expect(validateSeed(seed).errors).toEqual([]);
});

test("each project references tools present in the initial import", () => {
  const tools = seed.content.tools.map(({ id }) => `$ref:${id}`);
  for (const project of seed.content.projects) {
    expect(tools).toEqual(expect.arrayContaining(project.data.tools));
  }
});
