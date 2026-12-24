import {renderSnippet} from './snippets.js?v=cs-lines-1';

// Keep bookmarked sections from the original single-page layout reachable.
const legacyPage = {
  '#work': 'study-works.html', '#tutorials': 'study-works.html',
  '#originals': 'study-works.html', '#unity': 'study-works.html',
  '#unreal': 'study-works.html',
  '#devlog': 'devlog.html'
}[location.hash];
if (legacyPage && document.querySelector('#project')) {
  location.replace('./' + legacyPage + location.hash);
}
if (location.hash === '#code' && document.querySelector('#work')) {
  location.replace('./#code');
}

const element = (tag, text) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
};

const targets = {
  project: document.querySelector('#project-content'),
  about: document.querySelector('#about'),
  ...Object.fromEntries(['originals', 'unity', 'unreal', 'code', 'devlog']
    .map(section => [section, document.querySelector('#' + section + ' .entries')]))
};

document.body.insertAdjacentHTML('beforeend', `<dialog id="lightbox" aria-label="Image preview">
<form method="dialog" class="preview-toolbar">
<button type="button" class="secondary" id="zoom-out" aria-label="Zoom out" title="Zoom out">−</button>
<output id="zoom-level" aria-label="Zoom level">100%</output>
<button type="button" class="secondary" id="zoom-in" aria-label="Zoom in" title="Zoom in">+</button>
<button class="secondary" aria-label="Close image preview">Close</button>
</form>
<div class="preview-stage">
<button type="button" class="preview-arrow" id="previous-image" aria-label="Previous image" hidden>←</button>
<div class="preview-viewport"><img alt="" draggable="false"></div>
<button type="button" class="preview-arrow" id="next-image" aria-label="Next image" hidden>→</button>
</div>
</dialog>`);
const dialog = document.querySelector('#lightbox');
const fullImage = dialog.querySelector('img');
const previousImage = dialog.querySelector('#previous-image');
const nextImage = dialog.querySelector('#next-image');
const viewport = dialog.querySelector('.preview-viewport');
const zoomOut = dialog.querySelector('#zoom-out');
const zoomIn = dialog.querySelector('#zoom-in');
const zoomLabel = dialog.querySelector('#zoom-level');
const zoomSteps = [1, 1.5, 2, 3, 4];
let scale = 1;
let panX = 0;
let panY = 0;
const pointers = new Map();
let previewImages = [];
let previewIndex = 0;

function paintView() {
  const limitX = Math.max(0, (fullImage.offsetWidth * scale - viewport.clientWidth) / 2);
  const limitY = Math.max(0, (fullImage.offsetHeight * scale - viewport.clientHeight) / 2);
  panX = Math.max(-limitX, Math.min(limitX, panX));
  panY = Math.max(-limitY, Math.min(limitY, panY));
  fullImage.style.transform = `translate(${panX}px, ${panY}px) scale(${scale})`;
  viewport.classList.toggle('zoomed', scale > 1);
  viewport.classList.toggle('dragging', pointers.size > 0);
  zoomOut.disabled = scale <= 1;
  zoomIn.disabled = scale >= 4 || !fullImage.complete || !fullImage.naturalWidth;
  zoomLabel.value = Math.round(scale * 100) + '%';
}

function changeView(nextScale, fromX = 0, fromY = 0, toX = fromX, toY = fromY) {
  const bounded = Math.max(1, Math.min(4, nextScale));
  const ratio = bounded / scale;
  panX = toX - (fromX - panX) * ratio;
  panY = toY - (fromY - panY) * ratio;
  scale = bounded;
  paintView();
}

function resetView() {
  pointers.clear();
  scale = 1;
  panX = panY = 0;
  paintView();
}

function pointAt(event) {
  const bounds = viewport.getBoundingClientRect();
  return {x: event.clientX - bounds.left - bounds.width / 2, y: event.clientY - bounds.top - bounds.height / 2};
}

