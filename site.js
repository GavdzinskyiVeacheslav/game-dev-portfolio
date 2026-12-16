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

function appendMedia(article, entry, media, images = media.gallery) {
  const videos = entry.kind === 'video' ? [entry] : (media.videos ?? []);
  const squareLoops = media.videoLayout === 'square-loops';
  const pairedClips = entry.section === 'unity' && videos.length > 2;
  const videoGroup = pairedClips || squareLoops ? element('div') : article;
  if (videoGroup !== article) {
    videoGroup.className = squareLoops ? 'location-loops' : 'unity-videos';
    if (media.fit === 'contain') videoGroup.classList.add('show-full-frame');
    article.append(videoGroup);
  }
  for (const clip of videos) {
    const player = pairedClips ? element('div') : videoGroup;
    if (pairedClips) videoGroup.append(player);
    if (entry.kind !== 'video' && !squareLoops) player.append(element('h4', clip.title));
    const video = element('video');
    if (clip.src.endsWith('.m3u8') && !video.canPlayType('application/vnd.apple.mpegurl')) {
      import('./vendor/hls-1.6.13/dist/hls.light.mjs').then(({default: Hls}) => {
        if (!Hls.isSupported()) throw new Error('HLS unavailable');
        const hls = new Hls({autoStartLoad: false, backBufferLength: 20});
        hls.loadSource(clip.src);
        hls.attachMedia(video);
        video.addEventListener('play', () => hls.startLoad(), {once: true});
      }).catch(() => video.replaceWith(element('p', 'This browser cannot play the video.')));
    } else {
      video.src = clip.src;
    }
    video.preload = 'metadata';
    video.controls = true;
    video.playsInline = true;
    if (squareLoops) {
      video.muted = true;
      video.defaultMuted = true;
      video.loop = true;
      video.autoplay = true;
    }
    if (clip.poster) video.poster = clip.poster;
    video.setAttribute('aria-label', clip.title);
    player.append(video);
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
  const {loadStudies} = await import('./studies.js');
  studiesReady = loadStudies(imageButton);
}

try {
  const response = await fetch('./portfolio.json?v=rpg-review');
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
