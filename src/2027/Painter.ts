import quadVert from "./quad.vert";

export type Uniform = number | number[] | Float32Array;

/** 화면 전체를 셰이더 하나로 칠하는 작은 WebGL2 도우미. */
export class Painter {
  readonly canvas = document.createElement("canvas");
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private places = new Map<string, WebGLUniformLocation | null>();
  private textures = new Map<string, WebGLTexture>();
  private quality = Math.min(window.devicePixelRatio, 2);
  private slowFrames = 0;

  /** 번역을 시키기만 하고 기다리지 않는다. 쓰기 전에 start를 부른다. */
  constructor(fragment: string) {
    const gl = this.canvas.getContext("webgl2", { antialias: false, alpha: false });
    if (!gl) throw new Error("WebGL2 not supported");
    this.gl = gl;
    this.program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, quadVert],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error("Failed to create shader");
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(this.program, shader);
    }
    gl.linkProgram(this.program);
    gl.flush(); // 내보내지 않으면 처음 쓸 때까지 번역을 시작하지 않는다
  }

  /** 번역이 끝났는지 기다리지 않고 묻는다. */
  get translated(): boolean {
    const parallel = this.gl.getExtension("KHR_parallel_shader_compile");
    return !parallel || this.gl.getProgramParameter(this.program, parallel.COMPLETION_STATUS_KHR);
  }

  /** 번역이 덜 끝났으면 여기서 기다린다. */
  start(): void {
    const { gl } = this;
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
      const logs = (gl.getAttachedShaders(this.program) ?? []).map((s) => gl.getShaderInfoLog(s));
      throw new Error([gl.getProgramInfoLog(this.program), ...logs].filter(Boolean).join("\n"));
    }
    gl.useProgram(this.program);
  }

  /** 그래픽 카드는 처음 그릴 때 한 번 더 준비한다. 화면 밖에서 한 번 그려 둔다. */
  rehearse(): void {
    this.start();
    this.setFloats("uComb", 1, 1, new Float32Array(4));
    this.draw({});
    this.gl.flush();
  }

  destroy(): void {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
    this.canvas.remove();
  }

  fit(): void {
    const { canvas } = this;
    canvas.width = Math.round(canvas.clientWidth * this.quality);
    canvas.height = Math.round(canvas.clientHeight * this.quality);
    this.gl.viewport(0, 0, canvas.width, canvas.height);
  }

  /** 계속 버거워하는 기기에서는 해상도를 한 단계씩 낮춘다. 멈춰 있던 탭은 세지 않는다. */
  adapt(dt: number): void {
    if (dt > 0.022 && dt < 0.1) this.slowFrames++;
    else this.slowFrames = Math.max(0, this.slowFrames - 2);
    if (this.slowFrames < 60 || this.quality <= 0.8) return;
    this.slowFrames = 0;
    this.quality = Math.max(0.8, this.quality * 0.8);
    this.fit();
  }

  setImage(name: string, canvas: HTMLCanvasElement): void {
    const { gl } = this;
    this.bind(name);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  }

  setFloats(name: string, width: number, height: number, data: Float32Array): void {
    const { gl } = this;
    this.bind(name);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.FLOAT, data);
  }

  swap(a: string, b: string): void {
    const [first, second] = [this.textures.get(a), this.textures.get(b)];
    if (first) this.textures.set(b, first);
    if (second) this.textures.set(a, second);
  }

  draw(uniforms: Record<string, Uniform>): void {
    const { gl } = this;
    for (const [name, value] of Object.entries(uniforms)) {
      const at = this.place(name);
      if (typeof value === "number") gl.uniform1f(at, value);
      else if (value.length === 2) gl.uniform2fv(at, value);
      else if (value.length === 3) gl.uniform3fv(at, value);
      else gl.uniform4fv(at, value);
    }
    [...this.textures].forEach(([name, texture], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(this.place(name), unit);
    });
    gl.activeTexture(gl.TEXTURE0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private place(name: string): WebGLUniformLocation | null {
    if (!this.places.has(name)) {
      this.places.set(name, this.gl.getUniformLocation(this.program, name));
    }
    return this.places.get(name) ?? null;
  }

  private bind(name: string): void {
    const { gl } = this;
    let texture = this.textures.get(name);
    if (texture) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      return;
    }
    texture = gl.createTexture();
    this.textures.set(name, texture);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
}