zoomOut.addEventListener('click', () => changeView(zoomSteps.filter(step => step < scale).pop() ?? 1));
zoomIn.addEventListener('click', () => changeView(zoomSteps.find(step => step > scale) ?? 4));
viewport.addEventListener('wheel', event => {
  event.preventDefault();
  if (!fullImage.naturalWidth) return;
  const {x, y} = pointAt(event);
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1;
  changeView(scale * Math.exp(-event.deltaY * unit * 0.003), x, y);
}, {passive: false});

viewport.addEventListener('pointerdown', event => {
  if (event.button > 2 || pointers.size >= 2) return;
  event.preventDefault();
  pointers.set(event.pointerId, pointAt(event));
  viewport.setPointerCapture(event.pointerId);
  paintView();
});
viewport.addEventListener('contextmenu', event => event.preventDefault());
viewport.addEventListener('auxclick', event => event.preventDefault());
viewport.addEventListener('pointermove', event => {
  const old = pointers.get(event.pointerId);
  if (!old) return;
  const next = pointAt(event);
  pointers.set(event.pointerId, next);
  if (pointers.size === 1) {
    changeView(scale, old.x, old.y, next.x, next.y);
    return;
  }
  const other = [...pointers.entries()].find(([id]) => id !== event.pointerId)[1];
  const before = Math.hypot(old.x - other.x, old.y - other.y);
  const after = Math.hypot(next.x - other.x, next.y - other.y);
  if (before < 1 || after < 1) return;
  changeView(scale * after / before,
    (old.x + other.x) / 2, (old.y + other.y) / 2,
    (next.x + other.x) / 2, (next.y + other.y) / 2);
});
for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  viewport.addEventListener(eventName, event => {
    if (pointers.delete(event.pointerId)) paintView();
  });
}
fullImage.addEventListener('load', resetView);
dialog.addEventListener('close', resetView);
new ResizeObserver(paintView).observe(viewport);

function showImage(index) {
  previewIndex = (index + previewImages.length) % previewImages.length;
  const image = previewImages[previewIndex];
  fullImage.src = image.src;
  fullImage.alt = image.alt;
  resetView();
}

previousImage.addEventListener('click', () => showImage(previewIndex - 1));
nextImage.addEventListener('click', () => showImage(previewIndex + 1));
dialog.addEventListener('keydown', event => {
  if (previewImages.length < 2 || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  showImage(previewIndex + (event.key === 'ArrowLeft' ? -1 : 1));
});
dialog.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
});

function imageButton(images, index = 0) {
  const {src, alt} = images[index];
  const image = element('img');
  image.src = src;
  image.alt = alt;
  image.loading = 'lazy';
  const button = element('button');
  button.className = 'media-button';
  button.setAttribute('aria-label', 'Enlarge ' + alt);
  button.append(image);
  button.addEventListener('click', () => {
    previewImages = images;
    previousImage.hidden = nextImage.hidden = images.length < 2;
    showImage(index);
    dialog.showModal();
  });
  return button;
}

const prototypeGallery = document.querySelector('.prototype-gallery');
if (prototypeGallery) {
  const images = [
    {src: './media/prototype-characters/raccoon-front.webp', alt: 'Front view of the raccoon in a hat and jacket'},
    {src: './media/prototype-characters/raccoon-side.webp', alt: 'Side view of the raccoon with its striped tail'},
    {src: './media/prototype-characters/rat.webp', alt: 'The rat opponent in three-quarter view'}
  ];
  images.forEach((_, index) => prototypeGallery.append(imageButton(images, index)));
}

