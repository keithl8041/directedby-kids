// Filters (SPEC 4.3). Each is a GLSL function shared by preview and export.
// Rule for every filter: no more than three flashes in any second.

export type FilterDef = {
  id: string;
  name: string;
  /** Body of `vec3 filter(vec3 c, vec2 uv, float strength, float time)`. */
  glsl: string;
};

// Helpers every filter can use. `tex` is the finished picture, `texel` one pixel, and
// `at(uv)` reads it at a position in the frame (y down, like `uv`).
export const FILTER_HELPERS = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 at(vec2 p) { return texture(tex, vec2(p.x, 1.0 - p.y)).rgb; }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`;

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
      return mix(c, vec3(luma(c)), strength);`,
  },
  {
    // Sepia, grain, a dark edge and the odd scratch. The flicker is a slow, small
    // change in brightness (1.3 a second, 4%), well under three flashes a second.
    id: "old-film",
    name: "Old Film",
    glsl: `
      float l = luma(c);
      vec3 sepia = vec3(l * 1.07, l * 0.88, l * 0.62) + vec3(0.04, 0.02, 0.0);
      float frame = floor(time * 18.0);
      float grain = (hash(uv * 900.0 + frame) - 0.5) * 0.12;
      float d = distance(uv, vec2(0.5));
      float vignette = smoothstep(0.85, 0.35, d);
      float flicker = 1.0 + 0.04 * sin(time * 6.2831 * 1.3);
      float scratchX = hash(vec2(frame, 3.0));
      float scratch = hash(vec2(frame, 7.0)) > 0.7 ? smoothstep(0.0015, 0.0, abs(uv.x - scratchX)) * 0.35 : 0.0;
      vec3 old = (sepia + grain) * vignette * flicker + scratch;
      return mix(c, old, strength);`,
  },
  {
    // Warm and bright, with a soft glow from the top left like late sunshine.
    id: "sunny",
    name: "Sunny",
    glsl: `
      vec3 warm = c * vec3(1.12, 1.03, 0.86) + vec3(0.03, 0.02, 0.0);
      float l = luma(warm);
      warm = mix(vec3(l), warm, 1.25);
      float glow = smoothstep(1.1, 0.0, distance(uv, vec2(0.15, 0.1))) * 0.22;
      warm += vec3(1.0, 0.8, 0.45) * glow;
      return mix(c, warm, strength);`,
  },
  {
    // Soft focus, pale pastel colours and a misty white edge.
    id: "dream",
    name: "Dream",
    glsl: `
      vec3 soft = vec3(0.0);
      for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.785398;
        soft += at(uv + vec2(cos(a), sin(a)) * texel * 6.0);
      }
      soft = soft / 8.0;
      vec3 glow = max(c, soft);
      vec3 pastel = mix(glow, vec3(1.0, 0.92, 0.98), 0.18) + vec3(0.04, 0.0, 0.06);
      float edge = smoothstep(0.45, 0.8, distance(uv, vec2(0.5)));
      vec3 dream = mix(pastel, vec3(1.0, 0.97, 1.0), edge * 0.7);
      return mix(c, dream, strength);`,
  },
];

/** The filters directors can choose, in order. */
export const CHOOSABLE_FILTERS = FILTERS.filter((f) => f.id !== "none");

export function filterIndex(id: string | undefined): number {
  const i = FILTERS.findIndex((f) => f.id === (id ?? "none"));
  return i < 0 ? 0 : i;
}
