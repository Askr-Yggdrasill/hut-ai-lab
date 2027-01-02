/* Glyphs are sampled locally. The display uses additive point sprites with a Canvas 2D fallback. */
// The form is live before the flight assets and the display font finish loading.
// Only the last valid word needs to survive startup or a lost WebGL context.
const particleText = (() => {
  const input = document.getElementById('word');
  const form = document.getElementById('words');
  const canvas = document.getElementById('particles');
  const state = { word: 'HUT', rasterize, onSubmit: null };

  function rasterize(word) {
    const mask = document.createElement('canvas');
    mask.width = 1040;
    mask.height = 430;
    const pen = mask.getContext('2d', { willReadFrequently: true });
    const latin = /^[A-Za-z0-9 ]+$/.test(word);
    pen.font = latin ? 'italic 400 300px Bodoni, serif'
      : '600 300px "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
    if (latin) pen.letterSpacing = '12px';
    const metrics = pen.measureText(word);
    const boxW = metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight;
    const boxH = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
    if (!(boxW > 0 && boxH > 0)) return;
    const fit = Math.min(1000 / boxW, 392 / boxH);
    pen.scale(fit, fit);
    const ox = 12/fit + metrics.actualBoundingBoxLeft, oy = 12/fit + metrics.actualBoundingBoxAscent;
    pen.fillText(word, ox, oy);
    if (latin) {
      pen.lineWidth = 3.36;
      pen.strokeText(word, ox, oy);
    }
    const pixels = pen.getImageData(0, 0, mask.width, mask.height).data;
    // Store only occupied pixel indices, ordered left to right for the flight trail.
    const locations = new Uint32Array(mask.width * mask.height);
    let hits = 0;
    for (let x = 0; x < mask.width; x++) {
      for (let j = x; j < locations.length; j += mask.width) {
        if (pixels[j*4+3] > 112) locations[hits++] = j;
      }
    }
    if (!hits) return;
    return { latin, boxW, boxH, fit, locations, hits, stride: mask.width };
  }

  input.addEventListener('input', () => input.setCustomValidity(''));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const word = input.value.trim();
    const tooLong = Array.from(word).length > 10;
    const glyph = word && !tooLong && rasterize(word);
    if (!glyph) {
      input.setCustomValidity(tooLong ? '最多输入 10 个字' : '请输入可见的文字');
      input.reportValidity();
      return;
    }
    state.word = input.value = word;
    canvas.setAttribute('aria-label', '发光粒子组成的 ' + word);
    state.onSubmit?.(glyph);
    input.blur();
  });
  return state;
})();

