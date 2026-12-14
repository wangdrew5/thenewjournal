import fragment from "./water.frag?raw";
import { boatWidth } from "./landscape";

const vertex = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(uv*2.-1.,0.,1.);
}`;

// One triangle, only over the lake. No Three.js or reader assets in the opening scene.
export function makeWater(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false, powerPreference: "low-power" });
  if (!gl) return;
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  const clock = gl.getUniformLocation(program, "time");
  const touch = gl.getUniformLocation(program, "touch");
  gl.uniform3f(touch, 0, 0, -100);
  return {
    resize(source: HTMLCanvasElement, width: number) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.uniform1f(gl.getUniformLocation(program, "aspect"), width / 1000);
      gl.uniform1f(gl.getUniformLocation(program, "boat"), boatWidth(width) / 1000);
    },
    draw(t: number) {
      gl.uniform1f(clock, t);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    ripple(x: number, y: number, t: number) { gl.uniform3f(touch, x, y, t); },
    dispose() {
      gl.useProgram(null);
      gl.deleteTexture(texture);
      gl.deleteProgram(program);
    },
  };
}