function render(entry, index, byId) {
  if (entry.kind === 'code' && entry.section === 'code') return renderSnippet(entry);
  const article = element('article');
  if (entry.section === 'devlog') {
    article.className = 'post';
    const date = element('time', new Intl.DateTimeFormat('en', {dateStyle: 'long', timeZone: 'UTC'})
      .format(new Date(entry.created + 'T00:00:00Z')));
    date.dateTime = entry.created;
    article.append(date);
  }
  const biography = entry.section === 'about' && index === 0 && entry.kind === 'text';
  if (!biography) {
    const title = element(entry.section === 'project' && index === 0 ? 'h2' : 'h3', entry.title);
    if (entry.status) {
      const badge = element('span', entry.status);
      badge.className = 'status';
      title.classList.add('title-with-status');
      title.append(badge);
    }
    article.append(title);
  }
  if (entry.blocks) {
    for (const block of entry.blocks) {
      if (block.body) article.append(element('p', block.body));
      if (block.orderedList) {
        const list = element('ol');
        for (const line of block.orderedList) list.append(element('li', line));
        article.append(list);
      }
      appendMedia(article, entry, block, byId.get(block.galleryFrom)?.gallery);
    }
    return article;
  }
  if (entry.kind === 'code') {
    const pre = element('pre');
    pre.tabIndex = 0;
    pre.append(element('code', entry.body));
    article.append(pre);
  } else if (biography && entry.body) {
    const [intro, ...rest] = entry.body.split(/\n\s*\n/);
    const words = intro.trimEnd().split(' ');
    const ending = element('span', words.splice(-2).join(' '));
    ending.className = 'bio-ending';
    ending.append(document.querySelector('#social-links').content.firstElementChild.cloneNode(true));
    const first = element('p', words.length ? words.join(' ') + ' ' : '');
    first.append(ending);
    article.append(first);
    for (const paragraph of rest) article.append(element('p', paragraph));
  } else if (entry.body) {
    article.append(element('p', entry.body));
  }
  if (entry.kind === 'image') {
    article.append(imageButton([{src: entry.src, alt: entry.title}]));
  }
  appendMedia(article, entry, byId.get(entry.mediaFrom) ?? entry);
  if (entry.tutorial || entry.download || entry.repository) {
    const actions = element('div');
    actions.className = 'engine-actions';
    if (entry.download) {
      const download = element('a', 'Download for Windows (ZIP)');
      download.href = entry.download;
      download.download = '';
      download.className = 'button';
      actions.append(download);
    }
    if (entry.repository) {
      const source = element('a', 'View project on GitHub');
      source.href = entry.repository;
      source.className = 'tutorial-link';
      actions.append(source);
    }
    if (entry.tutorial) {
      const tutorial = element('a', entry.tutorial.includes('/playlist?') ? 'Original tutorial playlist' : 'Original tutorial');
      tutorial.href = entry.tutorial;
      tutorial.className = 'tutorial-link';
      actions.append(tutorial);
    }
    article.append(actions);
  }
  return article;
}

function addClipControls(frame, video) {
  video.controls = false;
  const bar = element('div');
  bar.className = 'clip-bar';
  bar.innerHTML = `
    <button type="button" class="clip-play" aria-label="Play">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4v16l14-8z"/></svg>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h5v16H5zm9 0h5v16h-5z"/></svg>
    </button>
    <span class="clip-time"></span>
    <input type="range" class="clip-seek" min="0" max="1" step="0.01" value="0" aria-label="Seek">
    <button type="button" class="clip-sound" aria-label="Unmute">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 9h4l6-5v16l-6-5H2z"/><path class="waves" fill="none" stroke="currentColor" stroke-width="2" d="M15 8q4 4 0 8m3-11q7 7 0 14"/></svg>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 9h4l6-5v16l-6-5H2z"/><path fill="none" stroke="currentColor" stroke-width="2" d="m15 9 7 7m0-7-7 7"/></svg>
    </button>
    <input type="range" class="clip-volume" min="0" max="1" step="0.01" aria-label="Volume">
    <button type="button" class="clip-speed" title="Playback speed" aria-label="Playback speed">1×</button>`;
  frame.append(bar);
  const [play, sound, speed] = bar.querySelectorAll('button');
  const [seek, volume] = bar.querySelectorAll('input');
  const time = bar.querySelector('.clip-time');
  const clock = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  function updateProgress() {
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    seek.disabled = !duration;
    seek.max = duration || 1;
    seek.value = video.currentTime;
    seek.style.setProperty('--progress', (100 * seek.value / seek.max) + '%');
    time.textContent = clock(video.currentTime) + ' / ' + clock(duration);
    seek.setAttribute('aria-valuetext', time.textContent);
  }
  function updateButtons() {
    const muted = video.muted || !video.volume;
    for (const [btn, active, label] of [[play, !video.paused, video.paused ? 'Play' : 'Pause'],
      [sound, muted, muted ? 'Unmute' : 'Mute']]) {
      btn.classList.toggle('alternate', active);
      btn.title = label;
      btn.setAttribute('aria-label', label);
    }
    volume.value = muted ? 0 : video.volume;
    volume.style.setProperty('--progress', (volume.value * 100) + '%');
    speed.textContent = video.playbackRate + '×';
  }
  const toggle = () => video.paused ? video.play().catch(() => {}) : video.pause();
  play.onclick = video.onclick = toggle;
  sound.onclick = () => {
    const silent = video.muted || !video.volume;
    if (!video.volume) video.volume = 1;
    video.muted = !silent;
  };
  volume.oninput = () => {
    video.volume = +volume.value;
    video.muted = !video.volume;
  };
  seek.oninput = () => { video.currentTime = +seek.value; updateProgress(); };
  speed.onclick = () => {
    const rates = [1, 1.25, 1.5, 2, 0.25, 0.5, 0.75];
    video.defaultPlaybackRate = video.playbackRate = rates[(rates.indexOf(video.playbackRate) + 1) % rates.length];
  };
  for (const event of ['timeupdate', 'durationchange', 'loadedmetadata', 'emptied']) video.addEventListener(event, updateProgress);
  for (const event of ['play', 'pause', 'volumechange', 'ratechange']) video.addEventListener(event, updateButtons);
  updateProgress();
  updateButtons();
}

