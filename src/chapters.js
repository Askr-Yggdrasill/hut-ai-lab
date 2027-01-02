// Sample text and portraits. Each portfolio entry needs one image, with optional copy.
function createChapters({ $, motion, updateActivity, accent }) {
  const { topics, members } = labContent;
  const works = labContent.works.map((work, i) => ({
    ...work,
    name: work.name || '作品 ' + String(i + 1).padStart(2, '0')
  }));

  function cell(element, index, columns) {
    element.style.setProperty('--x',-(index % columns) * 100 + '%');
    element.style.setProperty('--y',-Math.floor(index / columns) * 100 + '%');
  }
  function reveal(element, direction) {
    element.getAnimations().forEach(animation => animation.cancel());
    if (motion.matches) return;
    element.animate([
      { opacity:.16, transform:'translateX(' + direction * 15 + 'px)' },
      { opacity:1, transform:'none' }
    ], {duration:560, easing:'cubic-bezier(.2,.8,.16,1)'});
  }
  function replaceImage(element, index, columns, direction) {
    const parent = element.parentElement;
    parent.querySelector('.leaving')?.remove();
    if (direction && !motion.matches) {
      const old = element.cloneNode(false);
      old.classList.add('leaving');
      element.before(old);
      const fade = old.animate([{opacity:1}, {opacity:0, transform:'translateX(' + (-direction * 4) + '%) scale(.95)'}],
        {duration:390, easing:'ease-out', fill:'forwards'});
      fade.onfinish = fade.oncancel = () => old.remove();
      reveal(element, direction);
    }
    cell(element, index, columns);
  }
  // Both touch and keyboard navigation change the same selected item.
  function selector(container, labels, render, columns = 0) {
    let selected = 0;
    const buttons = labels.map((label, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      if (columns) {
        const image = document.createElement('i');
        image.className = 'sprite';
        cell(image, index, columns);
        button.append(image);
        button.setAttribute('aria-label', label);
        button.title = label;
      } else if (container.classList.contains('collection')) {
        button.setAttribute('aria-label', label);
        button.title = label;
      } else button.textContent = label;
      button.addEventListener('click', () => select(index, Math.sign(index - selected)));
      container.append(button);
      return button;
    });
    function select(index, direction) {
      if (direction === 0 || (direction && buttons.length === 1)) return;
      selected = (index + buttons.length) % buttons.length;
      buttons.forEach((button, n) => button.setAttribute('aria-pressed', String(n === selected)));
      if (container.contains(document.activeElement)) buttons[selected].focus({preventScroll:true});
      render(selected, direction);
      if (direction && !viewer.open) accent();
    }
    select(0);
    return direction => select(selected + direction, direction);
  }

  const intro = selector($('.topics'), topics.map(item => item.title), (n, dir) => {
    const {text, light} = topics[n];
    $('.story p').textContent = text[0];
    $('.story p + p').textContent = text[1];
    $('.beacon').style.left = light[0];
    $('.beacon').style.top = light[1];
    if (dir) reveal($('.story'), dir);
  });
  const crew = selector($('.roster'), members.map(([name, role]) => name + ' · ' + role), (n, dir) => {
    const [name, role, bio] = members[n];
    $('#members h2').textContent = name;
    $('.craft').textContent = role;
    $('.bio').textContent = bio;
    replaceImage($('.portrait:not(.leaving)'), n, 3, dir);
    if (dir) reveal($('.profile-text'), dir);
  }, 3);
  const viewer = $('#viewer'), stage = $('.viewport'), zoom = $('#magnify');
  const full = $('#magnify img'), print = $('#print'), still = $('.still');
  const longPage = image => image.naturalHeight > image.naturalWidth * 3;
  const single = works.length === 1;
  $('#works').classList.toggle('bare', single && !labContent.works[0].name && !works[0].text && !works[0].medium);
  let selection = 0, presented = false, revision = 0, closing = null;
  function fit(zoomIn = longPage(full), x = .5, y = 0) {
    if (!viewer.open || !full.naturalWidth) return;
    viewer.classList.toggle('zoomed',zoomIn);
    zoom.setAttribute('aria-pressed',String(zoomIn));
    zoom.setAttribute('aria-label',zoomIn ? '还原图片大小' : '放大图片');
    const w = stage.clientWidth, h = stage.clientHeight;
    const contain = Math.min(w / full.naturalWidth, h / full.naturalHeight);
    // Open a full-page capture at the top, ready to scroll. A tap toggles
    // between reading the page and seeing the whole composition.
    const reading = longPage(full) ? Math.max(contain, Math.min(1.5, w / full.naturalWidth)) : contain * 2.4;
    const scale = zoomIn ? reading : contain;
    zoom.style.width = Math.floor(full.naturalWidth * scale) + 'px';
    zoom.style.height = Math.floor(full.naturalHeight * scale) + 'px';
    stage.scrollLeft = full.naturalWidth * scale * x - w / 2;
    stage.scrollTop = full.naturalHeight * scale * y - h / 2;
  }
  function view() {
    const work = works[selection];
    $('.viewer-heading span').textContent = work.name + '　·　概念预展';
    $('.browse em').textContent = String(selection + 1).padStart(2,'0') + ' / ' + String(works.length).padStart(2,'0');
    full.alt = work.alt || work.name;
    full.src = work.image;
    fit();
  }
  function preview(direction = 1) {
    const requested = ++revision;
    const work = works[selection];
    const image = new Image();
    image.alt = work.alt || work.name;
    image.addEventListener('load',() => {
      if (requested !== revision) return;
      // Show the first screen of a long website instead of a tiny vertical strip.
      const long = longPage(image);
      const ratio = long ? 16 / 9 : Math.min(4,image.naturalWidth / image.naturalHeight);
      image.classList.toggle('long-page', long);
      const action = long ? '查看长图' : '查看大图';
      $('.enlarge span').textContent = action;
      print.setAttribute('aria-label', action + '，' + work.name);
      $('.exhibition').style.setProperty('--format',ratio);
    }, {once:true});
    image.src = work.image;
    print.setAttribute('aria-label', '查看作品，' + work.name);
    const prior = still.lastElementChild;
    if (!prior || motion.matches || viewer.open) {
      still.replaceChildren(image);
    } else {
      // Keep the last image in place until the next one is decoded.
      image.decode().then(() => {
        if (requested !== revision) return;
        prior.getAnimations().forEach(animation => animation.finish());
        still.replaceChildren(prior,image);
        const transition = image.animate([
          {clipPath:direction < 0 ? 'inset(0 100% 0 0)' : 'inset(0 0 0 100%)', transform:'scale(1.055)'},
          {clipPath:'inset(0 0 0 0)', transform:'none'}
        ], {duration:635, easing:'cubic-bezier(.57,0,.16,1)'});
        transition.onfinish = transition.oncancel = () => {
          if (prior !== still.lastElementChild) prior.remove();
        };
      }).catch(() => { if (requested === revision) still.replaceChildren(image); });
    }
    if (viewer.open) view();
  }
  const showcase = selector($('.collection'), works.map(work => work.name), (n, dir) => {
    selection = n;
    const work = works[n];
    $('#works h2').textContent = work.name;
    $('.medium').textContent = work.medium || '';
    $('.synopsis').textContent = work.text || '';
    if (presented) preview(dir);
    if (dir && !viewer.open) reveal($('.piece-text'), dir);
  });
  $('.shelf').hidden = $('.browse').hidden = single;
  for (const root of ['.shelf', '.browse']) {
    $(root + ' .backward').addEventListener('click', () => showcase(-1));
    $(root + ' .forward').addEventListener('click', () => showcase(1));
  }
  // Expand the same image from its physical place in the exhibition. These
  // transforms only run on opening, zooming, and closing, never on idle frames.
  function movePrint(from, to, returning = false) {
    if (motion.matches || longPage(full) || !from.width || !to.width) return;
    zoom.getAnimations().forEach(animation => animation.cancel());
    const dx = from.left - to.left + (from.width - to.width) / 2;
    const dy = from.top - to.top + (from.height - to.height) / 2;
    const transform = 'translate(' + dx + 'px,' + dy + 'px) scale(' + from.width / to.width + ',' + from.height / to.height + ')';
    zoom.animate([{transform},{transform:'none'}], {
      duration:returning ? 310 : 530, direction:returning ? 'reverse' : 'normal', easing:'cubic-bezier(.19,.79,.2,1)'
    });
  }
  print.addEventListener('click', () => {
    const from = print.getBoundingClientRect();
    viewer.showModal();
    updateActivity();
    view();
    movePrint(from,zoom.getBoundingClientRect());
  });
  function close() {
    if (closing || !viewer.open) return;
    if (motion.matches) return viewer.close();
    if (!viewer.classList.contains('zoomed')) movePrint(print.getBoundingClientRect(),zoom.getBoundingClientRect(),true);
    closing = viewer.animate([{opacity:1},{opacity:0}],{duration:310, easing:'ease-in'});
    closing.onfinish = closing.oncancel = () => {
      if (closing) viewer.close();
      closing = null;
    };
  }
  $('.close').addEventListener('click',close);
  viewer.addEventListener('cancel', event => {
    event.preventDefault();
    close();
  });
  viewer.addEventListener('close', () => {
    closing = null;
    viewer.classList.remove('zoomed');
    updateActivity();
  });
  full.addEventListener('load', () => fit());
  addEventListener('resize', () => fit());
  zoom.addEventListener('click', event => {
    if (closing) return;
    zoom.getAnimations().forEach(animation => animation.cancel());
    const rect = zoom.getBoundingClientRect();
    fit(!viewer.classList.contains('zoomed'),
      event.detail ? (event.clientX - rect.left) / rect.width : .5,
      event.detail ? (event.clientY - rect.top) / rect.height : .5);
    movePrint(rect,zoom.getBoundingClientRect());
  });
  function prepare(route) {
    if (route === 'intro' || route === 'members') $('#' + route).classList.add('prepared');
    if (route === 'works' && !presented) {
      presented = true;
      preview();
    }
  }
  return {intro, members:crew, works:showcase, prepare};
}
