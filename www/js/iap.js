/* KickMind – Vollversion als einmaliger In-App-Kauf (Nicht-Verbrauchsartikel)
   Plugin: cordova-plugin-purchase (CdvPurchase, v13) wie bei SneakPlay.
   Ohne Server gilt ein Kauf als bestätigt, sobald der Store ihn meldet.
   Im Browser gibt es keinen Kauf; dort lässt sich die Vollversion zum Testen
   in den Einstellungen schalten. Münzen werden nie für Geld verkauft. */
'use strict';

const PRODUCT_ID = 'de.kickmind.app.vollversion';
const iap = { ready: false, price: '', busy: false, error: '', onChange: null };

const platformId = () => (window.cordova && window.cordova.platformId) || 'browser';
function iapPlatform(C) { return platformId() === 'android' ? C.Platform.GOOGLE_PLAY : C.Platform.APPLE_APPSTORE; }
function iapChanged() { if (iap.onChange) { try { iap.onChange(); } catch (e) { /* weiter */ } } }
function setFull() {
  if (S.full) return;
  S.full = true; persist(); iap.busy = false;
  toast(_t('Vollversion freigeschaltet. Danke!'), 'good');
  iapChanged();
  if (typeof renderStart === 'function') renderStart();
}

function initIap() {
  const C = window.CdvPurchase;
  if (!C || !C.store) return;
  const st = C.store, plat = iapPlatform(C);
  st.register([{ id: PRODUCT_ID, type: C.ProductType.NON_CONSUMABLE, platform: plat }]);
  st.when()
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
      iap.busy = false; iapChanged();
    });
  if (st.error) st.error((err) => { iap.busy = false; iap.error = (err && err.message) || _t('Der Kauf hat nicht geklappt.'); iapChanged(); });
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
  iap.busy = true; iap.error = ''; iapChanged();
  Promise.resolve(offer.order()).then((err) => {
    if (!err) return;                     // Erfolg meldet .finished()
    iap.busy = false;
    const cancelled = C.ErrorCode && err.code === C.ErrorCode.PAYMENT_CANCELLED;
    if (!cancelled) iap.error = err.message || _t('Der Kauf hat nicht geklappt.');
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