// Keep decoders available for the visible tiles on long posts.
const nearbyTiles = new IntersectionObserver(entries => {
  for (const {target: video, isIntersecting} of entries) {
    if (isIntersecting) {
      if (!video.hasAttribute('src')) video.src = video.dataset.clip;
      if (!document.querySelector('.clip-viewer[open]')) video.play().catch(() => {});
    } else if (video.hasAttribute('src')) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
  }
}, {rootMargin: '220px 0px'});

function expandPlayer(frame, video) {
  // Keep the same media element, including its HLS connection and playback position.
  const placeholder = element('div');
  placeholder.style.height = frame.offsetHeight + 'px';
  const modal = element('dialog');
  modal.className = 'clip-viewer';
  modal.setAttribute('aria-label', video.getAttribute('aria-label'));
  modal.innerHTML = `<div class="clip-screen">
    <header><strong></strong><button class="secondary" type="button">Close</button></header>
  </div>`;
  document.body.append(modal);
  const screen = modal.firstElementChild;
  const close = screen.querySelector('button');
  screen.querySelector('strong').textContent = video.getAttribute('aria-label');
  const playing = !video.paused;
  frame.replaceWith(placeholder);
  screen.append(frame);
  close.onclick = () => modal.close();
  modal.onclose = () => {
    const resume = !video.paused;
    if (document.fullscreenElement === screen) document.exitFullscreen().catch(() => {});
    placeholder.replaceWith(frame);
    modal.remove();
    frame.querySelector('.clip-expand').focus({preventScroll:true});
    if (resume) video.play().catch(() => {});
  };
  modal.showModal();
  enterFullscreen(screen, modal);
  if (playing) video.play().catch(() => {});
}

function clipFrame(video, article = null, tiles = false, centerPlay = false) {
  const frame = element('div');
  frame.className = 'clip-frame';
  const expand = element('button');
  expand.type = 'button';
  expand.className = 'clip-expand';
  expand.title = 'Fullscreen';
  expand.setAttribute('aria-label', 'Fullscreen — ' + video.getAttribute('aria-label'));
  expand.innerHTML = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/></svg>';
  expand.onclick = () => article ? openVideoGallery(article, video) : expandPlayer(frame, video);
  video.controls = false;
  frame.append(video, expand);
  if (tiles) {
    video.onclick = expand.onclick;
  } else {
    addClipControls(frame, video);
  }
  if (centerPlay) {
    const start = element('button');
    start.type = 'button';
    start.className = 'clip-start';
    start.setAttribute('aria-label', 'Play — ' + video.getAttribute('aria-label'));
    start.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M9 5.7a2 2 0 0 1 3-1.73l17 10.3a2 2 0 0 1 0 3.46L12 28.03a2 2 0 0 1-3-1.73z"/></svg>';
    start.onclick = () => video.play().catch(() => {});
    const sync = () => { start.hidden = !video.paused; };
    for (const event of ['play', 'pause', 'ended']) video.addEventListener(event, sync);
    frame.append(start);
    sync();
  }
  return frame;
}

