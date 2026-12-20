const WORDS = window.GRAMMAR_DATA.words;
const TREES = window.GRAMMAR_DATA.trees;

const GAP_X = 18;
const GAP_Y = 30;

const TAG_NAMES = {t: '名词短语', d: '谓语', k: '修饰语', b: '后置词短语',
  p: '句子／从句', h: '虚词', c: '连词'};

const wordPop = document.createElement('div');
wordPop.className = 'word-pop';
document.body.appendChild(wordPop);
let wordPinned = null;

function placeWordPop(anchor) {
  const r = anchor.getBoundingClientRect();
  wordPop.style.display = 'block';
  const pw = wordPop.offsetWidth, ph = wordPop.offsetHeight;
  let left = r.left + r.width / 2 - pw / 2;
  left = Math.max(8, Math.min(left, window.innerWidth - pw - 8));
  let top = r.top - ph - 10;
  if (top < 60) top = r.bottom + 10;
  wordPop.style.left = left + 'px';
  wordPop.style.top = top + 'px';
}

function showWord(anchor) {
  const d = WORDS[anchor.dataset.w];
  if (!d) return;
  wordPop.replaceChildren();
  const head = document.createElement('div');
  head.className = 'wp-head';
  const form = document.createElement('span');
  form.className = 'wp-form';
  form.textContent = anchor.textContent;
  head.appendChild(form);
  if (d.t) {
    const t = document.createElement('span');
    t.className = 'wp-type';
    t.textContent = d.t;
    head.appendChild(t);
  }
  const multi = Boolean(d.m && (d.m.length > 1 || d.m[0].role !== '词干'));
  if (d.r && !multi) {
    const r = document.createElement('span');
    r.className = 'wp-rom';
    r.textContent = d.r;
    head.appendChild(r);
  }
  wordPop.appendChild(head);
  if (d.m && (d.m.length > 1 || d.m[0].role !== '词干')) {
    const list = document.createElement('div');
    list.className = 'wp-morph';
    d.m.forEach(part => {
      const row = document.createElement('div');
      row.className = 'wp-mrow';
      const f = document.createElement('span');
      f.className = 'wp-f';
      f.textContent = part.f;
      const role = document.createElement('span');
      role.className = 'wp-role';
      role.textContent = part.role;
      row.appendChild(f);
      row.appendChild(role);
      if (part.r) {
        const r = document.createElement('span');
        r.className = 'wp-r';
        r.textContent = part.r;
        row.appendChild(r);
      }
      list.appendChild(row);
    });
    wordPop.appendChild(list);
  }
  if (d.l && d.l !== anchor.textContent && !(d.m && d.m.some(p => p.role === '词干'))) {
    const l = document.createElement('div');
    l.className = 'wp-lemma';
    l.textContent = '词位 ' + d.l;
    wordPop.appendChild(l);
  }
  if (d.p) {
    const ipa = document.createElement('div');
    ipa.className = 'wp-ipa';
    ipa.textContent = d.p;
    wordPop.appendChild(ipa);
  }
  if (d.d) {
    const def = document.createElement('div');
    def.className = 'wp-def';
    def.textContent = d.d;
    wordPop.appendChild(def);
  }
  placeWordPop(anchor);
}

function hideWord() {
  if (!wordPinned) wordPop.style.display = 'none';
}

function bindAllWords() {
  document.querySelectorAll('.w').forEach(w => {
    if (w.dataset.bound) return;
    w.dataset.bound = '1';
    bindWord(w);
  });
}

function bindWord(span) {
  span.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') showWord(span); });
  span.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hideWord(); });
  span.addEventListener('click', e => {
    e.stopPropagation();
    if (wordPinned === span) { wordPinned = null; wordPop.style.display = 'none'; }
    else { wordPinned = span; showWord(span); }
  });
}

function fillLabel(label, data) {
  (data.segs || [data.label]).forEach(part => {
    if (part === ' ' || !WORDS[part]) {
      label.appendChild(document.createTextNode(part));
      return;
    }
    const w = document.createElement('span');
    w.className = 'w';
    w.textContent = part;
    w.dataset.w = part;
    label.appendChild(w);
  });
}

