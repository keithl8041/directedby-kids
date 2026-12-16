// Filters (SPEC 4.3). Each is a GLSL function shared by preview and export.
// Rule for every filter: no more than three flashes in any second.

export type FilterDef = {
  id: string;
  name: string;
  /** Body of `vec3 filter(vec3 c, vec2 uv, float strength, float time)`. */
  glsl: string;
};

export const FILTERS: FilterDef[] = [
  {
    id: "none",
    name: "No filter",
    glsl: "return c;",
  },
  {
    id: "black-and-white",
    name: "Black and White",
    glsl: `
      float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
      return mix(c, vec3(luma), strength);`,
  },
];

export function filterIndex(id: string | undefined): number {
  const i = FILTERS.findIndex((f) => f.id === (id ?? "none"));
  return i < 0 ? 0 : i;
}
