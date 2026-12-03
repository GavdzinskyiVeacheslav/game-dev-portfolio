function createMinimap(pre, code, title) {
  const map = document.createElement('div');
  map.className = 'snippet-map';
  map.tabIndex = 0;
  map.setAttribute('role', 'scrollbar');
  map.setAttribute('aria-orientation', 'vertical');
  map.setAttribute('aria-controls', pre.id);
  map.setAttribute('aria-label', title + ' code minimap');
  map.setAttribute('aria-valuemin', '0');
  map.setAttribute('aria-valuemax', '100');

  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = code.textContent.split(/\r\n?|\n/).length * 3;
  const thumb = document.createElement('div');
  thumb.className = 'snippet-map-thumb';
  map.append(canvas, thumb);

  // Draw the same highlighted tokens and indentation as the full-size code.
  requestAnimationFrame(() => {
    const ctx = canvas.getContext('2d');
    const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
    let x = 0;
    let y = 0;
    while (walker.nextNode()) {
      const node = walker.currentNode;
      ctx.fillStyle = getComputedStyle(node.parentElement).color;
      for (const part of node.data.match(/\r\n?|\n|[^\S\r\n]+|\S+/g) ?? []) {
        if (/^[\r\n]/.test(part)) {
          x = 0;
          y += 3;
        } else {
          const width = part.replaceAll('\t', '    ').length * 1.6;
          if (part.trim()) ctx.fillRect(x, y, width, 2);
          x += width;
        }
      }
    }
  });

  const clamp = (value, limit) => Math.max(0, Math.min(value, limit));
  function view() {
    const expanded = pre.closest('.snippet').classList.contains('expanded');
    const height = pre.scrollHeight;
    const visible = Math.min(height, expanded ? window.innerHeight : pre.clientHeight);
    const limit = height - visible;
    const top = expanded ? -pre.getBoundingClientRect().top : pre.scrollTop;
    return {expanded, height, visible, limit, top: clamp(top, limit)};
  }
  function sync() {
    const {height, visible, top, limit} = view();
    if (!height) return;
    thumb.style.top = (100 * top / height) + '%';
    thumb.style.height = (100 * visible / height) + '%';
    map.setAttribute('aria-valuenow', String(limit ? Math.round(100 * top / limit) : 0));
  }
  function seek(position) {
    const {expanded, limit} = view();
    const top = clamp(position, limit);
    if (expanded) {
      window.scrollBy({top: pre.getBoundingClientRect().top + top, behavior: 'instant'});
    } else {
      pre.scrollTop = top;
    }
    sync();
  }
  let grabOffset = 0;
  let track;
  function pointerPosition(event) {
    return (event.clientY - track.top) / track.height * view().height;
  }
  map.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    track = map.getBoundingClientRect();
    const {top, visible} = view();
    const position = pointerPosition(event);
    grabOffset = position >= top && position <= top + visible ? position - top : visible / 2;
    map.setPointerCapture(event.pointerId);
    seek(position - grabOffset);
  });
  map.addEventListener('pointermove', event => {
    if (map.hasPointerCapture(event.pointerId)) seek(pointerPosition(event) - grabOffset);
  });
  map.addEventListener('keydown', event => {
    const {top, visible, limit} = view();
    const line = parseFloat(getComputedStyle(pre).lineHeight);
    const positions = {ArrowUp: top - line, ArrowDown: top + line, PageUp: top - visible,
      PageDown: top + visible, Home: 0, End: limit};
    if (!Object.hasOwn(positions, event.key)) return;
    event.preventDefault();
    seek(positions[event.key]);
  });
  pre.addEventListener('scroll', sync, {passive: true});
  window.addEventListener('scroll', sync, {passive: true});
  new ResizeObserver(sync).observe(map);
  return map;
}

export function renderSnippet(entry) {
  const card = document.createElement('article');
  card.className = 'snippet';
  const header = document.createElement('header');
  const title = document.createElement('h3');
  title.textContent = entry.title;
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.textContent = 'Copy code';
  copy.setAttribute('aria-live', 'polite');
  header.append(title, copy);
  card.append(header);
  if (entry.description) {
    const description = document.createElement('p');
    description.textContent = entry.description;
    card.append(description);
  }

  const pre = document.createElement('pre');
  pre.id = 'snippet-' + entry.id;
  pre.tabIndex = 0;
  pre.setAttribute('aria-label', entry.title);
  const code = document.createElement('code');
  code.className = 'language-csharp';
  code.textContent = entry.body;
  pre.append(code);
  const prism = window.Prism;
  if (prism?.languages.csharp) prism.highlightElement(code);
  const gutter = document.createElement('span');
  gutter.className = 'snippet-lines';
  gutter.setAttribute('aria-hidden', 'true');
  const lineCount = code.textContent.replace(/\r?\n$/, '').split(/\r\n?|\n/).length;
  gutter.textContent = Array.from({length: lineCount}, (_, index) => index + 1).join('\n');
  pre.prepend(gutter);

  // Keep ten full lines visible even when the platform reserves space for a horizontal scrollbar.
  const resize = new ResizeObserver(() => {
    const scrollbar = pre.offsetHeight - pre.clientHeight;
    pre.style.setProperty('--scrollbar-height', scrollbar + 'px');
  });
  resize.observe(pre);
  const expand = document.createElement('button');
  expand.type = 'button';
  expand.textContent = 'Show full code';
  expand.className = 'snippet-expand';
  expand.setAttribute('aria-controls', pre.id);
  expand.setAttribute('aria-expanded', 'false');
  const collapse = document.createElement('button');
  collapse.type = 'button';
  collapse.className = 'snippet-collapse';
  collapse.textContent = 'Collapse code';
  collapse.setAttribute('aria-controls', pre.id);
  collapse.setAttribute('aria-expanded', 'true');
  collapse.hidden = true;
  header.insertBefore(collapse, copy);
  function toggleCode() {
    const expanded = card.classList.toggle('expanded');
    collapse.hidden = !expanded;
    expand.setAttribute('aria-expanded', String(expanded));
    expand.textContent = expanded ? 'Collapse code' : 'Show full code';
    if (!expanded) {
      pre.scrollTop = 0;
      expand.focus();
      header.scrollIntoView({block: 'nearest', behavior: 'instant'});
    }
  }
  expand.addEventListener('click', toggleCode);
  collapse.addEventListener('click', toggleCode);
  let feedbackTimer;
  copy.addEventListener('click', async () => {
    clearTimeout(feedbackTimer);
    try {
      await navigator.clipboard.writeText(entry.body);
      copy.textContent = 'Copied!';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      copy.textContent = 'Press Ctrl/Cmd+C';
    }
    feedbackTimer = setTimeout(() => { copy.textContent = 'Copy code'; }, 2500);
  });
  const editor = document.createElement('div');
  editor.className = 'snippet-editor';
  editor.append(pre, createMinimap(pre, code, entry.title));
  card.append(editor, expand);
  return card;
}