function buildNode(canvas, data, depth) {
  const el = document.createElement('div');
  el.className = 'node' + (data.core ? ' core' : '');
  el.innerHTML = '<span class="tag">' + data.type + '</span><span class="label"></span>';
  const tag = el.querySelector('.tag');
  tag.title = TAG_NAMES[data.type] || data.type;
  tag.setAttribute('aria-label', tag.title);
  fillLabel(el.querySelector('.label'), data);
  canvas.appendChild(el);
  const node = {data, el, depth, children: []};
  (data.children || []).forEach(c => node.children.push(buildNode(canvas, c, depth + 1)));
  return node;
}

function measure(node) {
  const own = node.el.offsetWidth;
  if (!node.children.length) { node.w = own; return; }
  let sum = 0;
  node.children.forEach(c => { measure(c); sum += c.w; });
  sum += GAP_X * (node.children.length - 1);
  node.w = Math.max(own, sum);
}

function collectRows(node, rows) {
  rows[node.depth] = Math.max(rows[node.depth] || 0, node.el.offsetHeight);
  node.children.forEach(c => collectRows(c, rows));
}

function place(node, left, rowTop) {
  const own = node.el.offsetWidth;
  node.x = left + (node.w - own) / 2;
  node.y = rowTop[node.depth];
  node.el.style.left = node.x + 'px';
  node.el.style.top = node.y + 'px';
  if (!node.children.length) return;
  const total = node.children.reduce((s, c) => s + c.w, 0) + GAP_X * (node.children.length - 1);
  let childLeft = left + (node.w - total) / 2;
  node.children.forEach(c => {
    place(c, childLeft, rowTop);
    childLeft += c.w + GAP_X;
  });
}

function edges(node, svg) {
  const py = node.y + node.el.offsetHeight;
  node.children.forEach(c => {
    const px = node.x + node.el.offsetWidth / 2;
    const cx = c.x + c.el.offsetWidth / 2;
    const cy = c.y;
    const mid = py + (cy - py) / 2;
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', `M ${px} ${py} V ${mid} H ${cx} V ${cy}`);
    svg.appendChild(path);
    edges(c, svg);
  });
}

function layoutTree(host, data) {
  host.innerHTML = '';
  const canvas = document.createElement('div');
  canvas.className = 'tree-canvas';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('tree-svg');
  svg.setAttribute('aria-hidden', 'true');
  host.setAttribute('role', 'img');
  host.setAttribute('aria-label', data.label);
  canvas.appendChild(svg);
  host.appendChild(canvas);

  const root = buildNode(canvas, data, 0);
  measure(root);

  const rows = [];
  collectRows(root, rows);
  const rowTop = [];
  let top = 0;
  rows.forEach((h, d) => { rowTop[d] = top; top += h + GAP_Y; });
  place(root, 0, rowTop);

  const width = Math.ceil(root.w);
  const height = Math.max(1, top - GAP_Y);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('width', width);
  svg.setAttribute('height', height);
  edges(root, svg);

  // 窄屏或深树：优先缩放到卡片宽度；缩放低于 0.78 就停止缩字，改横向滚动。
  const box = host.parentElement;
  const cs = getComputedStyle(box);
  const inner = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const avail = Math.max(320, inner);
  const fit = avail / width;
  const scale = fit >= 0.78 ? Math.min(1, fit) : 1;
  host.style.position = 'relative';
  host.style.width = Math.ceil(width * scale) + 'px';
  host.style.height = Math.ceil(height * scale) + 'px';
  canvas.style.position = 'absolute';
  canvas.style.left = '0';
  canvas.style.top = '0';
  canvas.style.width = width + 'px';
  canvas.style.height = height + 'px';
  canvas.style.transformOrigin = 'top left';
  canvas.style.transform = scale < 1 ? `scale(${scale})` : 'none';
}

function renderAll() {
  document.querySelectorAll('.tree').forEach(host => {
    const data = TREES[host.dataset.tree];
    if (data) layoutTree(host, data);
  });
  bindAllWords();
  cacheSpy();
}

