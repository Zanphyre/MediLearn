// Mini moteur Markdown, avec quelques extensions propres à MediLearn :
//   {{terme::définition}}                     -> terme survolable (alimente le glossaire)
//   > [!retenir] Titre  /  [!clinique]  /  [!attention]  /  [!etymo]  /  [!note]
//   @figure: url | légende | crédit (auteur, licence) | lien source
//   @schema: fichier.svg | légende            -> schéma SVG interactif (assets/schemas)
//   @animation: id | légende                  -> animation pédagogique (js/anim/defs/id.js)

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function slug(s) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

export function inline(text) {
  let s = esc(text);
  s = s.replace(/\{\{(.+?)::(.+?)\}\}/g, (_, t, d) => `<span class="term" data-def="${d}">${t}</span>`);
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*(?!\s)(.+?)\*/g, '$1<em>$2</em>');
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => {
    const ext = /^https?:/.test(u);
    return `<a href="${u}"${ext ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`;
  });
  return s;
}

const CALLOUT_TITLES = {
  retenir: 'À retenir', clinique: 'En clinique', attention: 'Attention', etymo: 'Étymologie', note: 'Note',
};

export function render(md, headings = []) {
  const lines = md.replace(/\r/g, '').split('\n');
  let html = '';
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      const level = h[1].length;
      const id = slug(h[2]);
      if (level === 2) headings.push({ id, text: h[2] });
      html += `<h${level} id="${id}">${inline(h[2])}</h${level}>`;
      i++; continue;
    }

    if (line.startsWith('@figure:')) {
      const [src, caption = '', credit = '', link = ''] = line.slice(8).split('|').map((x) => x.trim());
      html += `<figure class="figure"><img loading="lazy" src="${esc(src)}" alt="${esc(caption)}">` +
        `<figcaption>${inline(caption)}${credit ? `<span class="credit">${link ? `<a href="${esc(link)}" target="_blank" rel="noopener">` : ''}Source : ${esc(credit)}${link ? '</a>' : ''}</span>` : ''}</figcaption></figure>`;
      i++; continue;
    }

    if (line.startsWith('@schema:')) {
      const [file, caption = ''] = line.slice(8).split('|').map((x) => x.trim());
      html += `<figure class="figure schema" data-schema="${esc(file)}"><button type="button" class="fs-btn" data-fullscreen title="Agrandir" aria-label="Agrandir">⛶</button><div class="schema-svg">Chargement du schéma…</div>` +
        `<div class="schema-info empty">Touche un élément du schéma pour afficher son explication.</div>` +
        `<figcaption>${inline(caption)}<span class="credit">Schéma MediLearn</span></figcaption>` +
        `<div class="actions" style="justify-content:center;margin:10px 0 0"><a class="btn" href="#/schemas/${esc(file)}">✏️ Compléter ce schéma de mémoire</a></div></figure>`;
      i++; continue;
    }

    if (line.startsWith('@animation:')) {
      const [id, caption = ''] = line.slice(11).split('|').map((x) => x.trim());
      html += `<figure class="figure anim-figure" data-anim="${esc(id)}"><div class="anim-mount">Chargement de l'animation…</div>` +
        `<figcaption>🎬 ${inline(caption)}<span class="credit">Animation MediLearn</span></figcaption></figure>`;
      i++; continue;
    }

    if (line.startsWith('>')) {
      const block = [];
      while (i < lines.length && lines[i].startsWith('>')) { block.push(lines[i].replace(/^>\s?/, '')); i++; }
      const m = block[0].match(/^\[!(\w+)\]\s*(.*)$/);
      let type = 'note'; let title = '';
      if (m) { type = m[1]; title = m[2] || CALLOUT_TITLES[type] || ''; block.shift(); }
      html += `<div class="callout ${type}">${title ? `<span class="callout-title">${inline(title)}</span>` : ''}${render(block.join('\n'))}</div>`;
      continue;
    }

    if (line.startsWith('|')) {
      const rows = [];
      while (i < lines.length && lines[i].startsWith('|')) { rows.push(lines[i]); i++; }
      const cells = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = cells(rows[0]);
      const body = rows.slice(rows[1] && /^\|[\s:-]+\|/.test(rows[1]) ? 2 : 1);
      html += '<div style="overflow-x:auto"><table><thead><tr>' + head.map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>' +
        body.map((r) => '<tr>' + cells(r).map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') + '</tbody></table></div>';
      continue;
    }

    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) {
        const indent = lines[i].match(/^\s*/)[0].length;
        const text = lines[i].replace(/^\s*([-*]|\d+\.)\s+/, '');
        if (indent >= 2 && items.length) items[items.length - 1].sub.push(text);
        else items.push({ text, sub: [] });
        i++;
      }
      const tag = ordered ? 'ol' : 'ul';
      html += `<${tag}>` + items.map((it) => `<li>${inline(it.text)}${it.sub.length ? '<ul>' + it.sub.map((s) => `<li>${inline(s)}</li>`).join('') + '</ul>' : ''}</li>`).join('') + `</${tag}>`;
      continue;
    }

    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|>|\||@figure:|@schema:|@animation:|\s*([-*]|\d+\.)\s+)/.test(lines[i])) { para.push(lines[i]); i++; }
    html += `<p>${inline(para.join(' '))}</p>`;
  }
  return html;
}

// Extrait les termes {{terme::définition}} pour le glossaire.
export function extractTerms(md) {
  const out = [];
  for (const m of md.matchAll(/\{\{(.+?)::(.+?)\}\}/g)) out.push({ term: m[1], def: m[2] });
  return out;
}
