/* KickMind – „Die Kabine“: Fächer, Anprobe an der eigenen Figur, Kauf mit
   erspielten Münzen (zwei Tipps: Kaufen, dann Bestätigen). */
'use strict';

const shopUI = { cat: 'shoes', sel: null, confirmUntil: 0 };
let shopStage = null;

/* kleine Vorschau-Fläche für eine Karte */
function itemSwatch(it) {
  const j = look('jersey'), c2 = it.c2 || (luminance(j) > 0.6 ? '#1b1f33' : '#ffffff');
  switch (it.cat) {
    case 'shoes': return `linear-gradient(135deg, ${it.c} 0 58%, ${it.a || j} 58% 72%, ${it.c} 72%)`;
    case 'ball': {
      const p = it.multi ? `conic-gradient(${it.multi.map((c, i) => `${c} ${i * 25}% ${i * 25 + 12}%, ${it.base} ${i * 25 + 12}% ${(i + 1) * 25}%`).join(', ')})` : `radial-gradient(circle at 50% 50%, ${it.patch} 0 22%, ${it.base} 23%)`;
      return it.glow ? `${p}` : p;
    }
    case 'kit': switch (it.pattern) {
      case 'stripes': return `repeating-linear-gradient(90deg, ${j} 0 7px, ${c2} 7px 13px)`;
      case 'hoops': return `repeating-linear-gradient(0deg, ${j} 0 7px, ${c2} 7px 13px)`;
      case 'sash': return `linear-gradient(135deg, ${j} 0 40%, ${c2} 40% 60%, ${j} 60%)`;
      case 'half': return `linear-gradient(90deg, ${j} 0 50%, ${c2} 50%)`;
      case 'fade': return `linear-gradient(180deg, ${j}, ${c2})`;
      case 'stars': return `radial-gradient(circle at 30% 30%, ${j} 0 2px, transparent 3px), radial-gradient(circle at 70% 55%, ${j} 0 2px, transparent 3px), radial-gradient(circle at 40% 75%, ${j} 0 2px, transparent 3px), #1b1f33`;
      case 'gold': return `linear-gradient(180deg, ${j} 0 30%, #e8b931 30% 38%, ${j} 38% 62%, #e8b931 62% 70%, ${j} 70%)`;
      case 'blitz': return `linear-gradient(135deg, transparent 0 33%, ${c2} 33% 50%, transparent 50%) 0 50% / 16px 16px repeat-x, linear-gradient(225deg, transparent 0 33%, ${c2} 33% 50%, transparent 50%) 0 50% / 16px 16px repeat-x, ${j}`;
      case 'karo': return `conic-gradient(${j} 25%, ${c2} 0 50%, ${j} 0 75%, ${c2} 0) 0 0 / 18px 18px`;
      default: return j;
    }
    case 'hair': return it.c || look('hair');
    case 'acc': return it.kind === 'none' ? `repeating-linear-gradient(45deg, #2a3157 0 6px, #1d2446 6px 12px)` : it.kind === 'medal' ? `radial-gradient(circle at 50% 64%, #fff3c4 0 8%, ${it.c} 9% 24%, transparent 25%), linear-gradient(62deg, transparent 0 40%, #e63946 40% 47%, transparent 47%), linear-gradient(-62deg, transparent 0 40%, #e63946 40% 47%, transparent 47%), ${j}` : it.kind === 'captain' ? `linear-gradient(180deg, ${j} 0 35%, ${it.c} 35% 65%, ${j} 65%)` : `radial-gradient(circle, ${j} 0 38%, ${it.c} 40% 62%, ${j} 64%)`;
    case 'trick': case 'cheer': return `radial-gradient(circle at 50% 45%, ${rgba(it.c, 0.95)} 0 30%, ${rgba(it.c, 0.25)} 31% 58%, #1d2446 60%)`;
  }
  return '#333';
}
/* Zeichen auf der Karte für Tricks und Jubel */
const MOVE_GLYPH = { around: '↻', rainbow: '⌒', neck: '▾', spin: '⟳', fist: '▲', plane: '✈', bow: '⌄', heart: '♥', dance: '♫', slide: '➘', cup: '🏆' };

function openShop() {
  tryOn = null; shopUI.sel = S.equip[shopUI.cat]; shopUI.confirmUntil = 0;
  if (!shopStage) shopStage = new Stage($('#cv-shop'), true, () => figureOf(tryOn));
  shopStage.setVenue(S.uiStage); shopStage.rebuild();
  renderShop();
  showScreen('shop');
}
function closeShop() {
  tryOn = null; shopUI.confirmUntil = 0;
  startStage.rebuild(); gameStage.rebuild();
  renderStart();
  showScreen('start');
  if (shopStage) { shopStage.dispose(); shopStage = null; }
}
function tryItem(id) {
  const it = ITEM[id]; if (!it) return;
  shopUI.sel = id; shopUI.confirmUntil = 0;
  if (it.cat === 'trick' || it.cat === 'cheer') { /* Vorschau: einmal vorführen, Figur bleibt gleich */
    tryOn = null; previewMove(it); renderShop(); return;
  }
  tryOn = S.equip[it.cat] === id ? null : { [it.cat]: id };
  shopStage.rebuild();
  renderShop();
}

