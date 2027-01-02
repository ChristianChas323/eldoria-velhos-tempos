// Eldoria: Velhos Tempos — PWA Service Worker v5.27.0
// Split CORE_ASSETS (tiny instant shell + icons + loading art) from MEDIA_ASSETS so install never
// saturates mobile bandwidth. Static media uses Cache-First; navigation/code uses Network-First
// with a strict AbortController timeout; app_update.json is always Network-Only/no-store so GitHub
// updates are detected immediately.
const CACHE_NAME = "eldoria-pwa-v5.27.0";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./apple-touch-icon.png",
  "./media/loading_scenes.webp?v=5.27.0",
  "./media/loading_frames.webp?v=5.27.0",
  "./media/loading_hero_walk.webp?v=5.27.0",
  "./media/ui_chrome.webp?v=5.27.0",
];
// Full versioned catalog (cached lazily on first request — never blocks SW install!)
const MEDIA_ASSETS = [
  "./assets/impact.webp?v=5.27.0",
  "./assets/cast1.webp?v=5.27.0", "./assets/cast2.webp?v=5.27.0", "./assets/cast3.webp?v=5.27.0",
  "./assets/inn1.webp?v=5.27.0", "./assets/inn2.webp?v=5.27.0", "./assets/loot.webp",
  "./media/dhampira.webp?v=5.27.0",
  "./media/tesouros.webp?v=5.27.0", "./media/tesouros-fx.webp?v=5.27.0",
  "./media/triades.webp?v=5.27.0", "./media/triades-fx.webp?v=5.27.0",
  "./media/constelacoes-atributos.webp?v=5.27.0", "./media/constelacoes.webp?v=5.27.0", "./media/constelacoes-fx.webp?v=5.27.0",
  "./media/baltazar-poses.webp?v=5.27.0", "./media/baltazar-rostos.webp?v=5.27.0", "./media/baltazar-espiritos.webp?v=5.27.0",
  "./media/kingdra-poses.webp?v=5.27.0", "./media/kingdra-rostos.webp?v=5.27.0",
  "./media/kirk-poses.webp?v=5.27.0", "./media/kirk-rostos.webp?v=5.27.0",
  "./media/nayel-poses.webp?v=5.27.0", "./media/nayel-rostos.webp?v=5.27.0", "./media/nayel-gravidade.webp?v=5.27.0",
  "./media/emilia-susto.webp", "./media/emilia-mestre.webp",
  "./media/emilia-gestos.webp", "./media/emilia-leitura.webp", "./media/emilia-expressoes.webp",
  "./media/emilia-itens.webp", "./media/emilia.webp", "./media/emilia-normal.webp", "./media/emilia-mala.webp",
  "./media/emilia-arrepiada.webp", "./media/emilia-medo.webp",
  "./media/armory.webp?v=5.27.0", "./media/insignia.webp?v=5.27.0", "./media/armory_ui.webp?v=5.27.0", "./media/hud_frames.webp?v=5.27.0", "./media/online_banners.webp?v=5.27.0", "./media/title_plates.webp?v=5.27.0", "./media/impostor_ui.webp?v=5.27.0", "./media/impostor_cinematics.webp?v=5.27.0",
  "./media/adm.webp?v=5.27.0", "./media/sombras.webp?v=5.27.0", "./media/prisioneiros.webp?v=5.27.0",
  "./media/s4_bg_pirate.webp?v=5.27.0", "./media/s4_bg_distorted.webp?v=5.27.0",
  "./media/s4_vale.webp?v=5.27.0", "./media/s4_ground.webp?v=5.27.0",
  "./media/s4_beasts.webp?v=5.27.0", "./media/s4_objects.webp?v=5.27.0",
  "./media/s4_maritime_bgs.webp?v=5.27.0", "./media/s4_floors.webp?v=5.27.0",
  "./media/s4_fauces.webp?v=5.27.0", "./media/s4_cerco.webp?v=5.27.0", "./media/espolios.webp?v=5.27.0",
  "./media/s4_abismo.webp?v=5.27.0", "./media/s4_bracos.webp?v=5.27.0", "./media/s4_remoinho.webp?v=5.27.0",
  "./media/s4_enemies.webp?v=5.27.0", "./media/s4_kraken.webp?v=5.27.0",
  "./media/s4_corsair.webp?v=5.27.0", "./media/s4_doors_props.webp?v=5.27.0",
  "./media/abismo.mp3", "./media/rato.mp3",
];

function fetchWithTimeout(req, timeoutMs, init) {
  if (typeof AbortController !== "function") return fetch(req, init);
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), timeoutMs);
  return fetch(req, Object.assign({}, init || {}, { signal: ctrl.signal }))
    .finally(() => clearTimeout(tid));
}

self.addEventListener("install", (ev) => {
  self.skipWaiting();
  ev.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(CORE_ASSETS.map((u) => cache.add(u).catch(() => {})))
    )
  );
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith("eldoria-pwa-") && k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("message", (ev) => {
  const data = ev && ev.data;
  if (!data || typeof data !== "object") return;
  if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }
  if (data.type === "CLEAR_CACHES") {
    ev.waitUntil(
      caches.keys().then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith("eldoria-pwa-")).map((k) => caches.delete(k)))
      ).then(() => {
        if (ev.ports && ev.ports[0]) {
          try { ev.ports[0].postMessage({ ok: true }); } catch (_) {}
        }
      }).catch(() => {
        if (ev.ports && ev.ports[0]) {
          try { ev.ports[0].postMessage({ ok: false }); } catch (_) {}
        }
      })
    );
  }
});

self.addEventListener("fetch", (ev) => {
  const req = ev.request;
  if (!req || req.method !== "GET") return;
  let url;
  try { url = new URL(req.url); } catch (_) { return; }
  if (url.origin !== self.location.origin) return;

  // Always check GitHub update manifest live (never serve stale cached app_update.json)
  if (/\/app_update\.json$/i.test(url.pathname)) {
    ev.respondWith(
      fetchWithTimeout(req, 5000, { cache: "no-store" })
        .catch(() => new Response(JSON.stringify({ offline: true }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        }))
    );
    return;
  }

  const isStaticMedia = /\.(webp|png|jpg|jpeg|mp3|ogg)$/i.test(url.pathname);
  if (isStaticMedia) {
    // Cache-First for immutable versioned media; lazy-caches MEDIA_ASSETS with 9s timeout
    ev.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetchWithTimeout(req, 9000)
          .then((res) => {
            if (res && res.ok && res.type === "basic") {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
            }
            return res;
          })
          .catch(() => caches.match(req, { ignoreSearch: true }).then((fb) => fb || Response.error()));
      })
    );
    return;
  }

  // Network-First with 6s AbortController timeout for HTML, manifest, and scripts
  ev.respondWith(
    fetchWithTimeout(req, 6000, { cache: "no-cache" })
      .then((res) => {
        if (res && res.ok && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((cached) => cached || (req.mode === "navigate" ? caches.match("./index.html") : Response.error()))
      )
  );
});
