/* NumOS WebAssembly loader for /emulator/.
 *
 * The WASM package is content-addressed: every asset carries a hash in its
 * filename, so this file never hardcodes one. It reads the manifest that
 * package.mjs emits next to the assets and imports the shell module the
 * manifest points at. The shell (and everything it imports) then resolves its
 * own hashed siblings relative to its own URL.
 *
 * The manifest is the contract; see wasm/package.mjs in the AbsolutOS repo. */

(function () {
  'use strict';

  var ASSET_BASE = '/emulator/numos/';
  // Absolute, because `new URL(relative, base)` needs an absolute base even
  // when both arguments are site-relative paths.
  var MANIFEST_URL = new URL(ASSET_BASE + 'numos-assets.json', location.href).href;

  function setStatus(text) {
    var el = document.getElementById('wasm-status');
    if (el) el.textContent = text;
  }

  setStatus('Loading NumOS…');

  fetch(MANIFEST_URL, { cache: 'no-cache' })
    .then(function (response) {
      if (!response.ok) {
        throw new Error('manifest ' + response.status);
      }
      return response.json();
    })
    .then(function (manifest) {
      var shellUrl = new URL(manifest.assets.shell.url, MANIFEST_URL).href;
      return import(shellUrl);
    })
    .catch(function (error) {
      setStatus('NumOS could not load: ' + error.message);
      // Keep the failure visible rather than leaving an empty page.
      console.error('[numos] load failed', error);
    });

  /* Phone fit. The widget renders into an open shadow root and its stylesheet is
   * inlined into numos-component.<hash>.js at package time, so no rule of its own
   * can be reached from site.css or patched in place. /assets/numos-mobile-fit.css
   * is the site-side half of the phone layout; it is appended to the shadow root
   * once the element is defined, so it wins on equal specificity by document
   * order. The custom properties it consumes are declared on the host in
   * site.css, and custom properties inherit through a shadow boundary.
   *
   * Never fatal: if this fetch fails the widget still runs, it just keeps the
   * desktop layout. */
  function injectMobileFit() {
    if (!window.customElements || !window.customElements.whenDefined) return;
    var patchUrl = new URL('numos-mobile-fit.css', import.meta.url).href;
    window.customElements.whenDefined('numos-emulator').then(function () {
      var element = document.querySelector('numos-emulator');
      if (!element || !element.shadowRoot) return;
      if (element.shadowRoot.querySelector('style[data-numos-mobile-fit]')) return;
      return fetch(patchUrl)
        .then(function (response) {
          if (!response.ok) throw new Error('fit patch ' + response.status);
          return response.text();
        })
        .then(function (css) {
          var style = document.createElement('style');
          style.setAttribute('data-numos-mobile-fit', '');
          style.textContent = css;
          element.shadowRoot.appendChild(style);
        })
        .catch(function (error) {
          console.warn('[numos] mobile fit patch not applied', error);
        });
    });
  }

  injectMobileFit();
})();
