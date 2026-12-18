// One WebGL2 renderer for preview and export (CLAUDE.md: one rendering path).
// Per frame: a blurred, cover-fitted copy fills the frame; the whole picture
// sits on top, contain-fitted; then the filter runs over the result.
import { containRect, coverRect } from "../film/film.ts";
import { FILTERS, FILTER_HELPERS, filterIndex } from "./filters.ts";

type Canvas = HTMLCanvasElement | OffscreenCanvas;
type Source = TexImageSource;

const QUAD_VS = `#version 300 es
in vec2 pos;
uniform vec4 rect;      // destination x, y, w, h in 0..1, y down
out vec2 uv;
void main() {
  uv = pos;
  vec2 p = rect.xy + pos * rect.zw;
  gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
}`;

const PLACE_FS = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D tex;
uniform vec2 texel;     // 1 / texture size, for blurring
uniform float blur;     // 0 = sharp
uniform float dim;
uniform bool flipY;
uniform bool keepAlpha;
uniform int turn;       // quarter turns clockwise to show the stored picture upright (phones store portrait sideways)
out vec4 color;
void main() {
  vec2 t = flipY ? vec2(uv.x, 1.0 - uv.y) : uv;
  // Where this point of the upright picture is in the stored one.
  if (turn == 1) t = vec2(t.y, 1.0 - t.x);
  else if (turn == 2) t = vec2(1.0 - t.x, 1.0 - t.y);
  else if (turn == 3) t = vec2(1.0 - t.y, t.x);
  vec3 c = vec3(0.0);
  if (blur > 0.0) {
    float total = 0.0;
    for (int x = -3; x <= 3; x++) for (int y = -3; y <= 3; y++) {
      float w = exp(-float(x * x + y * y) / 8.0);
      c += texture(tex, t + vec2(float(x), float(y)) * texel * blur).rgb * w;
      total += w;
    }
    c /= total;
  } else {
    c = texture(tex, t).rgb;
  }
  color = vec4(c * dim, keepAlpha ? texture(tex, t).a : 1.0);
}`;

function filterFs(): string {
  const cases = FILTERS.map((f, i) => `vec3 filter${i}(vec3 c, vec2 uv, float strength, float time) { ${f.glsl} }`).join("\n");
  const pick = FILTERS.map((_, i) => `if (filterId == ${i}) c = filter${i}(c, uv, strength, time);`).join("\n  ");
  return `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D tex;
uniform int filterId;
uniform float strength;
uniform float time;
uniform vec2 texel;
out vec4 color;
${FILTER_HELPERS}
${cases}
void main() {
  vec2 t = vec2(uv.x, 1.0 - uv.y);
  vec3 c = texture(tex, t).rgb;
  ${pick}
  color = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;
}

function compile(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram {
  const program = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("WebGL shader failed");
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader error");
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "pos");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "link error");
  return program;
}

type Target = { fb: WebGLFramebuffer; tex: WebGLTexture; width: number; height: number };

export type FrameOptions = {
  sourceWidth: number;
  sourceHeight: number;
  filterId?: string | undefined;
  strength?: number | undefined;
  /** Film time in seconds, for filters that move. */
  time: number;
  /** A caption to lay over the picture after the filter. Re-uploaded only when the key changes. */
  overlay?: { source: Source; key: string } | undefined;
  /**
   * Degrees clockwise to turn the frame to show it upright, from the clip's rotation flag.
   * Phones store portrait video sideways. A <video> element turns it already, so the preview
   * passes 0; frames decoded for export pass the clip's rotation. sourceWidth and sourceHeight
   * are the upright size.
   */
  rotation?: 0 | 90 | 180 | 270 | undefined;
};

export class Renderer {
  private gl: WebGL2RenderingContext;
  private place: WebGLProgram;
  private filter: WebGLProgram;
  private source: WebGLTexture;
  private small: Target;
  private blurred: Target;
  private composite: Target;

