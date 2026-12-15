/**
 * Plays one of the kappa's "stacked alpha" clips (kappa_<action>.<width>.mp4) on a clear canvas.
 *
 * A stacked clip is an ordinary H.264 MP4 twice as tall as the picture: the top half is the picture with its
 * colour already multiplied by alpha (black where the kappa is not), the bottom half is the alpha as grey.
 * A tiny WebGL shader puts the halves back together. H.264 is decoded by the phone's video hardware in every
 * browser (Safari too), so this is far lighter than VP9-with-alpha WebM or animated WebP.
 *
 * Framework-free: the app's <Clip> can call it from an effect and call `stop()` in the cleanup.
 *
 *   const clip = playStacked(box, "/animations/mascot/kappa_joy.240.mp4", { loop: false, onEnded, onFirstFrame });
 *   if (!clip) showTheStill();          // no WebGL: keep the still picture
 *   ...
 *   clip?.stop();
 *
 * Pick the width from how big the kappa is drawn: the smallest of 240 / 480 / 960 that is at least
 * `size * devicePixelRatio` (size = the CSS width of the 480 x 390 box), e.g. `pickWidth(size)`.
 */

export type StackedWidth = 240 | 480 | 960;

export const pickWidth = (cssWidth: number, dpr = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1): StackedWidth =>
  cssWidth * dpr <= 240 ? 240 : cssWidth * dpr <= 480 ? 480 : 960;

export type StackedOptions = {
  /** Repeat (idle, walk, think, sleep) or play once and hold the last frame (everything else). */
  loop?: boolean;
  /** The clip reached its end (once-only clips). */
  onEnded?: () => void;
  /** The first frame is on the canvas: the moment to hide the still or the clip underneath. */
  onFirstFrame?: () => void;
  /** The browser refused to play (for example iOS in Low Power Mode): keep the still picture. */
  onBlocked?: () => void;
};

export type StackedClip = { video: HTMLVideoElement; canvas: HTMLCanvasElement; stop: () => void };

const VERTEX = `attribute vec2 p; varying vec2 uv;
void main() { uv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }`;

// Top half: premultiplied colour. Bottom half: alpha. The small lift keeps H.264's near-black noise out of the
// clear area; min() keeps every colour within its alpha (premultiplied output).
const FRAGMENT = `precision mediump float; varying vec2 uv; uniform sampler2D t;
void main() {
  vec3 c = texture2D(t, vec2(uv.x, uv.y * 0.5)).rgb;
  float a = texture2D(t, vec2(uv.x, 0.5 + uv.y * 0.5)).g;
  a = clamp((a - 0.02) / 0.96, 0.0, 1.0);
  gl_FragColor = vec4(min(c, vec3(a)), a);
}`;

export function playStacked(container: HTMLElement, src: string, options: StackedOptions = {}): StackedClip | null {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl) return null;

  const fill = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;";
  canvas.style.cssText = fill;
  const video = document.createElement("video");
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.setAttribute("playsinline", "");
  video.loop = !!options.loop;
  video.preload = "auto";
  video.src = src;
  // The video has to be in the page, or Chrome pauses it to save power ("video-only background media").
  // It sits under the canvas, invisible; the canvas shows the picture.
  video.style.cssText = fill + "opacity:0;";
  container.appendChild(video);
  container.appendChild(canvas);

  const shader = (type: number, source: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  };
  const program = gl.createProgram()!;
  gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  let stopped = false;
  let first = true;
  let frameRequest = 0;
  const hasFrameCallback = "requestVideoFrameCallback" in video;

  const draw = () => {
    if (stopped) return;
    if (video.readyState >= 2 && video.videoWidth) {
      const w = video.videoWidth;
      const h = video.videoHeight / 2;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (first) {
        first = false;
        options.onFirstFrame?.();
      }
    }
    next();
  };
  // Draw once per new video frame (30 a second at most); without requestVideoFrameCallback, once per screen frame.
  const next = () => {
    if (stopped) return;
    if (hasFrameCallback) frameRequest = video.requestVideoFrameCallback(draw);
    else frameRequest = requestAnimationFrame(draw);
  };

  const ended = () => {
    // A once-only clip holds its last frame (standing): draw it one more time, then report.
    if (!video.loop) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    options.onEnded?.();
  };
  video.addEventListener("ended", ended);
  video.play().then(next, () => options.onBlocked?.());

  return {
    video,
    canvas,
    stop() {
      stopped = true;
      if (hasFrameCallback) video.cancelVideoFrameCallback(frameRequest);
      else cancelAnimationFrame(frameRequest);
      video.removeEventListener("ended", ended);
      video.pause();
      video.removeAttribute("src");
      video.load();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      video.remove();
      canvas.remove();
    },
  };
}
