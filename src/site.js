(() => {
  const $ = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-aspect-ratio: 1/1)');
  const header = $('header'), menu = $('.menu'), viewer = $('#viewer');
  const scenes = all('main > section');
  const routes = scenes.map(section => section.id);
  const labels = ['首页','方向','实验','关于','项目组介绍','成员介绍','成果预展'];
  const links = all('nav a');
  const studies = [
    ['生成式设计','Generative Design','光丝编织的花朵'],
    ['智能交互','Intelligent Interaction','随触碰荡开的水纹'],
    ['AI 辅助开发','AI-Assisted Development','由方块聚合而成的立方体']
  ];
  function hashPage() {
    const route = location.hash.slice(1);
    if (route === 'join') history.replaceState(null, '', '#home');
    return routes.includes(route) ? route : 'home';
  }
  let current, artwork = 0, engine, play;
  let lastWheel = 0, wheelSum = 0, absorbed = false, finger = null, tap = null;
  const {prepare, ...chapters} = createChapters({
    $, motion, accent:() => engine?.accent(), updateActivity
  });
  const lateral = {focus:cycle, ...chapters};

  function updateActivity() {
    const covered = viewer.open || header.classList.contains('expanded');
    engine?.pause(covered);
    play?.(!covered && current === 'lab');
  }
  function setMenu(open) {
    if (open === header.classList.contains('expanded')) return;
    header.classList.toggle('expanded', open);
    menu.setAttribute('aria-expanded', String(open));
    $('main').inert = open;
    updateActivity();
    if (open) $('#nav [aria-current]')?.focus({preventScroll:true});
    else if (menu.offsetWidth) menu.focus({preventScroll:true});
  }
  function show(route, push = true) {
    setMenu(false);
    if (viewer.open) viewer.close();
    if (route === current) {
      engine?.accent();
      return;
    }
    const first = !current, shot = routes.indexOf(route);
    if (document.activeElement?.closest('main')) document.activeElement.blur();
    if (push) history.pushState(null, '', '#' + route);
    current = route;
    document.title = (shot ? labels[shot] + ' · ' : '') + 'AI 辅助项目组 · 湖南工业大学双创实验室';
    document.body.dataset.at = shot;
    document.body.style.setProperty('--reveal',first ? '.04s' : '.47s');
    const active = route === 'intro' ? '#about' : '#' + route;
    links.forEach((link,i) => {
      if (link.hash !== active) return link.removeAttribute('aria-current');
      link.setAttribute('aria-current', 'page');
      $('#nav').style.setProperty('--step',i);
    });
    scenes.forEach(section => {
      const on = section.id === route;
      section.inert = !on;
      section.classList.toggle('active',on);
    });
    prepare(route);
    engine?.go(shot,artwork);
    play?.(route === 'lab');
    if (route === 'focus') labelArtwork();
  }

  function step(dir, wrap = false) {
    if (viewer.open || header.classList.contains('expanded')) return;
    const n = routes.indexOf(current) + dir;
    if (wrap || (n >= 0 && n < routes.length)) show(routes[(n + routes.length) % routes.length]);
  }
  menu.addEventListener('click', () => setMenu(!header.classList.contains('expanded')));
  all('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    show(a.hash.slice(1));
  }));
  addEventListener('hashchange', () => show(hashPage(),false));
  addEventListener('resize', () => { if (!menu.offsetWidth) setMenu(false); });
  addEventListener('keydown', e => {
    document.body.classList.remove('touch-input');
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    const key = e.key;
    if (key === 'Escape') {
      if (header.classList.contains('expanded')) setMenu(false);
      else if (e.target.matches('input')) e.target.blur();
      return;
    }
    if (e.target.matches('input') || header.classList.contains('expanded')) return;
    const switcher = lateral[current];
    if (switcher && (key === 'ArrowLeft' || key === 'ArrowRight')) {
      e.preventDefault();
      if (!e.repeat) switcher(key === 'ArrowRight' ? 1 : -1);
      return;
    }
    if (viewer.open) return;
    const forward = ['ArrowRight','ArrowDown','PageDown'].includes(key);
    const back = ['ArrowLeft','ArrowUp','PageUp'].includes(key);
    const space = key === ' ' && !e.target.closest('button,a');
    if (!forward && !back && !space && key !== 'Home' && key !== 'End') return;
    e.preventDefault();
    if (e.repeat) return;
    if (key === 'Home' || key === 'End') show(key === 'Home' ? routes[0] : routes.at(-1));
    else step(back ? -1 : 1,space);
  });
  motion.addEventListener('change', () => {
    if (motion.matches) for (const animation of document.getAnimations()) animation.cancel();
  });
  // Use one step per wheel gesture. A fresh gesture can redirect an in-flight bird.
  addEventListener('wheel', e => {
    if (e.ctrlKey || viewer.open || e.target.closest('#words') || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const now = performance.now();
    const d = e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 500 : 1);
    if (now - lastWheel > 155 || wheelSum * d < 0) {
      wheelSum = 0;
      absorbed = false;
    }
    lastWheel = now;
    if (absorbed) return;
    wheelSum += d;
    if (Math.abs(wheelSum) >= 34) {
      absorbed = true;
      step(Math.sign(wheelSum));
    }
  }, {passive:true});

  // A tap stays a click. A horizontal swipe changes an exhibit even over its picture.
  addEventListener('touchstart', e => {
    // The synthesized click below can otherwise make the browser treat focus
    // restored by the menu or gallery as a keyboard interaction.
    document.body.classList.add('touch-input');
    finger = tap = null;
    if (e.touches.length !== 1) return;
    const point = e.touches[0];
    const control = e.target.closest('button:enabled, a[href^="#"]');
    if (control && control.id !== 'magnify') tap = {point,control};
    if (header.classList.contains('expanded') ||
        (viewer.open && viewer.classList.contains('zoomed')) || e.target.closest('header, #words')) return;
    const {clientX:x,clientY:y} = point;
    if (current === 'lab' && y > innerHeight * .25 && y < innerHeight * .54) return;
    finger = {x,y};
  }, {passive:true});
  addEventListener('touchmove', e => {
    if (e.touches.length !== 1) finger = tap = null;
    if (tap && Math.hypot(tap.point.clientX - e.touches[0].clientX, tap.point.clientY - e.touches[0].clientY) > 11) tap = null;
  }, {passive:true});
  addEventListener('touchcancel', () => { finger = tap = null; });
  addEventListener('touchend', e => {
    // WebKit and Chromium can suppress the next native click after a quick swipe.
    // Only replace a single stationary, cancelable tap. Leave image zoom native.
    const target = tap, point = e.changedTouches[0];
    tap = null;
    if (target && e.cancelable && !e.defaultPrevented && !e.touches.length &&
        target.point.identifier === point.identifier &&
        Math.hypot(target.point.clientX - point.clientX, target.point.clientY - point.clientY) <= 11) {
      e.preventDefault();
      finger = null;
      target.control.click();
      return;
    }
    if (!finger) return;
    const dx = finger.x - point.clientX, dy = finger.y - point.clientY;
    const y = finger.y;
    finger = null;
    if (Math.max(Math.abs(dx),Math.abs(dy)) < 43) return;
    const across = Math.abs(dx) > Math.abs(dy);
    if (across && lateral[current]) {
      if (current === 'focus' && artwork === 2 && y <= innerHeight * .71 && y >= innerHeight * .12) return;
      lateral[current](Math.sign(dx));
    } else step(Math.sign(across ? dx : dy));
    if (e.cancelable) e.preventDefault();
  }, {passive:false});
  document.addEventListener('click', e => {
    if (!e.target.closest('button,a,nav,dialog') && current !== 'lab' && current !== 'focus') engine?.accent();
  });

  function labelArtwork() {
    const [title, subtitle, description] = studies[artwork];
    $('#fieldwork').setAttribute('aria-label',description);
    $('.caption h2').textContent = title;
    $('.caption p').textContent = subtitle;
    document.body.dataset.piece = artwork;
  }
  function cycle(offset) {
    artwork = (artwork + studies.length + offset) % studies.length;
    labelArtwork();
    engine?.select(artwork);
    if (!motion.matches) {
      $('.caption').getAnimations().forEach(a => a.cancel());
      $('.caption').animate([{opacity:0,translate:offset * 18 + 'px 0'},{opacity:1,translate:'0 0'}],
        {duration:610,easing:'cubic-bezier(.32,.69,.12,1)'});
    }
  }
  $('#former').addEventListener('click', () => cycle(-1));
  $('#latter').addEventListener('click', () => cycle(1));

  show(hashPage(),false);
  async function start() {
    const origin = routes.indexOf(current);
    const face = document.fonts.load('italic 400 100px Bodoni');
    engine = await flightController(origin,motion);
    if (origin !== routes.indexOf(current) || artwork) engine.go(routes.indexOf(current),artwork);
    await face;
    play = createParticleSignature({$,mobile,motion,trace:engine.trace});
    updateActivity();
    requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('primed')));
  }
  start();
})();