  constructor(readonly canvas: Canvas, readonly width: number, readonly height: number) {
    canvas.width = width;
    canvas.height = height;
    const gl = canvas.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: false }) as WebGL2RenderingContext | null;
    if (!gl) throw new Error("This laptop can't run WebGL2");
    this.gl = gl;
    this.place = compile(gl, QUAD_VS, PLACE_FS);
    this.filter = compile(gl, QUAD_VS, filterFs());
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.source = this.texture();
    // The blurred background is made at 1/8 size, then stretched. Cheap enough for software WebGL.
    const sw = Math.max(16, Math.round(width / 8));
    const sh = Math.max(16, Math.round(height / 8));
    this.small = this.target(sw, sh);
    this.blurred = this.target(sw, sh);
    this.composite = this.target(width, height);
  }

  private texture(): WebGLTexture {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  private target(width: number, height: number): Target {
    const gl = this.gl;
    const tex = this.texture();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { fb, tex, width, height };
  }

  private draw(program: WebGLProgram, to: Target | null, tex: WebGLTexture, rect: { x: number; y: number; width: number; height: number }, outW: number, outH: number, set: (loc: (n: string) => WebGLUniformLocation | null) => void) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.fb ?? null);
    gl.viewport(0, 0, to?.width ?? this.width, to?.height ?? this.height);
    gl.useProgram(program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    const loc = (n: string) => gl.getUniformLocation(program, n);
    gl.uniform1i(loc("tex"), 0);
    gl.uniform4f(loc("rect"), rect.x / outW, rect.y / outH, rect.width / outW, rect.height / outH);
    set(loc);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /** Uploads a full-frame picture (a title card or a caption) once, and reuses it while `key` stays the same. */
  private uploadFlat(target: "card" | "overlay", source: Source, key: string): WebGLTexture {
    const gl = this.gl;
    const cached = this.flat[target];
    if (cached && cached.key === key) return cached.tex;
    const tex = cached?.tex ?? this.texture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    this.flat[target] = { tex, key };
    return tex;
  }

  private flat: Partial<Record<"card" | "overlay", { tex: WebGLTexture; key: string }>> = {};

  /** Draws a title card that fills the frame. No filter: words stay crisp. */
  renderCard(card: Source, key: string) {
    const gl = this.gl;
    const tex = this.uploadFlat("card", card, key);
    gl.disable(gl.BLEND);
    this.draw(this.place, null, tex, { x: 0, y: 0, width: this.width, height: this.height }, this.width, this.height, (loc) => {
      gl.uniform1f(loc("blur"), 0);
      gl.uniform1f(loc("dim"), 1);
      gl.uniform1i(loc("flipY"), 0);
      gl.uniform1i(loc("keepAlpha"), 0);
      gl.uniform1i(loc("turn"), 0);
    });
  }

  /** Lays a full-frame picture with see-through parts (a caption) over what's already drawn. */
  private renderOverlay(overlay: Source, key: string) {
    const gl = this.gl;
    const tex = this.uploadFlat("overlay", overlay, key);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    this.draw(this.place, null, tex, { x: 0, y: 0, width: this.width, height: this.height }, this.width, this.height, (loc) => {
      gl.uniform1f(loc("blur"), 0);
      gl.uniform1f(loc("dim"), 1);
      gl.uniform1i(loc("flipY"), 0);
      gl.uniform1i(loc("keepAlpha"), 1);
      gl.uniform1i(loc("turn"), 0);
    });
    gl.disable(gl.BLEND);
  }

  /** Draws one finished frame to the canvas. */
  render(frame: Source, o: FrameOptions) {
    const gl = this.gl;
    gl.disable(gl.BLEND);
    gl.bindTexture(gl.TEXTURE_2D, this.source);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, frame);

    const W = this.width;
    const H = this.height;
    const turn = ((o.rotation ?? 0) / 90) | 0;
    const fg = containRect(o.sourceWidth, o.sourceHeight, W, H);
    const fills = fg.width >= W - 1 && fg.height >= H - 1;

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.composite.fb);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!fills) {
      const s = this.small;
      const bg = coverRect(o.sourceWidth, o.sourceHeight, s.width, s.height);
      this.draw(this.place, s, this.source, bg, s.width, s.height, (loc) => {
        gl.uniform1f(loc("blur"), 0);
        gl.uniform1f(loc("dim"), 1);
        gl.uniform1i(loc("flipY"), 0);
        gl.uniform1i(loc("keepAlpha"), 0);
        gl.uniform1i(loc("turn"), turn);
      });
      this.draw(this.place, this.blurred, s.tex, { x: 0, y: 0, width: s.width, height: s.height }, s.width, s.height, (loc) => {
        gl.uniform2f(loc("texel"), 1 / s.width, 1 / s.height);
        gl.uniform1f(loc("blur"), 1.5);
        gl.uniform1f(loc("dim"), 0.55);
        gl.uniform1i(loc("flipY"), 1);
        gl.uniform1i(loc("keepAlpha"), 0);
        gl.uniform1i(loc("turn"), 0);
      });
      this.draw(this.place, this.composite, this.blurred.tex, { x: 0, y: 0, width: W, height: H }, W, H, (loc) => {
        gl.uniform1f(loc("blur"), 0);
        gl.uniform1f(loc("dim"), 1);
        gl.uniform1i(loc("flipY"), 1);
        gl.uniform1i(loc("keepAlpha"), 0);
        gl.uniform1i(loc("turn"), 0);
      });
    }
    this.draw(this.place, this.composite, this.source, fg, W, H, (loc) => {
      gl.uniform1f(loc("blur"), 0);
      gl.uniform1f(loc("dim"), 1);
      gl.uniform1i(loc("flipY"), 0);
      gl.uniform1i(loc("keepAlpha"), 0);
      gl.uniform1i(loc("turn"), turn);
    });

    this.draw(this.filter, null, this.composite.tex, { x: 0, y: 0, width: W, height: H }, W, H, (loc) => {
      gl.uniform1i(loc("filterId"), filterIndex(o.filterId));
      gl.uniform1f(loc("strength"), o.strength ?? 1);
      gl.uniform1f(loc("time"), o.time);
      gl.uniform2f(loc("texel"), 1 / W, 1 / H);
    });
    if (o.overlay) this.renderOverlay(o.overlay.source, o.overlay.key);
  }
}
