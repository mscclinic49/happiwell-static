/* กล่องเนื้อหาสำหรับหน้าแอดมิน: หัวข้อ / บทความ / รูป / รายการ — อ่านและบันทึกรูปแบบเดิม (Editor.js JSON) */
(function () {
  const I = {
    plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>', up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', head: '<path d="M6 5v14M18 5v14M6 12h12"/>', text: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m4 18 5-4 3 2 4-4 4 4"/>', list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
    link: '<path d="M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 6 6l1-1"/>', upload: '<path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>'
  };
  const svg = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;
  const TYPES = { header: ['หัวข้อ', 'head'], paragraph: ['บทความ', 'text'], image: ['รูป', 'image'], list: ['รายการ', 'list'] };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const pics = (l) => [...(l || [])].filter((f) => f.type.startsWith('image/'));
  const uid = () => Math.random().toString(36).slice(2, 12);
  function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (tag === 'button') e.type = 'button'; return e; }
  function btn(cls, icon, label, fn) { const b = el('button', cls, svg(icon)); b.setAttribute('aria-label', label); b.title = label; b.onclick = fn; return b; }
  // เก็บเฉพาะตัวหนา เอียง ลิงก์ ขึ้นบรรทัด
  function clean(html) {
    const d = new DOMParser().parseFromString('<body>' + html, 'text/html').body;
    const walk = (n) => [...n.childNodes].map((c) => {
      if (c.nodeType === 3) return c.textContent.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      if (c.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(c.tagName)) return '';
      const s = walk(c), t = c.tagName;
      if (t === 'BR') return '<br>';
      if (t === 'B' || t === 'STRONG') return s && `<b>${s}</b>`;
      if (t === 'I' || t === 'EM') return s && `<i>${s}</i>`;
      if (t === 'A') { const h = c.getAttribute('href') || ''; const q = (x) => x.replace(/&/g, '&amp;').replace(/"/g, '&quot;'), at = (n) => c.getAttribute(n) ? ` ${n}="${q(c.getAttribute(n))}"` : ''; return /^(https?:|\/|#|tel:|mailto:|article(\.html)?\?)/i.test(h) ? `<a href="${q(h)}"${at('target')}${at('rel')}>${s}</a>` : s; }
      if (t === 'DIV' || t === 'P') return (c.previousSibling ? '<br>' : '') + s;
      return s;
    }).join('');
    return walk(d).replace(/(<br>|\s|&nbsp;)+$/g, '');
  }
  const plain = (h) => new DOMParser().parseFromString(h || '', 'text/html').body.textContent;
  const make = (type) => ({ id: uid(), type, data: type === 'header' ? { text: '', level: 2 } : type === 'image' ? { file: { url: '' }, caption: '', withBorder: false, stretched: false, withBackground: false } : type === 'list' ? { style: 'unordered', items: [''] } : { text: '' } });

  // opts: upload(file)→url, onChange(), onImageAll(block, index), onRemoved(undo), show(url)→src
  window.BlockEditor = function (root, opts) {
    let blocks = [], open = -1; const busy = new Set();
    const show = opts.show || ((u) => u);
    const changed = () => opts.onChange && opts.onChange();
    root.classList.add('be');

    function editable(b, html, ph, onInput) {
      const d = el('div', 'be-edit'); d.contentEditable = 'true'; d.innerHTML = clean(html || ''); d.dataset.ph = ph;
      d.setAttribute('role', 'textbox'); d.setAttribute('aria-label', ph);
      d.oninput = () => { if (d.innerHTML === '<br>') d.innerHTML = ''; onInput(clean(d.innerHTML)); changed(); };
      d.addEventListener('paste', (e) => {
        e.preventDefault(); const imgs = pics(e.clipboardData.files); if (imgs.length) return addFiles(imgs, blocks.indexOf(b) + 1);
        const t = e.clipboardData.getData('text/plain').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
        document.execCommand('insertText', false, b.type === 'header' ? t.join(' ') : t.shift() || '');
        if (b.type !== 'header' && t.length) { const add = t.map((x) => { const n = make('paragraph'); n.data.text = esc(x); return n; }); blocks.splice(blocks.indexOf(b) + 1, 0, ...add); draw(add[add.length - 1].id); changed(); }
      });
      return d;
    }
    function insert(i, type) { const b = make(type); blocks.splice(i, 0, b); open = -1; draw(b.id); changed(); }
    function move(i, d) {
      const j = i + d; if (j < 0 || j >= blocks.length) return;
      const card = root.querySelector(`[data-id="${blocks[i].id}"]`), y = card.getBoundingClientRect().top;
      [blocks[i], blocks[j]] = [blocks[j], blocks[i]]; open = -1; draw(); changed();
      const n = root.querySelector(`[data-id="${blocks[j].id}"]`);
      window.scrollBy(0, n.getBoundingClientRect().top - y); // กล่องอยู่ใต้นิ้วเดิม กดซ้ำได้เลย
      n.querySelector(d < 0 ? '.be-up' : '.be-down').focus({ preventScroll: true });
    }
    function remove(i) { const own = blocks, [b] = own.splice(i, 1); open = -1; draw(); changed(); opts.onRemoved && opts.onRemoved(() => { own.splice(Math.min(i, own.length), 0, b); }); }

    function plus(i) {
      const w = el('div', 'be-plus' + (open === i ? ' open' : ''));
      const p = btn('be-add', open === i ? 'x' : 'plus', open === i ? 'ปิด' : 'เพิ่มกล่องตรงนี้', () => { open = open === i ? -1 : i; draw(); });
      p.setAttribute('aria-expanded', open === i); w.append(p);
      if (open === i) { const m = el('div', 'be-menu'); for (const t in TYPES) { const b = el('button', '', svg(TYPES[t][1]) + `<span>${TYPES[t][0]}</span>`); b.onclick = () => insert(i, t); m.append(b); } w.append(m); }
      return w;
    }
    const fmt = (target) => {
      const g = el('div', 'be-seg'), act = (b, f) => { b.onmousedown = (e) => e.preventDefault(); b.onclick = f; g.append(b); };
      const B = el('button', '', '<b>B</b>'); B.title = 'ตัวหนา'; B.setAttribute('aria-label', 'ตัวหนา');
      act(B, () => { if (target().contains(getSelection().anchorNode)) document.execCommand('bold'); });
      const L = el('button', '', svg('link')); L.title = 'ใส่ลิงก์'; L.setAttribute('aria-label', 'ใส่ลิงก์');
      act(L, () => {
        const s = getSelection(); if (!s.rangeCount || !target().contains(s.anchorNode)) return;
        const r = s.getRangeAt(0).cloneRange(), a = s.anchorNode.parentElement.closest('a'); 
        if (s.isCollapsed && !a) { opts.toast && opts.toast('ลากคลุมข้อความที่จะใส่ลิงก์ก่อน'); return; }
        const card = target().closest('.be-card'); card.querySelector('.be-link')?.remove();
        const f = el('form', 'be-link'), inp = el('input'); inp.value = a ? a.getAttribute('href') : ''; inp.placeholder = 'https://… หรือ /programs/…'; inp.setAttribute('aria-label', 'ลิงก์');
        const ok = el('button', 'be-ok', 'ตกลง'); ok.type = 'submit'; f.append(inp, ok);
        f.onsubmit = (e) => { e.preventDefault(); let u = inp.value.trim(); if (u && !/^(https?:|\/|tel:|mailto:)/i.test(u)) u = 'https://' + u; f.remove(); s.removeAllRanges(); if (a) r.selectNodeContents(a); s.addRange(r); document.execCommand(u ? 'createLink' : 'unlink', false, u); };
        card.querySelector('.be-head').after(f); inp.focus();
      });
      return g;
    };
    function seg(items, cur, fn) { const g = el('div', 'be-seg'); items.forEach(([v, l]) => { const b = el('button', '', l); b.setAttribute('aria-pressed', v === cur); b.onclick = () => { fn(v); draw(); changed(); }; g.append(b); }); return g; }

    // อัปโหลดลงกล่องรูป: อัปเดตเฉพาะกล่องนั้น ไม่วาดใหม่ทั้งหน้า (พิมพ์กล่องอื่นต่อได้)
    function redraw(b) { const i = blocks.indexOf(b), c = root.querySelector(`[data-id="${b.id}"]`); if (i >= 0 && c) c.replaceWith(card(b, i)); }
    async function setFile(b, files) {
      const [file, ...more] = pics(files); if (!file) return;
      if (more.length) addFiles(more, blocks.indexOf(b) + 1);
      busy.add(b); redraw(b); const url = await opts.upload(file); busy.delete(b);
      if (url) { b.data.file = { url }; changed(); } redraw(b);
    }
    function addFiles(files, at) { const add = pics(files).map((f) => [make('image'), f]); blocks.splice(at, 0, ...add.map((x) => x[0])); open = -1; draw(); changed(); add.forEach(([b, f]) => setFile(b, [f])); }
    root.addEventListener('dragover', (e) => { if ([...(e.dataTransfer.items || [])].some((x) => x.kind === 'file')) e.preventDefault(); });
    root.addEventListener('drop', (e) => { const f = pics(e.dataTransfer.files); if (!f.length || e.defaultPrevented) return; e.preventDefault(); const c = e.target.closest('.be-card'), i = c ? blocks.findIndex((b) => b.id === c.dataset.id) : -1; addFiles(f, i < 0 ? blocks.length : i + 1); });
    function imageBody(b, i) {
      const w = el('div', 'be-img'), inp = el('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true; inp.hidden = true; inp.onchange = () => setFile(b, inp.files);
      const url = !busy.has(b) && ((b.data.file && b.data.file.url) || b.data.url);
      const drop = el('div', url ? 'be-pic' : 'be-drop');
      if (url) { const im = el('img'); im.src = show(url); im.alt = plain(b.data.caption); drop.append(im); }
      else { drop.innerHTML = busy.has(b) ? '<span>กำลังอัปโหลด…</span>' : svg('upload') + '<span>กดเลือกรูป หรือลากรูปมาวาง</span>'; drop.tabIndex = 0; drop.setAttribute('role', 'button'); drop.onclick = () => inp.click(); drop.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } }; }
      drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('hot'); }; drop.ondragleave = () => drop.classList.remove('hot');
      drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('hot'); setFile(b, e.dataTransfer.files); };
      w.append(drop, inp);
      if (url) {
        const row = el('div', 'be-imgrow'), cap = el('input'); cap.value = plain(b.data.caption); cap.placeholder = 'คำอธิบายใต้รูป'; cap.setAttribute('aria-label', 'คำอธิบายใต้รูป'); cap.oninput = () => { b.data.caption = cap.value.trim(); changed(); };
        const ch = el('button', 'be-btn', 'เปลี่ยนรูป'); ch.onclick = () => inp.click();
        const all = el('button', 'be-btn', 'ใช้รูปนี้ทุกภาษา'); all.onclick = () => opts.onImageAll(b, blocks.indexOf(b));
        row.append(cap, ch, all); w.append(row);
      }
      return w;
    }
    function listBody(b) {
      const t = el(b.data.style === 'ordered' ? 'ol' : 'ul', 'be-list'); t.dataset.ph = 'พิมพ์ทีละข้อ กด Enter เพื่อขึ้นข้อใหม่';
      t.contentEditable = 'true'; t.setAttribute('role', 'textbox'); t.setAttribute('aria-label', 'รายการ');
      const items = (b.data.items || []).map((x) => typeof x === 'string' ? x : (x.content || '')); t.innerHTML = (items.length ? items : ['']).map((x) => `<li>${clean(x) || '<br>'}</li>`).join('');
      const read = () => { b.data.items = [...t.querySelectorAll('li')].map((li) => clean(li.innerHTML)).filter(Boolean); };
      t.oninput = () => { if (!t.querySelector('li')) { t.innerHTML = '<li><br></li>'; getSelection().collapse(t.firstChild, 0); } read(); changed(); };
      t.onkeydown = (e) => { if (e.key !== 'Enter') return; const li = getSelection().anchorNode?.parentElement?.closest('li') || getSelection().anchorNode?.closest?.('li'); if (li && !li.textContent.trim()) e.preventDefault(); };
      t.addEventListener('paste', (e) => {
        e.preventDefault(); const x = e.clipboardData.getData('text/plain').split(/\r?\n/).map((s) => s.replace(/^\s*([•\-–*]|\d+[.)])\s+/, '').trim()).filter(Boolean);
        document.execCommand('insertText', false, x.shift() || '');
        if (x.length) { read(); let li = getSelection().anchorNode; li = (li.nodeType === 1 ? li : li.parentElement).closest('li'); for (const s of x) { const n = el('li', '', esc(s)); (li || t.lastElementChild).after(n); li = n; } read(); changed(); }
      });
      return t;
    }
    function card(b, i) {
      const c = el('section', 'be-card'); c.dataset.id = b.id;
      const T = TYPES[b.type] || ['ข้อความอ้างอิง', 'text'], h = el('div', 'be-head'), name = el('div', 'be-name', svg(T[1]) + `<span>${T[0]}</span>`), tools = el('div', 'be-tools');
      let body;
      if (b.type === 'header') { body = editable(b, b.data.text, 'พิมพ์หัวข้อ', (v) => { b.data.text = v; }); body.classList.add('h' + b.data.level); body.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); insert(blocks.indexOf(b) + 1, 'paragraph'); } }; tools.append(seg([[2, 'ใหญ่'], [3, 'ย่อย']], b.data.level === 3 ? 3 : 2, (v) => { b.data.level = v; })); }
      else if (b.type === 'image') body = imageBody(b, i);
      else if (b.type === 'list') { body = listBody(b); tools.append(fmt(() => body), seg([['unordered', '•'], ['ordered', '1.']], b.data.style === 'ordered' ? 'ordered' : 'unordered', (v) => { b.data.style = v; })); }
      else { body = editable(b, b.data.text, 'พิมพ์เนื้อหา', (v) => { b.data.text = v; }); body.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); document.execCommand('insertLineBreak'); } }; tools.append(fmt(() => body)); }
      const mv = el('div', 'be-move'), up = btn('be-ic be-up', 'up', 'เลื่อนขึ้น', () => move(blocks.indexOf(b), -1)), dn = btn('be-ic be-down', 'down', 'เลื่อนลง', () => move(blocks.indexOf(b), 1));
      up.disabled = i === 0; dn.disabled = i === blocks.length - 1;
      mv.append(up, dn, btn('be-ic be-del', 'trash', 'ลบกล่อง', () => remove(blocks.indexOf(b))));
      h.append(name, tools, mv); c.append(h, body); return c;
    }
    function draw(focusId) {
      const f = document.createDocumentFragment(); f.append(plus(0)); blocks.forEach((b, i) => f.append(card(b, i), plus(i + 1))); root.replaceChildren(f);
      if (focusId) { const c = root.querySelector(`[data-id="${focusId}"]`); c.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); (c.querySelector('[contenteditable],.be-drop'))?.focus({ preventScroll: true }); }
    }
    return {
      load(list) { blocks = list; blocks.forEach((b) => { if (!b.id || blocks.some((x) => x !== b && x.id === b.id)) b.id = uid(); }); open = blocks.length ? -1 : 0; draw(); },
      busy: () => busy.size > 0
    };
  };
})();

