// Poki's SDK: tells them when play starts and stops, and runs their ad breaks. If it is missing,
// blocked or fails, the game plays exactly the same without it.
const sdk = () => window.PokiSDK;
const ADS = false; // ad breaks between runs and after a pause: set to true to bring them back
// While developing, ad breaks are skipped (they take several seconds) unless the address has ?ads.
const skip = import.meta.env.DEV && !location.search.includes('ads');
let ready = false, loaded = false, said = false, breaking = false;

export function init() {
  if (!sdk()) return;
  Promise.resolve().then(() => sdk().init()).then(() => { ready = true; if (loaded) sdk().gameLoadingFinished(); }).catch(() => {});
}
export function finishedLoading() { loaded = true; if (ready) sdk().gameLoadingFinished(); }
// Called every frame with whether the player is driving. Only changes are passed on, and never during an ad.
export function playing(on) {
  if (!ready || !loaded || breaking || on === said) return; said = on;
  if (on) sdk().gameplayStart(); else sdk().gameplayStop();
}
export const busy = () => breaking;
// Offers Poki an ad slot, then carries on. Poki decides whether anything is shown.
export function adBreak(quiet, then) {
  if (breaking) return; if (!ADS || !ready || skip) { then(); return; }
  playing(false); breaking = true; quiet(true);
  Promise.resolve().then(() => sdk().commercialBreak(() => quiet(true))).catch(() => {}).then(() => { breaking = false; quiet(false); then(); });
}
