import { useEffect, useRef } from 'react';

interface Props {
  /** Subtle neutral/gold tint intensity. */
  intensity?: number;
}

/**
 * Low-contrast WebGL glass-card / light-refraction backdrop sitting quietly
 * behind editorial copy. Pauses when off-screen, caps DPR for mobile, and
 * falls back gracefully if WebGL is unavailable or prefers-reduced-motion is set.
 */
export function AmbientGlassCanvas({ intensity = 1 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) return;

    const vsSrc = `
      attribute vec2 aPos;
      void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
    `;
    const fsSrc = `
      precision highp float;
      uniform vec2 uRes;
      uniform float uTime;
      uniform vec2 uMouse;
      uniform float uIntensity;

      mat2 rot(float a) {
        float c = cos(a), s = sin(a);
        return mat2(c, -s, s, c);
      }

      float sdRoundBox(vec2 p, vec2 b, float r) {
        vec2 q = abs(p) - b + r;
        return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
      }

      float glassCard(vec2 uv, vec2 center, vec2 size, float angle, float blur) {
        vec2 p = uv - center;
        p = rot(angle) * p;
        float d = sdRoundBox(p, size, 0.045);
        float edge = exp(-abs(d) * blur) * 0.65;
        float fill = smoothstep(0.03, -0.04, d) * 0.14;
        float grad = smoothstep(-size.y, size.y, p.y) * 0.6 + 0.4;
        return (edge + fill) * grad;
      }

      void main() {
        vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
        vec2 m = (uMouse - 0.5) * 0.16;

        float t = uTime * 0.22;
        float g1 = glassCard(uv + m * 0.7, vec2(0.28 + sin(t) * 0.06, 0.04 + cos(t * 0.8) * 0.05), vec2(0.36, 0.52), 0.28 + sin(t * 0.6) * 0.08, 42.0);
        float g2 = glassCard(uv - m * 0.45, vec2(-0.34 + cos(t * 0.7) * 0.05, -0.14 + sin(t * 0.9) * 0.06), vec2(0.28, 0.42), -0.35 + cos(t * 0.5) * 0.07, 50.0);
        float g3 = glassCard(uv + m * 1.1, vec2(0.04 + sin(t * 1.1) * 0.04, 0.24 + cos(t * 0.6) * 0.04), vec2(0.42, 0.22), 0.12 - sin(t * 0.4) * 0.05, 62.0);

        vec3 base = vec3(0.02, 0.02, 0.02);
        vec3 neutral = vec3(0.76, 0.75, 0.72);
        vec3 gold = vec3(0.898, 0.725, 0.298);

        // Subtle curved gold rim highlight on foreground glass card
        float rim = smoothstep(0.35, 0.95, g1) * 0.16 + smoothstep(0.25, 0.9, g3) * 0.12;
        vec3 col = base + neutral * (g1 * 0.14 + g2 * 0.12 + g3 * 0.09) + gold * rim * 0.55;

        // Soft ambient radial vignette
        float vig = smoothstep(1.25, 0.15, length(uv));
        col *= mix(0.3, 1.0, vig) * uIntensity;
        gl_FragColor = vec4(col, 0.85);
      }
    `;

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return null;
      return s;
    };

    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return;
    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, 'uRes');
    const uTime = gl.getUniformLocation(prog, 'uTime');
    const uMouse = gl.getUniformLocation(prog, 'uMouse');
    const uIntensity = gl.getUniformLocation(prog, 'uIntensity');

    let mx = 0.5;
    let my = 0.5;
    let tmx = 0.5;
    let tmy = 0.5;
    let visible = true;
    let raf = 0;
    let t = 4.0;
    let last = performance.now();

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 640 ? 1.25 : 1.75);
      canvas.width = Math.max(2, Math.round(r.width * dpr));
      canvas.height = Math.max(2, Math.round(r.height * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();

    const draw = () => {
      gl.useProgram(prog);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, t);
      gl.uniform2f(uMouse, mx, my);
      gl.uniform1f(uIntensity, intensity);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    const onMove = (e: PointerEvent) => {
      tmx = e.clientX / window.innerWidth;
      tmy = 1 - e.clientY / window.innerHeight;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('resize', resize, { passive: true });

    const io = new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      if (visible) last = performance.now();
    });
    io.observe(canvas);

    draw();
    if (!reduced) {
      const tick = (now: number) => {
        raf = requestAnimationFrame(tick);
        if (!visible) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        t += dt;
        mx += (tmx - mx) * (1 - Math.exp(-dt * 4));
        my += (tmy - my) * (1 - Math.exp(-dt * 4));
        draw();
      };
      raf = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('resize', resize);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [intensity]);

  return <canvas ref={canvasRef} className="ed-glass-canvas" aria-hidden="true" />;
}