function previewMove(it) {
  shopStage.reset();
  if (it.cat === 'trick') setTimeout(() => { if (!$('#screen-shop').hidden) shopStage.trick(it.kind, it.name, it.c); }, 150);
  else shopStage.celebrate(it.kind);
}
function renderShop() {
  $('#shop-coins').textContent = fmt(S.coins);
  const cats = $('#shop-cats');
  cats.innerHTML = SHOP_CATS.map(([c, lab]) => `<button type="button" data-c="${c}" aria-pressed="${shopUI.cat === c}">${esc(lab)}</button>`).join('');
  const box = $('#shop-items');
  box.innerHTML = SHOP.filter((i) => i.cat === shopUI.cat).map((it) => {
    const own = S.owned.includes(it.id), on = S.equip[it.cat] === it.id;
    const pr = on ? '<span class="pr on">Angelegt</span>' : own ? '<span class="pr own">Im Spind</span>' : it.trophy ? '<span class="pr tro">🏆</span>' : `<span class="pr"><i class="coin" aria-hidden="true"></i>${fmt(it.price)}</span>`;
    const glow = it.glow ? `;box-shadow:0 0 12px ${it.glow}` : '';
    return `<button type="button" class="item" data-id="${it.id}" aria-pressed="${shopUI.sel === it.id}"><span class="sw" style="background:${itemSwatch(it)}${glow}">${MOVE_GLYPH[it.kind] && (it.cat === 'trick' || it.cat === 'cheer') ? `<b class="glyph">${MOVE_GLYPH[it.kind]}</b>` : ''}</span><span class="nm">${esc(it.name)}</span><span class="tier ${it.tier}">${TIERS[it.tier]}</span>${pr}</button>`;
  }).join('');
  renderBuybar();
}
function renderBuybar() {
  const it = ITEM[shopUI.sel] || ITEM[S.equip[shopUI.cat]];
  const btn = $('#btn-buy');
  $('#buy-name').textContent = it.name;
  const tier = $('#buy-tier'); tier.textContent = TIERS[it.tier]; tier.className = 'tier ' + it.tier;
  $('#buy-desc').textContent = _t(it.desc) + (it.cat === 'trick' ? ' ' + _t('Im Match nach dreimal „Perfekt“ im Doppelpass, in Mini-Spielen nach fünfmal in Folge.') : it.cat === 'cheer' ? ' ' + _t('Nach gewonnenem Spieltag, Highlight oder Rekord.') : '');
  const own = S.owned.includes(it.id), on = S.equip[it.cat] === it.id;
  btn.classList.remove('confirm');
  if (on) { btn.textContent = 'Angelegt'; btn.disabled = true; }
  else if (own) { btn.textContent = 'Anlegen'; btn.disabled = false; }
  else if (it.trophy) { const tr = TROPHIES.find((x) => x.id === it.trophy); btn.textContent = _t('Trophäe: {name}', { name: _t(tr.name) }); btn.disabled = true; }
  else if (S.coins < it.price) { btn.textContent = `Dir fehlen ${fmt(it.price - S.coins)} Münzen`; btn.disabled = true; }
  else if (shopUI.confirmUntil > performance.now()) { btn.textContent = `Kauf bestätigen: ${fmt(it.price)} Münzen`; btn.disabled = false; btn.classList.add('confirm'); }
  else { btn.textContent = `Kaufen für ${fmt(it.price)} Münzen`; btn.disabled = false; }
}
function buyOrEquip() {
  const it = ITEM[shopUI.sel]; if (!it) return;
  const own = S.owned.includes(it.id);
  if (S.equip[it.cat] === it.id) return;
  if (own) {
    S.equip[it.cat] = it.id; tryOn = null; persist();
    audio.tone(600, 800, 0.1, 0.07); toast('Angelegt', 'good');
  } else {
    if (S.coins < it.price || it.trophy) return;
    if (!(shopUI.confirmUntil > performance.now())) { shopUI.confirmUntil = performance.now() + 4000; renderBuybar(); setTimeout(() => { if (!$('#screen-shop').hidden) renderBuybar(); }, 4050); return; }
    shopUI.confirmUntil = 0;
    S.coins -= it.price; S.owned.push(it.id); S.equip[it.cat] = it.id; tryOn = null; persist();
    audio.tone(520, 1040, 0.25, 0.1); buzz(30); toast(`${it.name} gehört jetzt dir`, 'good');
    checkTrophies({});
  }
  shopStage.rebuild();
  renderShop();
}

$('#shop-cats').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  shopUI.cat = b.dataset.c; shopUI.sel = S.equip[shopUI.cat]; shopUI.confirmUntil = 0;
  tryOn = null; shopStage.rebuild(); renderShop();
});
$('#shop-items').addEventListener('click', (e) => { const b = e.target.closest('.item'); if (b) tryItem(b.dataset.id); });
$('#btn-buy').addEventListener('click', buyOrEquip);
$('#btn-shop-back').addEventListener('click', closeShop);