const prototypeVideo = document.querySelector('.prototype-video');
if (prototypeVideo) {
  const layout = prototypeVideo.parentElement;
  layout.append(clipFrame(prototypeVideo));
}

function openVideoGallery(article, selected) {
  const playlist = [...article.querySelectorAll('video')];
  const resume = playlist.filter(item => !item.paused);
  resume.forEach(item => item.pause());
  const modal = element('dialog');
  modal.className = 'clip-viewer';
  modal.setAttribute('aria-label', 'Post videos');
  modal.innerHTML = `<div class="clip-screen">
    <header><strong aria-live="polite"></strong><button class="secondary" type="button">Close</button></header>
    <div class="clip-stage"><video playsinline loop></video></div>
    <button type="button" class="preview-arrow" aria-label="Previous video">←</button>
    <button type="button" class="preview-arrow" aria-label="Next video">→</button>
  </div>`;
  document.body.append(modal);
  const screen = modal.firstElementChild;
  const player = modal.querySelector('video');
  const [close, previous, next] = modal.querySelectorAll('button');
  addClipControls(player.parentElement, player);
  player.defaultPlaybackRate = player.playbackRate = selected.playbackRate;
  player.volume = selected.volume;
  let index = playlist.indexOf(selected);
  function show(offset) {
    index = (index + offset + playlist.length) % playlist.length;
    const item = playlist[index];
    modal.querySelector('strong').textContent =
      (index + 1) + ' / ' + playlist.length + '  ·  ' + item.getAttribute('aria-label');
    player.src = item.dataset.clip || item.src;
    if (!offset) player.currentTime = selected.currentTime;
    player.play().catch(() => {});
  }
  player.muted = selected.muted;
  previous.hidden = next.hidden = playlist.length < 2;
  previous.onclick = () => show(-1);
  next.onclick = () => show(1);
  close.onclick = () => modal.close();
  modal.onkeydown = event => {
    if (event.key === 'Escape') modal.close();
    if (event.target.matches('input')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      show(event.key === 'ArrowLeft' ? -1 : 1);
    }
  };
  modal.onclose = () => {
    player.pause();
    player.removeAttribute('src');
    player.load();
    if (document.fullscreenElement === screen) document.exitFullscreen().catch(() => {});
    modal.remove();
    resume.filter(item => item.hasAttribute('src')).forEach(item => item.play().catch(() => {}));
  };
  modal.showModal();
  show(0);
  enterFullscreen(screen, modal);
}

function enterFullscreen(screen, modal) {
  // The viewport-sized dialog also works on phones without element fullscreen.
  screen.requestFullscreen?.().then(() => {
    screen.onfullscreenchange = () => {
      if (!document.fullscreenElement && modal.open) modal.close();
    };
  }).catch(() => {});
}