/* ฟอร์มแก้ไขแยกภาษา ใช้ร่วมกันทั้งหน้าบทความและหน้าโปรแกรม */
(function () {
  const $ = (id) => document.getElementById(id);
  const LANG = { th: 'ไทย', en: 'อังกฤษ', my: 'พม่า', zh: 'จีน' };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const copy = (o) => JSON.parse(JSON.stringify(o ?? null));
  const filled = (b) => b.type === 'image' ? !!((b.data.file && b.data.file.url) || b.data.url) : b.type === 'list' ? (b.data.items || []).some(Boolean) : ['header', 'paragraph', 'quote'].includes(b.type) ? !!(b.data.text || '').trim() : true;
  let timer;
  function toast(msg, act, fn) {
    const t = $('toast'); t.textContent = msg; t.className = 'toast show' + (act === true ? ' error' : '');
    if (typeof act === 'string') { const b = document.createElement('button'); b.type = 'button'; b.textContent = act; b.onclick = () => { fn(); t.classList.remove('show'); }; t.append(b); }
    clearTimeout(timer); timer = setTimeout(() => t.classList.remove('show'), typeof act === 'string' ? 7000 : act ? 5000 : 3000);
  }
  // ย่อรูปเป็น WebP ก่อนอัปโหลด ให้หน้าเว็บโหลดเร็ว
  async function shrinkImage(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file; // gif/svg ไม่แตะ
    try {
      const bmp = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
      cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
      const blob = await new Promise((r) => cv.toBlob(r, 'image/webp', 0.85));
      if (!blob || (k === 1 && blob.size >= file.size)) return file;
      return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.webp', { type: 'image/webp' });
    } catch (e) { return file; }
  }
  async function uploadImage(sb, folder, file) {
    const f = await shrinkImage(file);
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 6)}-${f.name.replace(/[^A-Za-z0-9._-]/g, '') || 'img'}`;
    const { error } = await sb.storage.from('article-images').upload(path, f, { contentType: f.type, cacheControl: '31536000' });
    if (error) { toast('อัปโหลดรูปไม่สำเร็จ: ' + error.message, true); return null; }
    return sb.storage.from('article-images').getPublicUrl(path).data.publicUrl;
  }
  // o: sb, titleKey, bodyKey, textKeys, lineKeys, folder, coverFolder, googleUrl(lang), googleTitle(), googleDesc(), onOpenLang(lang, d), onKeep(lang, d), previewExtra(d)
  window.LangEditor = function (o) {
    let D = {}, cur = 'th', cover = null, dirty = false, coverBusy = false;
    const upload = (f) => uploadImage(o.sb, o.folder, f);
    const mark = () => { dirty = true; };
    const ed = BlockEditor($('blocks'), {
      upload, toast, onChange: () => { D[cur].edited = true; mark(); },
      onRemoved: (put) => { const l = cur, box = D; toast('ลบกล่องแล้ว', 'เลิกทำ', () => { put(); if (box !== D) return; if (l !== cur) openLang(l); else ed.load(D[l].blocks); }); },
      onImageAll(b, i) {
        const total = Math.max(1, D[cur].blocks.length - 1), undo = [], url = b.data.file.url;
        for (const l in LANG) {
          const A = D[l].blocks; if (l === cur || !A.length || A.some((x) => x.type === 'image' && x.data.file && x.data.file.url === url)) continue;
          const n = { id: Math.random().toString(36).slice(2, 12), type: 'image', data: { ...copy(b.data), caption: '' } };
          A.splice(Math.round(i / total * A.length), 0, n); undo.push([l, n, D[l].edited]); D[l].edited = true;
        }
        if (!undo.length) return toast('ทุกภาษาที่มีเนื้อหาใช้รูปนี้อยู่แล้ว');
        mark(); const box = D;
        toast('ใส่รูปนี้ในภาษา' + undo.map((x) => LANG[x[0]]).join(' ') + 'แล้ว', 'เลิกทำ', () => { undo.forEach(([l, n, was]) => { const A = box[l].blocks, k = A.indexOf(n); if (k >= 0) A.splice(k, 1); box[l].edited = was; }); if (box === D) ed.load(D[cur].blocks); });
      }
    });
    function keep() {
      const d = D[cur]; if (!d) return;
      o.textKeys.forEach((k) => { d.v[k] = $('f-' + k).value.trim(); });
      (o.lineKeys || []).forEach((k) => { d.v[k] = $('f-' + k).value.split('\n').map((s) => s.trim()).filter(Boolean); });
      if (o.onKeep) o.onKeep(cur, d);
    }
    function drawLangs() {
      $('langs').replaceChildren(...Object.keys(LANG).map((l) => {
        const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<i></i>' + LANG[l];
        const has = l === cur ? $('f-' + o.titleKey).value.trim() : D[l].v[o.titleKey];
        b.classList.toggle('none', !has); b.title = has ? 'มีเนื้อหาแล้ว' : 'ยังไม่มีเนื้อหา'; b.setAttribute('aria-pressed', l === cur);
        b.onclick = () => { if (l !== cur) openLang(l); }; return b;
      }));
    }
    function openLang(l, fresh) {
      if (!fresh) keep(); cur = l; const d = D[l];
      o.textKeys.forEach((k) => { $('f-' + k).value = d.v[k] || ''; $('f-' + k).lang = l; });
      (o.lineKeys || []).forEach((k) => { $('f-' + k).value = (d.v[k] || []).join('\n'); $('f-' + k).lang = l; });
      $('blocks').lang = l; ed.load(d.blocks); if (o.onOpenLang) o.onOpenLang(l, d); drawLangs(); google();
    }
    const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
    function google() {
      $('g-url').textContent = 'happiwellclinic.com › ' + (cur === 'th' ? '' : cur + ' › ') + o.path + ' › ' + ($('s-slug').value || '…');
      $('g-title').textContent = cut($('f-seo_title').value || o.googleTitle(), 65);
      $('g-desc').textContent = cut($('f-seo_description').value || o.googleDesc(), 160);
    }
    function setCover(u) {
      cover = u || null; const c = $('cover');
      if (cover) { const i = new Image(); i.src = cover; i.alt = 'รูปหน้าปก'; c.replaceChildren(i); } else c.innerHTML = '<span>กดเลือกรูป หรือลากรูปมาวาง</span>';
      $('cover-remove').hidden = !cover;
    }
    async function takeCover(f) {
      if (!f || !f.type.startsWith('image/')) return;
      const old = cover, box = D; coverBusy = true; $('cover').innerHTML = '<span>กำลังอัปโหลด…</span>';
      const u = await uploadImage(o.sb, o.coverFolder, f); coverBusy = false; if (box !== D) return; if (u) mark(); setCover(u || old);
    }
    $('cover').onclick = () => $('cover-file').click();
    $('cover').onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('cover-file').click(); } };
    $('cover').ondragover = (e) => e.preventDefault(); $('cover').ondrop = (e) => { e.preventDefault(); takeCover(e.dataTransfer.files[0]); };
    $('cover-file').onchange = (e) => { takeCover(e.target.files[0]); e.target.value = ''; };
    $('cover-remove').onclick = () => { const u = cover; setCover(null); mark(); toast('ลบรูปหน้าปกแล้ว', 'เลิกทำ', () => setCover(u)); };
    $('editor-view').addEventListener('input', (e) => { mark(); if (e.target.id === 'f-' + o.titleKey) drawLangs(); if (/^[fs]-/.test(e.target.id)) google(); });
    addEventListener('beforeunload', (e) => { if (dirty && $('editor-view').style.display === 'block') e.preventDefault(); });

    $('pv-btn').onclick = () => {
      keep(); const d = D[cur], b = $('pv-b'); b.lang = cur; b.replaceChildren();
      const add = (t, h, c) => { const e = document.createElement(t); if (c) e.className = c; e.innerHTML = h; b.append(e); return e; };
      const fig = (u, cap) => { const f = add('figure', ''), i = new Image(); i.src = u; f.append(i); if (cap) { const c = document.createElement('figcaption'); c.textContent = cap; f.append(c); } };
      add('h1', esc(d.v[o.titleKey])); if (cover) fig(cover); if (d.v.summary) add('div', esc(d.v.summary), 'qa'); if (d.v.short_desc) add('p', esc(d.v.short_desc));
      d.blocks.filter(filled).forEach((x) => { const v = x.data; if (x.type === 'image') fig((v.file && v.file.url) || v.url, v.caption); else if (x.type === 'list') add(v.style === 'ordered' ? 'ol' : 'ul', v.items.map((i) => `<li>${typeof i === 'string' ? i : i.content || ''}</li>`).join('')); else add(x.type === 'header' ? 'h' + (v.level === 3 ? 3 : 2) : x.type === 'quote' ? 'blockquote' : 'p', v.text || ''); });
      if (o.previewExtra) o.previewExtra(d, add, cur);
      $('pv-t').textContent = 'ตัวอย่าง: ภาษา' + LANG[cur]; $('pv').showModal(); b.scrollTop = 0;
    };
    $('pv-x').onclick = () => $('pv').close(); $('pv').onclick = (e) => { if (e.target === $('pv')) $('pv').close(); };
    $('pv-b').addEventListener('click', (e) => { if (e.target.closest('a')) e.preventDefault(); });

    return {
      get lang() { return cur; }, get cover() { return cover; }, data: () => D, mark, google, openLang, upload,
      load(row) {
        D = {};
        for (const l in LANG) {
          const s = l === 'th' ? row : (row[l] && typeof row[l] === 'object' ? row[l] : {}), raw = s[o.bodyKey]; let blocks = [];
          if (raw) try { blocks = JSON.parse(raw).blocks || []; } catch (e) { blocks = [{ type: 'paragraph', data: { text: esc(raw) } }]; }
          D[l] = { v: copy(s), raw: raw ?? null, blocks: blocks.map((b) => ({ ...b, data: b.data || {} })), edited: false };
        }
        cur = 'th'; setCover(row.cover_image); openLang('th', true); dirty = false;
      },
      // ตรวจก่อนบันทึก แล้วคืนข้อมูลทุกภาษา (ภาษาที่ไม่ได้แก้เนื้อหา ใช้ข้อความเดิมทุกตัวอักษร)
      collect(needBody) {
        if (ed.busy() || coverBusy) { toast('รอรูปอัปโหลดให้เสร็จก่อน', true); return null; }
        keep(); const out = {};
        for (const l in LANG) {
          const d = D[l], list = d.blocks.filter(filled), body = d.edited ? (list.length ? JSON.stringify({ time: Date.now(), blocks: list, version: '2.29.1' }) : null) : d.raw;
          if (!d.v[o.titleKey] && (l === 'th' || list.length)) { openLang(l); $('f-' + o.titleKey).focus(); toast(`ใส่${o.titleLabel}ภาษา${LANG[l]}ก่อน`, true); return null; }
          if (l === 'th' && needBody && !list.length) { openLang(l); toast('ใส่เนื้อหาภาษาไทยอย่างน้อย 1 กล่องก่อน', true); return null; }
          const v = {}; if (l !== 'th') for (const k in d.v) { const x = d.v[k]; if (x != null && x !== '' && !(Array.isArray(x) && !x.length)) v[k] = x; }
          else [...o.textKeys, ...(o.lineKeys || []), ...(o.extraKeys || [])].forEach((k) => { const x = d.v[k]; v[k] = Array.isArray(x) ? x : (x || null); });
          if (body) v[o.bodyKey] = body; else if (l === 'th') v[o.bodyKey] = null; else delete v[o.bodyKey];
          out[l] = v;
        }
        return out;
      },
      done() { dirty = false; },
      canLeave: () => !dirty || confirm('ยังไม่ได้บันทึก ออกจากหน้านี้เลยไหม? ข้อความที่แก้จะหายไป')
    };
  };

  window.HW = {
    $, LANG, esc, toast,
    slugify: (s) => String(s || '').toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim().replace(/[\s-]+/g, '-').replace(/^-|-$/g, ''),
    date: (v) => { if (!v) return ''; const d = new Date(v), p = (n) => String(n).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${p((d.getFullYear() + 543) % 100)}`; },
    parseDate(s) { const m = s.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/); if (!m) return null; let y = +m[3]; if (y < 100) y += 2500; if (y > 2400) y -= 543; const d = new Date(y, m[2] - 1, +m[1], 9); return d.getMonth() === m[2] - 1 && d.getDate() === +m[1] ? d.toISOString() : null; },
    langBadges: (has) => Object.keys(LANG).map((l) => `<span class="lg${has[l] ? ' on' : ''}" title="${LANG[l]}: ${has[l] ? 'มีแล้ว' : 'ยังไม่มี'}">${LANG[l]}</span>`).join(''),
    // ล็อกอินผ่าน MSC HR; คืน role หรือ null ถ้าถูกส่งกลับหน้าเข้าสู่ระบบ
    async auth(sb, url, key) {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) { location.href = 'admin-login.html'; return false; }
      try {
        const vd = await (await fetch(url + '/functions/v1/hr-sso', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: key, Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify({ action: 'verify' }) })).json();
        if (!vd.ok) { await sb.auth.signOut(); location.href = 'admin-login.html?e=' + encodeURIComponent(vd.error || 'กรุณาเข้าสู่ระบบใหม่'); return false; }
        window.WEB_ROLE = vd.role;
        if (vd.role !== 'admin') { document.body.classList.add('role-user'); $('s-pub').disabled = true; $('s-pub').title = 'เฉพาะแอดมินเท่านั้นที่เผยแพร่ได้'; }
      } catch (e) { /* ถ้าเช็กไม่ได้ ฐานข้อมูลยังคุมสิทธิ์อยู่ */ }
      return true;
    }
  };
})();
