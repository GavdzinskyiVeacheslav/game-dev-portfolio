let studyPlayer;
const shortcuts = [...document.querySelectorAll('.study-nav a')];
const sections = shortcuts.map(link => document.querySelector(link.hash));
const header = document.querySelector('.header');
function markSection() {
  const edge = header.getBoundingClientRect().bottom + 18;
  const active = Math.max(0, sections.findLastIndex(section => section.getBoundingClientRect().top <= edge));
  shortcuts.forEach((link, i) => {
    if (i === active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
window.addEventListener('scroll', markSection, {passive: true});
new ResizeObserver(markSection).observe(document.body);
const studyDialog = document.querySelector('#study-view');
const stage = document.querySelector('#viewer-content');

function clearStage() {
  stage.querySelectorAll('video').forEach(video => video.pause());
  stage.replaceChildren();
}
studyDialog.addEventListener('close', clearStage);
studyDialog.addEventListener('click', event => {
  if (event.target === studyDialog) studyDialog.close();
});

function openStudy(study, videoSource, title = study.title) {
  clearStage();
  document.querySelector('#study-view-title').textContent = title;
  studyDialog.showModal();

  if (videoSource) {
    const video = document.createElement('video');
    video.controls = true;
    video.playsInline = true;
    video.loop = true;
    video.src = videoSource;
    video.setAttribute('aria-label', title);
    stage.append(studyPlayer(video));
    video.play().catch(() => {});
    return;
  }

  const viewer = document.createElement('model-viewer');
  viewer.alt = study.title;
  viewer.setAttribute('camera-controls', '');
  viewer.setAttribute('touch-action', 'pan-y');
  viewer.setAttribute('shadow-intensity', '0.6');
  viewer.setAttribute('camera-orbit', study.orbit || '35deg 70deg auto');
  if (study.environment) viewer.setAttribute('environment-image', study.environment);
  if (study.skybox || (study.environment && !study.background)) viewer.setAttribute('skybox-image', study.skybox || study.environment);
  if (study.background) viewer.style.background = study.background;
  viewer.setAttribute('exposure', study.exposure ?? 1);
  const status = document.createElement('p');
  status.className = 'viewer-status';
  status.setAttribute('role', 'status');
  status.textContent = 'Loading model…';
  function failed() {
    status.textContent = '3D preview unavailable. Close the viewer to browse the images.';
  }
  viewer.addEventListener('error', failed);
  viewer.addEventListener('load', () => status.remove(), {once: true});
  stage.append(viewer, status);
  import('./vendor/model-viewer.min.js').then(() => {
    if (viewer.isConnected) viewer.src = study.model;
  }).catch(failed);
}

function action(label, click) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'secondary';
  button.textContent = label;
  button.addEventListener('click', click);
  return button;
}

function studyCard(study, imageButton) {
  const card = document.createElement('article');
  card.className = 'study-card';
  if (study.images.length) {
    const gallery = study.images.map((src, i) => ({
      src, alt: study.images.length === 1 ? study.title : study.title + ' · view ' + (i + 1)
    }));
    const cover = imageButton(gallery);
    cover.classList.add('study-cover');
    if (gallery.length > 1) {
      const count = document.createElement('span');
      count.textContent = gallery.length + ' images';
      cover.append(count);
    }
    card.append(cover);
  }
  const body = document.createElement('div');
  body.className = 'study-info';
  const title = document.createElement('h4');
  title.textContent = study.title;
  const version = document.createElement('p');
  version.className = 'version';
  version.textContent = study.blender ? 'Blender ' + study.blender : 'Blender version unknown';
  body.append(title, version);
  if (study.status) {
    const badge = document.createElement('span');
    badge.className = 'status';
    badge.textContent = study.status;
    body.append(badge);
  }
  const actions = document.createElement('div');
  actions.className = 'study-actions';
  if (study.model) actions.append(action('3D view', () => openStudy(study)));
  study.videos.forEach((clip, i) => {
    const src = clip.src ?? clip;
    const label = clip.label ?? (study.videos.length === 1 ? 'Play video' : 'Video ' + (i + 1));
    const title = clip.label ? study.title + ' · ' + clip.label : study.title;
    actions.append(action(label, () => openStudy(study, src, title)));
  });
  if (actions.childElementCount) body.append(actions);
  const tutorial = document.createElement(study.tutorial ? 'a' : 'span');
  tutorial.className = 'tutorial-link';
  if (study.tutorial) tutorial.href = study.tutorial;
  tutorial.textContent = study.tutorial ? 'Original tutorial' : 'Tutorial link pending';
  body.append(tutorial);
  card.append(body);
  return card;
}

export async function loadStudies(imageButton, clipFrame) {
  studyPlayer = clipFrame;
  const grid = document.querySelector('.study-grid');
  const filters = document.querySelector('.filters');
  try {
    const response = await fetch('./studies.json?v=cars1');
    if (!response.ok) throw new Error('Missing catalog');
    const studies = await response.json();
    const categories = ['All', ...new Set(studies.map(study => study.category))];
    function select(category) {
      const visible = studies.filter(study => category === 'All' || category === study.category);
      grid.replaceChildren(...visible.map(study => studyCard(study, imageButton)));
      for (const button of filters.children) {
        button.setAttribute('aria-pressed', String(button.textContent === category));
      }
    }
    for (const category of categories) filters.append(action(category, () => select(category)));
    select('All');
  } catch {
    grid.textContent = 'The studies could not be loaded.';
  }
}
