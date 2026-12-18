// Dexoux – lädt die Inhalte aus /content/*.json und baut Galerie, Shop und Kontakt.
// Die JSON-Dateien werden im Verwaltungsbereich (/admin) bearbeitet.
{
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // Bildpfade: "/images/uploads/x.jpg" -> "images/uploads/x.jpg", damit es auch unter /dexoux/ funktioniert
  const src = p => {
    p = String(p || '');
    if (/^(https:\/\/|data:image\/)/.test(p)) return p;
    return p.replace(/^\/+/, '');
  };
  const isSample = p => String(p || '').includes('images/beispiel/');
  const handle = s => String(s || '').trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/.*$/, '');

  let S = {}, werke = [], produkte = [], shown = [], cur = 'Alle', lbIdx = 0;

  const money = n => {
    const w = S.waehrung || 'CHF';
    const v = Number(n);
    if (!isFinite(v) || n === '' || n == null) return '';
    return Number.isInteger(v) ? `${w} ${v}.–` : `${w} ${v.toFixed(2)}`;
  };

  async function load() {
    if (window.DEXOUX_DATA) return window.DEXOUX_DATA;
    const get = f => fetch(`content/${f}.json`, {cache: 'no-cache'}).then(r => r.ok ? r.json() : {}).catch(() => ({}));
    const [einstellungen, galerie, shop] = await Promise.all([get('einstellungen'), get('galerie'), get('shop')]);
    return {einstellungen, galerie, shop};
  }

  function settings() {
    const name = S.name || 'Dexoux';
    document.title = S.seitentitel || name;
    $('logo').textContent = name;
    $('h-name').textContent = name;
    if (S.untertitel) $('h-sub').textContent = S.untertitel;
    $('f-copy').textContent = `© ${new Date().getFullYear()} ${name}`;

    const t = $('u-text');
    t.textContent = '';
    String(S.ueber_mich || '').split(/\n\s*\n/).filter(x => x.trim()).forEach(par => {
      const p = document.createElement('p'); p.textContent = par.trim(); t.appendChild(p);
    });
    // Mit Foto: Foto im Bogenfenster mit Kätzchen. Ohne Foto: gezeichnete Szene.
    $('u-pic').innerHTML = S.bild_ueber ? `<div class="arch"><div class="ph"><img src="${esc(src(S.bild_ueber))}" alt="${esc(name)}"></div></div>
      <svg class="sitter" viewBox="0 0 120 130" aria-hidden="true"><use href="#kitty"/></svg>` : '';
    $('u-pic').hidden = !S.bild_ueber;
    $('u-scene').style.display = S.bild_ueber ? 'none' : '';

    const k = [];
    const ico = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
    if (S.email) k.push(`<a href="mailto:${esc(S.email)}">${ico('heart')}<span><small>E-Mail</small>${esc(S.email)}</span></a>`);
    const ig = handle(S.instagram);
    if (ig) k.push(`<a href="https://www.instagram.com/${encodeURIComponent(ig)}/" target="_blank" rel="noopener">${ico('sparkle')}<span><small>Instagram</small>@${esc(ig)}</span></a>`);
    if (S.standort) k.push(`<a>${ico('paw')}<span><small>Atelier</small>${esc(S.standort)}</span></a>`);
    $('k-list').innerHTML = k.join('') || '<p class="sub">Kontaktdaten folgen bald.</p>';
  }

  // ---------- Galerie ----------
  function gallery() {
    const cats = ['Alle', ...new Set(werke.map(w => w.kategorie).filter(Boolean))];
    $('filter').innerHTML = cats.length > 2 ? cats.map(c =>
      `<button type="button" data-c="${esc(c)}" aria-pressed="${c === cur}">${c === cur ? '<svg aria-hidden="true"><use href="#paw"/></svg>' : ''}${esc(c)}</button>`).join('') : '';
    shown = werke.filter(w => cur === 'Alle' || w.kategorie === cur);
    $('werke').innerHTML = shown.length ? shown.map((w, i) => `
      <figure>
        <button type="button" data-i="${i}" aria-label="${esc(w.titel || 'Werk')} gross ansehen">
          <img loading="lazy" src="${esc(src(w.bild))}" alt="${esc(w.titel || '')}">
          <svg class="spark" aria-hidden="true"><use href="#sparkle"/></svg>
        </button>
        <figcaption>${esc(w.titel || '')}<span>${esc([w.kategorie, w.jahr].filter(Boolean).join(' · '))}</span></figcaption>
      </figure>`).join('') : '<div class="empty"><svg viewBox="0 0 160 90" aria-hidden="true"><use href="#nap"/></svg><p>Hier erscheinen bald neue Werke.</p></div>';
    $('g-note').hidden = !werke.some(w => isSample(w.bild));
  }

  function openLb(i) {
    lbIdx = (i + shown.length) % shown.length;
    const w = shown[lbIdx];
    $('lb-img').src = src(w.bild);
    $('lb-img').alt = w.titel || '';
    $('lb-t').textContent = w.titel || '';
    $('lb-m').textContent = [w.kategorie, w.technik, w.jahr].filter(Boolean).join(' · ');
    $('lb-d').textContent = w.beschreibung || '';
    const multi = shown.length > 1;
    $('lb-p').hidden = $('lb-n').hidden = !multi;
    if (!$('lb').open) $('lb').showModal();
  }

  // ---------- Shop ----------
  const heart = '<svg aria-hidden="true"><use href="#heart"/></svg>';
  const statusTag = p => p.status === 'verkauft' ? `<span class="tag sold">${heart}Verkauft</span>`
    : p.status === 'reserviert' ? `<span class="tag">${heart}Reserviert</span>`
    : p.status === 'auf_bestellung' ? '<span class="tag">Auf Bestellung</span>'
    : '<span class="tag">Verfügbar</span>';

  function shop() {
    const list = produkte.filter(p => p.sichtbar !== false);
    $('produkte').innerHTML = list.length ? list.map((p, i) => {
      const sold = p.status === 'verkauft';
      return `<article class="card${sold ? ' is-sold' : ''}">
        <div class="arch"><div class="ph">${p.bild ? `<img loading="lazy" src="${esc(src(p.bild))}" alt="${esc(p.name || '')}">` : ''}</div></div>
        <div class="bd">
          <div class="top-row"><span class="kat">${esc([p.kategorie, p.masse].filter(Boolean).join(' · '))}</span>${statusTag(p)}</div>
          <h3>${esc(p.name || '')}</h3>
          ${p.beschreibung ? `<p class="desc">${esc(p.beschreibung)}</p>` : ''}
          <div class="row">
            <span class="price">${esc(money(p.preis))}</span>
            <button class="btn" type="button" data-p="${produkte.indexOf(p)}" ${sold ? 'disabled' : ''}>${sold ? 'Verkauft' : 'Anfragen'}</button>
          </div>
        </div>
      </article>`;
    }).join('') : '<div class="empty"><svg viewBox="0 0 160 90" aria-hidden="true"><use href="#nap"/></svg><p>Gerade ist nichts im Shop – schau bald wieder vorbei.</p></div>';
    $('s-note').hidden = !produkte.some(p => isSample(p.bild));
  }

  function openAsk(p) {
    const name = S.name || 'Dexoux';
    const price = money(p.preis);
    $('ask-t').textContent = `Anfrage: ${p.name || ''}`;
    $('ask-msg').value = `Hallo ${name},\n\nich interessiere mich für „${p.name || ''}“${price ? ` (${price})` : ''}. Ist es noch zu haben, und wie läuft Zahlung und Versand?\n\nLiebe Grüsse`;
    const b = [];
    if (S.email) b.push(`<a class="btn" id="ask-mail" href="#">Per E-Mail senden</a>`);
    const ig = handle(S.instagram);
    if (ig) b.push(`<a class="btn ghost" href="https://ig.me/m/${encodeURIComponent(ig)}" target="_blank" rel="noopener">Instagram öffnen</a>`);
    b.push(`<button class="btn ghost" type="button" id="ask-copy">Text kopieren</button>`);
    $('ask-btns').innerHTML = b.join('');
    const info = [];
    if (S.email) info.push(`E-Mail: ${S.email}`);
    if (ig) info.push(`Instagram: @${ig} – Text kopieren und in die Nachricht einfügen`);
    $('ask-info').textContent = info.join(' · ') || 'Kontaktdaten folgen bald.';
    const mail = $('ask-mail');
    if (mail) mail.onclick = e => {
      mail.href = `mailto:${S.email}?subject=${encodeURIComponent('Anfrage: ' + (p.name || ''))}&body=${encodeURIComponent($('ask-msg').value)}`;
    };
    $('ask-copy').onclick = async () => {
      try { await navigator.clipboard.writeText($('ask-msg').value); $('ask-copy').textContent = 'Kopiert ✓'; }
      catch { $('ask-msg').select(); $('ask-copy').textContent = 'Markiert – jetzt kopieren'; }
    };
    $('ask').showModal();
  }

  // ---------- Events ----------
  $('filter').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    cur = b.dataset.c; gallery();
  });
  $('werke').addEventListener('click', e => {
    const b = e.target.closest('button[data-i]'); if (b) openLb(+b.dataset.i);
  });
  $('produkte').addEventListener('click', e => {
    const b = e.target.closest('button[data-p]'); if (b) openAsk(produkte[+b.dataset.p]);
  });
  $('lb-p').onclick = () => openLb(lbIdx - 1);
  $('lb-n').onclick = () => openLb(lbIdx + 1);
  $('lb-x').onclick = () => $('lb').close();
  $('ask-x').onclick = () => $('ask').close();
  for (const d of [$('lb'), $('ask')]) d.addEventListener('click', e => { if (e.target === d) d.close(); });
  document.addEventListener('keydown', e => {
    if (!$('lb').open) return;
    if (e.key === 'ArrowLeft') openLb(lbIdx - 1);
    if (e.key === 'ArrowRight') openLb(lbIdx + 1);
  });

  load().then(d => {
    S = d.einstellungen || {};
    werke = (d.galerie && d.galerie.werke) || [];
    produkte = (d.shop && d.shop.produkte) || [];
    settings(); gallery(); shop();
  });
}