if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => requestAnimationFrame(renderAll));
} else {
  window.addEventListener('load', () => requestAnimationFrame(renderAll));
}
// 滚动高亮 + 回到顶部
const sideLinks = [...document.querySelectorAll('.sidebar a[href^="#"]')];
const sideInd = document.createElement('div');
sideInd.className = 'side-ind';
document.querySelector('.sidebar').appendChild(sideInd);
function moveInd(a) {
  if (!a) return;
  sideInd.style.top = a.offsetTop + 'px';
  sideInd.style.height = a.offsetHeight + 'px';
}
let spyTops = [];
const topLinks = [...document.querySelectorAll('.topnav a[href^="#"]')];
let topTops = [];
function cacheSpy() {
  spyTops = sideLinks.map(a => {
    const el = document.querySelector(a.getAttribute('href'));
    return el ? {a, top: el.getBoundingClientRect().top + window.scrollY} : null;
  }).filter(Boolean);
  topTops = topLinks.map(a => {
    const el = document.querySelector(a.getAttribute('href'));
    return el ? {a, top: el.getBoundingClientRect().top + window.scrollY} : null;
  }).filter(Boolean);
}
let lastActive = null;
function keepVisible(a) {
  const sb = document.querySelector('.sidebar');
  if (!sb || !a) return;
  const sr = sb.getBoundingClientRect();
  const ar = a.getBoundingClientRect();
  const pad = 10;
  if (ar.top < sr.top + pad) sb.scrollTop -= (sr.top + pad - ar.top);
  else if (ar.bottom > sr.bottom - pad) sb.scrollTop += (ar.bottom - (sr.bottom - pad));
}
function spy() {
  const y = window.scrollY + 92;
  let current = spyTops.length ? spyTops[0].a : sideLinks[0];
  for (const item of spyTops) if (item.top <= y) current = item.a;
  sideLinks.forEach(a => a.classList.toggle('on', a === current));
  if (current !== lastActive) {
    lastActive = current;
    keepVisible(current);
  }
  moveInd(current);
  let curTop = topTops.length ? topTops[0].a : null;
  for (const item of topTops) if (item.top <= y) curTop = item.a;
  topLinks.forEach(a => a.classList.toggle('on', a === curTop));
  const top = document.getElementById('toTop');
  if (top) top.dataset.on = window.scrollY > 700 ? 'true' : 'false';
}
window.addEventListener('scroll', () => { wordPinned = null; wordPop.style.display = 'none'; }, {passive: true});
document.addEventListener('pointerdown', e => {
  if (wordPop.style.display !== 'block') return;
  if (wordPop.contains(e.target) || e.target.closest('.w')) return;
  wordPinned = null;
  wordPop.style.display = 'none';
});
window.addEventListener('scroll', spy, {passive: true});
window.addEventListener('resize', () => { clearTimeout(window.__spyTimer); window.__spyTimer = setTimeout(cacheSpy, 120); });
const topBtn = document.getElementById('toTop');
if (topBtn) topBtn.addEventListener('click', () => window.scrollTo({top: 0, behavior: 'smooth'}));
cacheSpy();
spy();
moveInd(document.querySelector('.sidebar a.on'));

// 每棵树按容器宽度重排；只响应宽度变化，避免高度变化造成循环。
const treeScrolls = [...document.querySelectorAll('.tree-scroll')];
if ('ResizeObserver' in window) {
  const widths = new WeakMap();
  const ro = new ResizeObserver(entries => {
    for (const en of entries) {
      const w = Math.round(en.contentRect.width);
      if (widths.get(en.target) === w) continue;
      widths.set(en.target, w);
      const host = en.target.querySelector('.tree');
      if (host && TREES[host.dataset.tree]) layoutTree(host, TREES[host.dataset.tree]);
      clearTimeout(window.__spyTimer);
      window.__spyTimer = setTimeout(cacheSpy, 80);
    }
  });
  treeScrolls.forEach(el => ro.observe(el));
} else {
  window.addEventListener('resize', () => {
    clearTimeout(window.__treeTimer);
    window.__treeTimer = setTimeout(renderAll, 120);
  });
}