function createParticleSignature(site) {
  const { $, mobile, motion, trace } = site;
  const section = $('#lab');
  const canvas = $('#particles');
  const random = Math.random;
  const pointer = { x: 0, y: 0, fromX: 0, fromY: 0, active: false, touch: false, down: false };
  const pulse = { x: 0, y: 0, start: -10 };
  const props = { w: 0, h: 0, ratio: 1, count: 0, clock: 0, glyphHeight: 0 };
  let loadedWord, contextLost = false;
  let visible = false, frame = 0, last = 0, releaseTimer = 0;
  // Keep the glyph anchors fixed. Both renderers use the same offsets (CSS px)
  // and velocities (CSS px/s), independent of device pixel ratio.
  let points, offset, velocity, furrow, renderer, pending;
  let moving = false, tapped = false;
  // Twenty-four moments of the actual flight form the source of the lettering.
  const ribbon=new Float32Array(48);
  let writing=2;
  const vertex = `
    precision highp float;
    attribute vec2 anchor, offset;
    attribute vec4 seeds;
    uniform vec2 viewport;
    uniform vec3 pulse;
    uniform float ratio, time, scale, writing;
    uniform vec2 ribbon[24];
    varying vec3 hue;
    varying float energy, core;
    void main(){
      float a = seeds.x * 6.283185;
      vec2 dir = vec2(cos(a), sin(a));
      vec2 pos = anchor + offset;
      float phase = time * (.54 + seeds.z * .86) + a;
      float wander = .54 + 6.7 * pow(seeds.y, 6.);
      pos += vec2(cos(phase), sin(phase * 1.24)) * wander * scale;
      float appear=1.;
      if(writing<1.3){
        float birth=.082+.627*anchor.x/viewport.x+.107*seeds.w;
        float s=clamp((writing-birth)*2.87,0.,1.);
        vec2 origin=ribbon[int(floor(birth*23.))];
        pos=mix(origin,pos,s*(2.-s))+dir*viewport.y*.076*sin(3.14159*s)*seeds.y;
        appear=smoothstep(0.,.27,s);
      }
      // A tap sends light through the lettering, without clearing a second hole.
      vec2 wave = pos - pulse.xy;
      float dist = length(wave);
      float front = (dist - pulse.z * viewport.x * .74) / max(35., viewport.y * .094);
      float strength = exp(-front * front) * (1. - smoothstep(.12, 1.1, pulse.z));
      gl_Position = vec4((pos / viewport * 2. - 1.) * vec2(1., -1.), 0., 1.);
      float star = pow(seeds.z, 21.);
      float twinkle = .68 + .32 * sin(phase * 3.3);
      // Tighten the halo of displaced grains so the ridges retain texture.
      float ridge = min(1., length(offset) / 32.);
      gl_PointSize = max(2., (6. + 7. * seeds.w + 28. * star) * scale * ratio * (.8 + twinkle * .3) * (1. - .16 * ridge));
      core = .064 + .069 * seeds.w + .025 * star;
      energy = appear*((.59 + seeds.w * .44) * (.71 + .41 * twinkle) + strength * .34);
      hue = mix(vec3(.132,.267,1.), vec3(.42,.64,1.), seeds.x);
      hue = mix(hue, vec3(.45,.31,1.), smoothstep(.6,.9, pos.x / viewport.x) * seeds.y);
    }`;
  const fragment = `
    precision mediump float;
    varying vec3 hue;
    varying float energy, core;
    void main() {
      float r = length(gl_PointCoord * 2. - 1.);
      float dotLight = 1. - smoothstep(core * .52, core, r);
      float glow = pow(max(1. - r, 0.), 2.34) * .45;
      vec3 col = (dotLight * (.67 + hue * .7) + hue * glow * 1.46) * energy;
      gl_FragColor = vec4(col, min(1., (dotLight + glow) * energy));
    }`;

  function compile(gl) {
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    const program = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    return () => {
      if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return null;
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
      return gpuRenderer(gl, program);
    };
  }

  function gpuRenderer(gl, program) {
    gl.useProgram(program);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const [key, size, byteOffset] of [['anchor', 2, 0], ['seeds', 4, 8]]) {
      const location = gl.getAttribLocation(program, key);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 24, byteOffset);
    }
    const shifts = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, shifts);
    const shift = gl.getAttribLocation(program, 'offset');
    gl.enableVertexAttribArray(shift);
    gl.vertexAttribPointer(shift, 2, gl.FLOAT, false, 0, 0);
    const u = {};
    for (const name of ['ratio','time','scale','viewport','pulse','writing','ribbon[0]']) {
      u[name] = gl.getUniformLocation(program, name);
    }
    return {
      load() {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, shifts);
        gl.bufferData(gl.ARRAY_BUFFER, offset, gl.DYNAMIC_DRAW);
        gl.uniform2f(u.viewport, props.w, props.h);
        gl.uniform1f(u.ratio, props.ratio);
        gl.uniform1f(u.scale, props.scale);
      },
      update() {
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, offset);
      },
      draw() {
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform3f(u.pulse, pulse.x, pulse.y, props.clock - pulse.start);
        gl.uniform1f(u.time, props.clock);
        gl.uniform1f(u.writing, writing);
        if(writing<1.3)gl.uniform2fv(u['ribbon[0]'],ribbon);
        gl.drawArrays(gl.POINTS, 0, props.count);
      }
    };
  }

  function cpuRenderer() {
    const ctx = canvas.getContext('2d');
    const lights = ['#2c6bff','#32baff','#7146ff','#245aff'].map(color => {
      const sprite = document.createElement('canvas');
      sprite.width = sprite.height = 48;
      const c = sprite.getContext('2d');
      const gradient = c.createRadialGradient(24,24,0,24,24,24);
      gradient.addColorStop(0, '#ffffff');
      gradient.addColorStop(.09, '#c3eeffff');
      gradient.addColorStop(.17, color + '82');
      gradient.addColorStop(.4, color + '30');
      gradient.addColorStop(1, color + '00');
      c.fillStyle = gradient;
      c.fillRect(0,0,48,48);
      return sprite;
    });
    return {
      load() {
        ctx.setTransform(props.ratio,0,0,props.ratio,0,0);
        ctx.globalCompositeOperation = 'lighter';
      },
      draw() {
        const {w,h,scale,clock} = props;
        const age = clock - pulse.start;
        ctx.clearRect(0,0,w,h);
        for (let i = 0, j = 0; i < points.length; i += 6, j += 2) {
          const a = points[i+2] * Math.PI * 2, b = points[i+3], c = points[i+4], d = points[i+5];
          const phase = clock * (.54 + c * .86) + a;
          const wander = (.9 + 9 * b ** 5) * scale;
          let x = points[i] + offset[j] + Math.cos(phase) * wander;
          let y = points[i+1] + offset[j+1] + Math.sin(phase * 1.24) * wander;
          if(writing<1.3){
            const birth=.082+.627*points[i]/w+.107*d;
            if(writing<=birth)continue;
            const n=Math.floor(birth*23)*2;
            const s=Math.min(1,(writing-birth)*2.87);
            const f=s*(2-s);
            x=ribbon[n]+(x-ribbon[n])*f+Math.cos(a)*b*h*.076*Math.sin(Math.PI*s);
            y=ribbon[n+1]+(y-ribbon[n+1])*f+Math.sin(a)*b*h*.076*Math.sin(Math.PI*s);
          }
          let brightness = .48 + .5 * d;
          if (age < 1.1) {
            const distance = Math.hypot(x - pulse.x,y - pulse.y);
            brightness += .32 * Math.max(0,1 - Math.abs(distance - age * w * .74) / (h * .12)) * (1.1-age);
          }
          const ridge = Math.min(1, Math.sqrt(offset[j]**2 + offset[j+1]**2) / 32);
          const size = (6 + d * 7 + 30 * c ** 17) * scale * (1 + .18 * Math.sin(phase * 3.3)) * (1 - .16 * ridge);
          ctx.globalAlpha = Math.min(1, brightness);
          ctx.drawImage(lights[(j >> 1) % 4], x - size / 2, y - size / 2, size, size);
        }
      }
    };
  }

  // A shallow furrow is made by pushing grains in front of the moving brush
  // towards its shoulders. Displaced grains can be nudged again before settling.
  function advance(dt) {
    // At a 294px glyph height, the reference has a 40px core and an 80px
    // outer radius. Pressing harder changes the shove, not the footprint.
    const radius = Math.max(pointer.touch ? 16 : 12, props.glyphHeight * .27);
    const core = radius * .5;
    const pressure = pointer.down ? 1.14 : 1;
    const radius2 = radius * radius;
    const dx = pointer.x - pointer.fromX, dy = pointer.y - pointer.fromY;
    const travel = Math.hypot(dx, dy);
    const ux = travel ? dx / travel : 0, uy = travel ? dy / travel : 0;
    // Short substeps also cover fast strokes between frames. Limit the
    // momentum from cursor warps without skipping the path across the text.
    const steps = Math.max(1, Math.ceil(dt * 120), Math.min(40, Math.ceil(travel / (radius * .16))));
    const stride = Math.min(radius * .16, travel / steps);
    const h = dt / steps, stepX = dx / steps, stepY = dy / steps;
    const left = Math.min(pointer.x, pointer.fromX) - radius;
    const right = Math.max(pointer.x, pointer.fromX) + radius;
    const top = Math.min(pointer.y, pointer.fromY) - radius;
    const bottom = Math.max(pointer.y, pointer.fromY) + radius;
    let awake = false, changed = false;
    for (let i = 0, j = 0, n = 0; i < points.length; i += 6, j += 2, n++) {
      let x = offset[j], y = offset[j+1];
      let vx = velocity[j], vy = velocity[j+1];
      const ax = points[i], ay = points[i+1];
      const near = ax > left && ax < right && ay > top && ay < bottom;
      if (!near && !tapped && !x && !y && !vx && !vy) continue;
      const seed = points[i+3];
      const rim = core * (.92 + .16 * seed);
      // The deeper layer barely slips. It leaves scattered grains in the wake.
      const slip = Math.min(1, .1 + 3.6 * seed);
      let hold = furrow[n];
      if (tapped) {
        const rx = ax + x - pulse.x, ry = ay + y - pulse.y;
        const q = Math.max(0, 1 - (rx*rx + ry*ry) / radius2);
        if (q > 0) {
          const kick = q * q * (7 + seed * 9) * slip;
          vx += rx * kick;
          vy += ry * kick;
          hold = Math.max(hold, .32 * q);
        }
      }

      // A stationary brush compresses a patch of the lettering into a soft
      // rim. Different grain depths keep it from looking like a circular cutout.
      let tx = 0, ty = 0;
      if (pointer.active && near) {
        const rx = ax - pointer.x, ry = ay - pointer.y;
        const dist = Math.sqrt(rx*rx + ry*ry);
        if (dist < radius) {
          const t = dist / radius;
          const depth = rim * (1 - t) ** 2 * (1 + .4 * t) * Math.min(1, .2 + 10 * seed);
          const angle = points[i+2] * 2 * Math.PI;
          tx = depth * (dist > .01 ? rx / dist : Math.cos(angle));
          ty = depth * (dist > .01 ? ry / dist : Math.sin(angle));
        }
      }
      if (!travel && !x && !y && !vx && !vy && !tx && !ty) continue;
      changed = true;
      const omega = 10.5 + 6.5 * points[i+4];
      const k = omega * omega;
      const friction = omega * (1.08 + .36 * points[i+5]);
      for (let s = 0; s < steps; s++) {
        if (travel) {
          // Collision is tested on the current position, not the original glyph.
          const rx = ax + x - pointer.fromX - stepX * (s + .5);
          const ry = ay + y - pointer.fromY - stepY * (s + .5);
          const d2 = rx*rx + ry*ry;
          const ahead = rx*ux + ry*uy;
          if (ahead > 0 && d2 < radius2) {
            const dist = Math.sqrt(d2);
            const load = Math.min(1, (radius - dist) / (radius - rim));
            const push = stride * (ahead / dist) * load * load * slip * pressure;
            // Grains straddling the center line part to either side.
            const across = ry * ux - rx * uy;
            const side = across + (points[i+2] - .5) * radius * .105 < 0 ? -1 : 1;
            const spread = side * (.51 + points[i+5] * .4);
            const px = push * (.68 * rx / dist - uy * spread);
            const py = push * (.68 * ry / dist + ux * spread);
            x += px;
            y += py;
            vx += px * 3.2;
            vy += py * 3.2;
            hold = Math.max(hold, (.49 + seed * .31) * load * slip);
          }
        }
        // Friction briefly holds the ridge. As it loosens, the springs gradually
        // bring the grains back to the glyph, retaining their incoming velocity.
        hold = Math.max(0, hold - h);
        const packed = Math.min(1, hold * 3.6);
        const stiffness = k * (1 - .96 * packed);
        const damping = friction + 6 * packed;
        vx += ((tx - x) * stiffness - vx * damping) * h;
        vy += ((ty - y) * stiffness - vy * damping) * h;
        x += vx * h;
        y += vy * h;
      }
      if (Math.abs(vx)+Math.abs(vy)<.2 && Math.abs(tx-x)+Math.abs(ty-y)<.02) {
        x = tx; y = ty; vx = vy = hold = 0;
      } else awake = true;
      offset[j] = x; offset[j+1] = y;
      velocity[j] = vx; velocity[j+1] = vy;
      furrow[n] = hold;
    }
    pointer.fromX = pointer.x;
    pointer.fromY = pointer.y;
    tapped = false;
    moving = awake || travel > 0;
    if (changed) renderer.update?.();
  }

  function settle() {
    const displaced = moving || pointer.active;
    pointer.active = pointer.down = moving = tapped = false;
    pointer.fromX = pointer.x;
    pointer.fromY = pointer.y;
    pulse.start = -10;
    if (displaced) {
      offset.fill(0);
      velocity.fill(0);
      furrow.fill(0);
      renderer?.update?.();
    }
  }

  function sample(glyph, regroup = false) {
    const { w, h, count } = props;
    const { latin, boxW, boxH, fit, locations, hits, stride } = glyph;
    const narrow = mobile.matches;
    const shear = latin ? .19 : 0, wide = latin ? 1.11 : 1;
    const bounds=boxW*wide+shear*boxH;
    const zoom = Math.min(w * (narrow ? .86 : .526) / bounds, h * (narrow ? .205 : .224) / boxH);
    const sx = w * (narrow ? .5 : .485) - bounds * zoom / 2, sy = h * (narrow ? .409 : .429) - boxH * zoom / 2;
    props.glyphHeight = boxH * zoom;
    const next = new Float32Array(count * 6);
    // Start each spring at its current position when a new word replaces the old one.
    const previous = regroup && !motion.matches && writing >= 1.3 && points?.length === next.length ? offset : null;
    furrow = new Float32Array(count);
    offset = new Float32Array(count * 2);
    velocity = new Float32Array(count * 2);
    moving = tapped = pointer.active = pointer.down = false;
    pulse.start = -10;
    for (let i = 0; i < next.length; i += 6) {
      const band = Math.floor(i / next.length * 16);
      const loc = locations[Math.floor((band + random()) * hits / 16)];
      const haze = random() ** (latin ? 5.04 : 10) * Math.min(props.glyphHeight * (latin ? .37 : .11), w * .04);
      const heightInGlyph = (Math.floor(loc / stride) - 12) / fit;
      const px = sx + (((loc % stride) - 12) / fit * wide + (boxH-heightInGlyph)*shear) * zoom + (random() - .5) * haze * 2;
      const py = sy + heightInGlyph * zoom + (random() - .5) * haze * 2;
      next[i] = px;
      next[i+1] = py;
      for (let k = i+2; k < i+6; k++) next[k] = random();
    }
    if (previous) {
      for (let i = 0, j = 0; i < next.length; i += 6, j += 2) {
        offset[j] = points[i] + previous[j] - next[i];
        offset[j+1] = points[i+1] + previous[j+1] - next[i+1];
      }
      moving = true;
    }
    points = next;
    const area = hits * zoom * zoom / (fit * fit);
    props.scale = Math.max(.335, Math.min(1.62, Math.sqrt(area / count) * (latin ? .586 : .406)));
    loadedWord = particleText.word;
    renderer.load();
  }

  particleText.onSubmit = glyph => {
    if (!visible || !renderer || document.hidden) return;
    sample(glyph, true);
    writing = 2;
    schedule();
  };

  function prepare() {
    const w = section.clientWidth, h = section.clientHeight;
    if (contextLost || document.hidden || !w || !h) return;
    const reuse = renderer && loadedWord === particleText.word && props.w === w && props.h === h;
    if (reuse && canvas.width > 1) return;
    if (!renderer) {
      if (!pending) {
        const gl = canvas.getContext('webgl', { alpha:true, antialias:false, depth:false, premultipliedAlpha:true });
        props.gpu = Boolean(gl);
        pending = gl ? compile(gl) : cpuRenderer;
      }
      renderer = pending();
      // Give the GPU time to finish linking while the bird is still approaching.
      if (!renderer) {
        if (!frame && visible && !document.hidden) frame = requestAnimationFrame(() => {
          frame = 0;
          if (visible) {
            prepare();
            schedule();
          }
        });
        return;
      }
      pending = null;
    }
    props.w = w;
    props.h = h;
    props.ratio = Math.min((devicePixelRatio || 1)*1.21, 2, Math.sqrt(3900000 / (w * h)));
    const width = Math.round(w * props.ratio), height = Math.round(h * props.ratio);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    props.count = Math.floor(Math.max(3250, Math.min(props.gpu ? 42800 : 6600, w * h / (props.gpu ? 40 : 180))));
    if (reuse) renderer.load();
    else {
      const glyph = particleText.rasterize(particleText.word);
      if (!glyph) return;
      sample(glyph);
    }
    schedule();
  }

  function tick(now) {
    frame = 0;
    const delta = last ? Math.max(0, Math.min(.065, (now - last) / 1000)) : 1/60;
    last = now;
    props.clock += delta;
    if(writing<1.3){
      const start = Math.floor(23 * writing);
      writing=trace.progress<1?trace.progress:Math.max(writing+delta/1.78,1);
      for(let i=start;i<24;i++){
        ribbon[i*2]=trace.x;
        ribbon[i*2+1]=trace.y;
      }
    }
    if (moving && !motion.matches) advance(delta);
    renderer.draw();
    if (!motion.matches) schedule();
  }
  function schedule() {
    if (!visible || frame || !renderer || !points || document.hidden) return;
    frame = requestAnimationFrame(tick);
  }
  function releaseSurface() {
    releaseTimer = 0;
    if (visible || !renderer) return;
    // Keep the glyph and stroke buffers but release the large drawing surface.
    // Returning to this chapter does not need to read or sample another mask.
    canvas.width = canvas.height = 1;
  }
  function activate(show) {
    if (visible === show) return;
    visible = show;
    if (visible) {
      clearTimeout(releaseTimer);
      releaseTimer = 0;
      writing=trace.progress<1&&!motion.matches?0:2;
      last=0;
      prepare();
      schedule();
    } else {
      settle();
      cancelAnimationFrame(frame);
      frame=0;
      if (renderer) releaseTimer = setTimeout(releaseSurface, 6500);
    }
  }
  new ResizeObserver(() => { if (visible) prepare(); }).observe(section);
  document.addEventListener('visibilitychange', () => {
    last = 0;
    if (document.hidden) {
      settle();
      cancelAnimationFrame(frame);
      frame = 0;
      if (releaseTimer) {
        clearTimeout(releaseTimer);
        releaseSurface();
      }
    } else if (visible) {
      prepare();
      schedule();
    }
  });
  motion.addEventListener('change',()=>{
    if(motion.matches){
      writing=2;
      settle();
    }
    schedule();
  });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    cancelAnimationFrame(frame);
    contextLost = true;
    renderer = pending = null;
    frame = 0;
    settle();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    if (visible) prepare();
  });

  function follow(event) {
    if (!visible || !renderer || !points || motion.matches || !event.isPrimary) return;
    // The full-viewport canvas and pointer use the same CSS pixel origin.
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (!pointer.active) {
      pointer.fromX = pointer.x;
      pointer.fromY = pointer.y;
    }
    pointer.touch = event.pointerType === 'touch';
    pointer.active = moving = true;
    schedule();
  }
  canvas.addEventListener('pointermove', follow);
  canvas.addEventListener('pointerdown', event => {
    follow(event);
    if (!event.isPrimary || !pointer.active) return;
    pointer.down = tapped = true;
    Object.assign(pulse, { x: pointer.x, y: pointer.y, start: props.clock });
  });
  function leave(event) {
    if (!pointer.active || event.isPrimary === false) return;
    pointer.active = pointer.down = false;
    moving = true;
    schedule();
  }
  window.addEventListener('blur', leave);
  canvas.addEventListener('pointerleave', leave);
  canvas.addEventListener('pointercancel', leave);
  canvas.addEventListener('pointerup', event => {
    if (!pointer.active || !event.isPrimary) return;
    if (event.pointerType !== 'mouse') return leave(event);
    pointer.down = false;
    moving = true;
    schedule();
  });
  // Allocate the particle field and its rendering context on the first visit.
  return activate;
}
