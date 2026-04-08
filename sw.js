const CACHE = "rostliny-v2";
const ASSETS = ["/", "/index.html", "/manifest.json"];

// ── Install & cache ────────────────────────────────────────
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// ── Offline-first fetch ────────────────────────────────────
self.addEventListener("fetch", e => {
  // API calls — network only (never cache)
  if (e.request.url.includes("api.anthropic.com")) {
    e.respondWith(fetch(e.request).catch(() =>
      new Response(JSON.stringify({ error: "offline" }), {
        headers: { "Content-Type": "application/json" }
      })
    ));
    return;
  }
  // Everything else — cache first, then network
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(res => {
        if (res && res.status === 200 && res.type === "basic") {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return res;
      }).catch(() => caches.match("/index.html"));
    })
  );
});

// ── Periodic Background Sync ───────────────────────────────
self.addEventListener("periodicsync", e => {
  if (e.tag === "plant-care-check") {
    e.waitUntil(checkPlants());
  }
});

async function checkPlants() {
  // Read plants from IndexedDB (localStorage not available in SW)
  const plants = await getStoredPlants();
  if (!plants || plants.length === 0) return;

  const season = getCurrentSeason();
  const mult = { spring: 1.0, summer: 0.75, autumn: 1.3, winter: 1.8 }[season];
  const today = new Date().toISOString().split("T")[0];

  const waterDue = [];
  const fertDue = [];

  for (const p of plants) {
    const dw = Math.round(p.waterDays * mult) - daysDiff(today, p.lastWatered);
    const df = Math.round(p.fertilizeDays * mult) - daysDiff(today, p.lastFertilized);
    if (dw <= 0) waterDue.push(p.nickname || p.name);
    if (df <= 0) fertDue.push(p.nickname || p.name);
  }

  if (waterDue.length > 0) {
    await self.registration.showNotification("💧 Čas zalít!", {
      body: waterDue.join(", "),
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: "water-reminder",
      renotify: true,
      actions: [{ action: "open", title: "Otevřít appku" }],
    });
  }

  if (fertDue.length > 0) {
    await self.registration.showNotification("🌿 Čas hnojit!", {
      body: fertDue.join(", "),
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: "fert-reminder",
      renotify: true,
    });
  }
}

// ── Push (from server, optional) ──────────────────────────
self.addEventListener("push", e => {
  const data = e.data?.json() || { title: "Moje Rostliny", body: "Zkontroluj své rostliny!" };
  e.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body, icon: "/icon-192.png", badge: "/icon-192.png",
      tag: data.tag || "push", data,
    })
  );
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(clients => {
      if (clients.length) return clients[0].focus();
      return self.clients.openWindow("/");
    })
  );
});

// ── Message from main app ──────────────────────────────────
self.addEventListener("message", e => {
  if (e.data?.type === "STORE_PLANTS") {
    storePlants(e.data.plants);
  }
  if (e.data?.type === "CHECK_NOW") {
    checkPlants();
  }
});

// ── IndexedDB helpers (usable in SW) ──────────────────────
function openDB() {
  return new Promise((res, rej) => {
    const req = indexedDB.open("rostliny", 1);
    req.onupgradeneeded = e => e.target.result.createObjectStore("data");
    req.onsuccess = e => res(e.target.result);
    req.onerror = rej;
  });
}

async function storePlants(plants) {
  const db = await openDB();
  return new Promise((res, rej) => {
    const tx = db.transaction("data", "readwrite");
    tx.objectStore("data").put(plants, "plants");
    tx.oncomplete = res;
    tx.onerror = rej;
  });
}

async function getStoredPlants() {
  try {
    const db = await openDB();
    return new Promise((res, rej) => {
      const tx = db.transaction("data", "readonly");
      const req = tx.objectStore("data").get("plants");
      req.onsuccess = () => res(req.result);
      req.onerror = rej;
    });
  } catch { return null; }
}

function getCurrentSeason() {
  const m = new Date().getMonth() + 1;
  if (m >= 3 && m <= 5) return "spring";
  if (m >= 6 && m <= 8) return "summer";
  if (m >= 9 && m <= 11) return "autumn";
  return "winter";
}

function daysDiff(a, b) {
  return Math.round((new Date(a) - new Date(b)) / 86400000);
}
