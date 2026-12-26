/* KickMind – Vollversion als einmaliger In-App-Kauf (Nicht-Verbrauchsartikel)
   Plugin: cordova-plugin-purchase (CdvPurchase, v13) wie bei SneakPlay.
   Ohne Server gilt ein Kauf als bestätigt, sobald der Store ihn meldet.
   Im Browser gibt es keinen Kauf; dort lässt sich die Vollversion zum Testen
   in den Einstellungen schalten. Münzen werden nie für Geld verkauft. */
'use strict';

const PRODUCT_ID = 'de.kickmind.app.vollversion';
const iap = { ready: false, price: '', busy: false, pending: false, error: '', onChange: null };

const platformId = () => (window.cordova && window.cordova.platformId) || 'browser';
function iapPlatform(C) { return platformId() === 'android' ? C.Platform.GOOGLE_PLAY : C.Platform.APPLE_APPSTORE; }
function iapChanged() { if (iap.onChange) { try { iap.onChange(); } catch (e) { /* weiter */ } } }
function setFull() {
  if (S.full) return;
  S.full = true; persist(); iap.busy = false; iap.pending = false; iap.error = '';
  toast(_t('Vollversion freigeschaltet. Danke!'), 'good');
  iapChanged();
  if (typeof renderStart === 'function') renderStart();
}

/* Kauf wartet auf Freigabe (etwa durch die Eltern): Knöpfe wieder freigeben, die
   Bestätigung kommt später von selbst über .approved() */
const PENDING_MS = 8000;
let pendingT = 0;
function setPending() { clearTimeout(pendingT); if (S.full) return; iap.busy = false; iap.pending = true; iap.error = ''; iapChanged(); }
const wasCancelled = (err) => { const C = window.CdvPurchase; return !!(err && C && C.ErrorCode && err.code === C.ErrorCode.PAYMENT_CANCELLED); };

function initIap() {
  const C = window.CdvPurchase;
  if (!C || !C.store) return;
  const st = C.store, plat = iapPlatform(C);
  st.register([{ id: PRODUCT_ID, type: C.ProductType.NON_CONSUMABLE, platform: plat }]);
  const on = st.when()
    .productUpdated((p) => {
      if (!p || p.id !== PRODUCT_ID) return;
      iap.price = (p.pricing && p.pricing.price) || iap.price;
      if (p.owned) setFull();
      iapChanged();
    })
    .approved((tr) => tr.verify())
    .verified((rc) => rc.finish())
    .finished((tr) => {
      if (tr && tr.products && tr.products.some((x) => x.id === PRODUCT_ID)) setFull();
      clearTimeout(pendingT); iap.busy = false; iapChanged();
    });
  if (on && on.pending) on.pending((tr) => { if (!tr || !tr.products || tr.products.some((x) => x.id === PRODUCT_ID)) setPending(); });
  /* Der Store meldet Fehler auf Englisch: hier zählt nur, ob gerade gekauft wurde. Abbrechen ist kein Fehler. */
  if (st.error) st.error((err) => { const kauf = iap.busy; clearTimeout(pendingT); iap.busy = false; if (!wasCancelled(err)) iap.error = _t(kauf ? 'Der Kauf hat nicht geklappt.' : 'Der Store ist gerade nicht erreichbar.'); iapChanged(); });
  Promise.resolve(st.initialize([plat])).then(() => {
    iap.ready = true;
    if (st.owned && st.owned(PRODUCT_ID)) setFull();
    iapChanged();
  }).catch(() => { iap.error = _t('Der Store ist gerade nicht erreichbar.'); iapChanged(); });
}

function buyFull() {
  const C = window.CdvPurchase;
  const p = C && C.store && C.store.get(PRODUCT_ID, iapPlatform(C));
  const offer = p && p.getOffer && p.getOffer();
  if (!offer) { iap.error = _t('Der Store ist gerade nicht erreichbar.'); iapChanged(); return; }
  iap.busy = true; iap.pending = false; iap.error = ''; iapChanged();
  Promise.resolve(offer.order()).then((err) => {
    if (!err) { /* Erfolg meldet .finished(). Bleibt das aus, wartet der Kauf auf eine Freigabe */
      clearTimeout(pendingT); if (iap.busy) pendingT = setTimeout(() => { if (iap.busy) setPending(); }, PENDING_MS);
      return;
    }
    iap.busy = false;
    if (!wasCancelled(err)) iap.error = _t('Der Kauf hat nicht geklappt.');
    iapChanged();
  }).catch(() => { iap.busy = false; iap.error = _t('Der Kauf hat nicht geklappt.'); iapChanged(); });
}

function restoreFull() {
  const C = window.CdvPurchase;
  if (!C || !C.store) { iap.error = _t('Käufe gibt es nur in der App.'); iapChanged(); return; }
  iap.busy = true; iap.error = ''; iapChanged();
  Promise.resolve(C.store.restorePurchases()).then(() => {
    iap.busy = false;
    if (C.store.owned(PRODUCT_ID)) setFull(); else iap.error = _t('Kein Kauf gefunden.');
    iapChanged();
  }).catch(() => { iap.busy = false; iap.error = _t('Der Kauf hat nicht geklappt.'); iapChanged(); });
}
document.addEventListener('deviceready', initIap, false);
