// Eldoria: Velhos Tempos — PWA Service Worker v5.16.0
// Network-first for same-origin GET so updates apply automatically on reload;
// cross-origin & WSS MQTT multiplayer traffic always bypasses the cache.
const CACHE_NAME = "eldoria-pwa-v5.16.0";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./assets/impact.webp?v=5.16.0",
  "./assets/cast1.webp?v=5.16.0", "./assets/cast2.webp?v=5.16.0", "./assets/cast3.webp?v=5.16.0",
  "./assets/inn1.webp?v=5.16.0", "./assets/inn2.webp?v=5.16.0", "./assets/loot.webp",
  "./media/dhampira.webp?v=5.16.0",
  "./media/tesouros.webp?v=5.16.0", "./media/tesouros-fx.webp?v=5.16.0",
  "./media/triades.webp?v=5.16.0", "./media/triades-fx.webp?v=5.16.0",
  "./media/constelacoes-atributos.webp?v=5.16.0", "./media/constelacoes.webp?v=5.16.0", "./media/constelacoes-fx.webp?v=5.16.0",
  "./media/kirk-poses.webp?v=5.16.0", "./media/kirk-rostos.webp?v=5.16.0",
  "./media/nayel-poses.webp?v=5.16.0", "./media/nayel-rostos.webp?v=5.16.0", "./media/nayel-gravidade.webp?v=5.16.0",
  "./media/emilia-susto.webp", "./media/emilia-mestre.webp",
  "./media/emilia-gestos.webp", "./media/emilia-leitura.webp", "./media/emilia-expressoes.webp",
  "./media/emilia-itens.webp", "./media/emilia.webp", "./media/emilia-normal.webp", "./media/emilia-mala.webp",
  "./media/emilia-arrepiada.webp", "./media/emilia-medo.webp",
  "./media/armory.webp?v=5.16.0", "./media/insignia.webp?v=5.16.0", "./media/armory_ui.webp?v=5.16.0", "./media/hud_frames.webp?v=5.16.0", "./media/impostor_ui.webp?v=5.16.0", "./media/impostor_cinematics.webp?v=5.16.0",
  "./media/adm.webp?v=5.16.0", "./media/sombras.webp?v=5.16.0", "./media/prisioneiros.webp?v=5.16.0",
  "./media/s4_bg_pirate.webp?v=5.16.0", "./media/s4_bg_distorted.webp?v=5.16.0",
  "./media/s4_vale.webp?v=5.16.0", "./media/s4_ground.webp?v=5.16.0",
  "./media/s4_beasts.webp?v=5.16.0", "./media/s4_objects.webp?v=5.16.0",
  "./media/s4_maritime_bgs.webp?v=5.16.0", "./media/s4_floors.webp?v=5.16.0",
  "./media/s4_fauces.webp?v=5.16.0", "./media/s4_cerco.webp?v=5.16.0", "./media/espolios.webp?v=5.16.0",
  "./media/s4_abismo.webp?v=5.16.0", "./media/s4_bracos.webp?v=5.16.0", "./media/s4_remoinho.webp?v=5.16.0",
  "./media/s4_enemies.webp?v=5.16.0", "./media/s4_kraken.webp?v=5.16.0",
  "./media/s4_corsair.webp?v=5.16.0", "./media/s4_doors_props.webp?v=5.16.0",
  "./media/abismo.mp3", "./media/rato.mp3",
];

self.addEventListener("install", (ev) => {
  self.skipWaiting();
  ev.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith("eldoria-pwa-") && k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (ev) => {
  const req = ev.request;
  if (!req || req.method !== "GET") return;
  let url;
  try { url = new URL(req.url); } catch (_) { return; }
  if (url.origin !== self.location.origin) return;

  ev.respondWith(
    fetch(req, { cache: "no-cache" })
      .then((res) => {
        if (res && res.ok && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || (req.mode === "navigate" ? caches.match("./index.html") : Response.error())))
  );
});
