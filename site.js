import {renderSnippet} from './snippets.js?v=cs-lines-1';

// Keep bookmarked sections from the original single-page layout reachable.
const legacyPage = {
  '#work': 'study-works.html', '#tutorials': 'study-works.html',
  '#originals': 'study-works.html', '#unity': 'study-works.html',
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
  ...Object.fromEntries(['originals', 'unity', 'code', 'devlog']
    .map(section => [section, document.querySelector('#' + section + ' .entries')]))
};

document.body.insertAdjacentHTML('beforeend', `<dialog id="lightbox"aria-label="Image preview">
<form method="dialog" class="preview-toolbar">
<button type="button" class="secondary" id="zoom-out" aria-label="Zoom out" title="Zoom out">−</button>
<output id="zoom-level" aria-label="Zoom level">100%</output>
<button type="button" class="secondary" id="zoom-in" aria-label="Zoom in" title="Zoom in">+</button>
<button class="secondary" aria-label="Close image preview">Close</button>
</form>
<div class="preview-stage">
<button type="button" class="preview-arrow" id="previous-image" aria-label="Previous image" hidden>←</button>
<div class="preview-viewport"><img alt=""></div>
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
let zoomIndex = 0;
let previewImages = [];
let previewIndex = 0;

function setZoom(index) {
  const oldWidth = fullImage.offsetWidth;
  const oldHeight = fullImage.offsetHeight;
  const centerX = (viewport.scrollLeft + Math.min(oldWidth, viewport.clientWidth) / 2) / (oldWidth || 1);
  const centerY = (viewport.scrollTop + Math.min(oldHeight, viewport.clientHeight) / 2) / (oldHeight || 1);
  zoomIndex = index;
  fullImage.removeAttribute('style');
  if (index > 0) {
    fullImage.style.width = fullImage.offsetWidth * zoomSteps[index] + 'px';
    viewport.scrollLeft = centerX * fullImage.offsetWidth - viewport.clientWidth / 2;
    viewport.scrollTop = centerY * fullImage.offsetHeight - viewport.clientHeight / 2;
  } else {
    viewport.scrollTo(0, 0);
  }
  zoomOut.disabled = index === 0;
  zoomIn.disabled = index === zoomSteps.length - 1 || !fullImage.complete || !fullImage.naturalWidth;
  zoomLabel.value = Math.round(zoomSteps[index] * 100) + '%';
}

zoomOut.addEventListener('click', () => setZoom(zoomIndex - 1));
zoomIn.addEventListener('click', () => setZoom(zoomIndex + 1));
fullImage.addEventListener('load', () => setZoom(0));
window.addEventListener('resize', () => {
  if (dialog.open && zoomIndex > 0) setZoom(zoomIndex);
});

function showImage(index) {
  previewIndex = (index + previewImages.length) % previewImages.length;
  const image = previewImages[previewIndex];
  fullImage.src = image.src;
  fullImage.alt = image.alt;
  setZoom(0);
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

async function loadVideo(video, src) {
  if (!src.endsWith('.m3u8') || video.canPlayType('application/vnd.apple.mpegurl')) {
    video.src = src;
    return;
  }
  const {default: Hls} = await import('./vendor/hls-1.7.5/hls.light.mjs');
  if (!Hls.isSupported()) {
    video.src = src;
    return;
  }
  const stream = new Hls({maxBufferLength: 20, backBufferLength: 10});
  stream.loadSource(src);
  stream.attachMedia(video);
}

function render(entry, index, media) {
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
    article.append(element(entry.section === 'project' && index === 0 ? 'h2' : 'h3', entry.title));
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
  const videos = entry.kind === 'video' ? [entry] : (media.videos ?? []);
  const squareLoops = media.videoLayout === 'square-loops';
  const pairedClips = entry.section === 'unity' && videos.length > 2;
  const videoGroup = pairedClips || squareLoops ? element('div') : article;
  if (videoGroup !== article) {
    videoGroup.className = squareLoops ? 'location-loops' : 'unity-videos';
    article.append(videoGroup);
  }
  for (const clip of videos) {
    const player = pairedClips ? element('div') : videoGroup;
    if (pairedClips) videoGroup.append(player);
    if (entry.kind !== 'video' && !squareLoops) player.append(element('h4', clip.title));
    const video = element('video');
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
    loadVideo(video, clip.src).catch(() => { video.src = clip.src; });
  }
  if (media.gallery?.length) {
    const gallery = element('div');
    gallery.className = 'post-gallery';
    media.gallery.forEach((_, index) => gallery.append(imageButton(media.gallery, index)));
    article.append(gallery);
  }
  if (entry.section === 'unity') {
    const actions = element('div');
    actions.className = 'unity-actions';
    if (entry.download) {
      const download = element('a', 'Download for Windows (ZIP)');
      download.href = entry.download;
      download.download = '';
      download.className = 'button';
      actions.append(download);
    }
    if (entry.tutorial) {
      const tutorial = element('a', 'Original tutorial playlist');
      tutorial.href = entry.tutorial;
      tutorial.className = 'tutorial-link';
      actions.append(tutorial);
    }
    article.append(actions);
  }
  return article;
}

if (document.querySelector('.study-grid')) {
  const {loadStudies} = await import('./studies.js');
  loadStudies(imageButton);
}

try {
  const response = await fetch('./portfolio.json');
  if (!response.ok) throw new Error('Content unavailable.');
  const entries = await response.json();
  const byId = new Map(entries.map(entry => [entry.id, entry]));
  for (const [section, target] of Object.entries(targets)) {
    if (!target) continue;
    const items = entries.filter(entry => entry.section === section);
    if (section === 'devlog') items.sort((a, b) => a.created.localeCompare(b.created) || a.id - b.id);
    if (section === 'about' && !items.length) continue;
    if (['project', 'about'].includes(section)) items.reverse();
    const nodes = items.length ? items.map((entry, index) => render(entry, index, byId.get(entry.mediaFrom) ?? entry))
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
} catch {
  for (const target of Object.values(targets)) target?.append(element('p', 'Content could not be loaded. Reload the page to try again.'));
}