function appendMedia(article, entry, media, images = media.gallery) {
  const videos = entry.kind === 'video' ? [entry] : (media.videos ?? []);
  const tiles = media.videoLayout === 'tile-loops';
  const loops = ['square-loops', 'pair-loops', 'trio-loops', 'tile-loops'].includes(media.videoLayout);
  const pairedClips = entry.section === 'unity' && videos.length > 2;
  const videoGroup = pairedClips || loops ? element('div') : article;
  if (videoGroup !== article) {
    videoGroup.className = loops ? 'location-loops ' + media.videoLayout : 'unity-videos';
    if (media.fit === 'contain') videoGroup.classList.add('show-full-frame');
    article.append(videoGroup);
  }
  for (const clip of videos) {
    const player = tiles ? element('figure') : pairedClips ? element('div') : videoGroup;
    if (player !== videoGroup) videoGroup.append(player);
    if (entry.kind !== 'video' && !loops) player.append(element('h4', clip.title));
    const video = element('video');
    if (clip.src.endsWith('.m3u8') && !video.canPlayType('application/vnd.apple.mpegurl')) {
      import('./vendor/hls-1.6.13/dist/hls.light.mjs').then(({default: Hls}) => {
        if (!Hls.isSupported()) throw new Error('HLS unavailable');
        const hls = new Hls({autoStartLoad: false, backBufferLength: 20});
        hls.loadSource(clip.src);
        hls.attachMedia(video);
        if (!video.paused) hls.startLoad();
        else video.addEventListener('play', () => hls.startLoad(), {once: true});
      }).catch(() => video.replaceWith(element('p', 'This browser cannot play the video.')));
    } else if (tiles) {
      video.dataset.clip = clip.src;
      nearbyTiles.observe(video);
    } else {
      video.src = clip.src;
    }
    video.preload = 'metadata';
    video.controls = true;
    video.playsInline = true;
    if (loops || media.loop) {
      video.muted = true;
      video.defaultMuted = true;
      video.loop = true;
      video.autoplay = true;
    }
    if (clip.poster) video.poster = clip.poster;
    video.setAttribute('aria-label', clip.title);
    const centerPlay = ['unity', 'unreal'].includes(entry.section) && !video.autoplay;
    player.append(clipFrame(video, entry.section === 'devlog' ? article : null, tiles, centerPlay));
    if (tiles) player.append(element('figcaption', clip.title.replace(/([a-z])([A-Z])/g, '$1 $2')));
  }
  if (images?.length) {
    let gallery;
    images.forEach((image, index) => {
      if (!gallery || image.group) {
        if (image.group) article.append(element('h4', image.group));
        gallery = element('div');
        gallery.className = 'post-gallery';
        article.append(gallery);
      }
      gallery.append(imageButton(images, index));
    });
  }
}

let studiesReady;
if (document.querySelector('.study-grid')) {
  const {loadStudies} = await import('./studies.js?v=1224-6');
  studiesReady = loadStudies(imageButton, clipFrame);
}

try {
  const response = await fetch('./portfolio.json?v=1224-6');
  if (!response.ok) throw new Error('Content unavailable.');
  const entries = await response.json();
  const byId = new Map(entries.map(entry => [entry.id, entry]));
  for (const [section, target] of Object.entries(targets)) {
    if (!target) continue;
    const items = entries.filter(entry => entry.section === section);
    if (section === 'devlog') items.sort((a, b) => a.created.localeCompare(b.created) || a.id - b.id);
    if (section === 'about' && !items.length) continue;
    if (['project', 'about'].includes(section)) items.reverse();
    const nodes = items.length ? items.map((entry, index) => render(entry, index, byId))
      : [element('p', section === 'devlog' ? 'No devlog posts yet.' : 'No entries yet.')];
    if (section === 'devlog') {
      const sort = document.querySelector('.devlog-sort');
      const summary = sort.querySelector('summary');
      const showPosts = () => {
        const selected = sort.querySelector('input:checked');
        summary.textContent = selected.labels[0].textContent.trim();
        summary.setAttribute('aria-label', 'Sort by date: ' + summary.textContent);
        target.replaceChildren(...(selected.value === 'descending' ? nodes.slice().reverse() : nodes));
      };
      sort.addEventListener('change', showPosts);
      const closeSort = () => {
        sort.open = false;
        summary.focus();
      };
      sort.addEventListener('click', event => {
        if (event.target.matches('input')) closeSort();
      });
      sort.addEventListener('keydown', event => {
        if (event.key === 'Escape' && sort.open) closeSort();
      });
      document.addEventListener('click', event => {
        if (!sort.contains(event.target)) sort.open = false;
      });
      showPosts();
    } else {
      target.replaceChildren(...nodes);
    }
  }
  // Both catalogs change the position of the study panels after initial navigation.
  if (studiesReady) {
    await studiesReady;
    document.querySelector('.work-panel:target')?.scrollIntoView({behavior: 'instant'});
  }
} catch {
  for (const target of Object.values(targets)) target?.append(element('p', 'Content could not be loaded. Reload the page to try again.'));
}
