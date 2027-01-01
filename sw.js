/* Copyright © 2026–2027 Artistry Pavers, L.L.C. All rights reserved. This software, including its code, design, graphics, icons and written content, is the property of Artistry Pavers, L.L.C. No part of it may be copied, modified, distributed, or used to create other works without prior written permission from Artistry Pavers, L.L.C. The Artistry Pavers and Artistry Suite names and logos are the property of Artistry Pavers, L.L.C. */
const CACHE = "artistry-route-v1-10";
const ASSETS = [
  "./", "./index.html", "./style.css", "./app.js", "./manifest.webmanifest", "./favicon.ico",
  "./icons/favicon-32.png", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-192-maskable.png", "./icons/icon-512-maskable.png", "./icons/apple-touch-icon.png",
  "./sounds/click.mp3", "./sounds/coin.mp3", "./assets/logo.png",
  "./vendor/leaflet/leaflet.js", "./vendor/leaflet/leaflet.css",
  "./vendor/leaflet/images/marker-icon.png", "./vendor/leaflet/images/marker-icon-2x.png", "./vendor/leaflet/images/marker-shadow.png",
  "./vendor/leaflet/images/layers.png", "./vendor/leaflet/images/layers-2x.png",
  "./vendor/Sortable.min.js"
];
self.addEventListener("install", function (event) {
  event.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf("artistry-route-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
// App shell only. Map tiles, geocoding and the Apps Script are other origins and always go to the network.
// Do not intercept sw.js (so update() can always see a new worker) or another app's folder.
function isNavigationOrHtml(request, pathname) {
  if (request.mode === "navigate") return true;
  if (request.destination === "document") return true;
  if (pathname === "/" || pathname === "/index.html" || /\/index\.html$/.test(pathname)) return true;
  var accept = request.headers.get("Accept") || request.headers.get("accept") || "";
  return accept.indexOf("text/html") !== -1;
}
self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  var url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (/\/sw\.js$/i.test(url.pathname)) return;
  if (isNavigationOrHtml(event.request, url.pathname)) {
    event.respondWith(fetch(event.request).then(function (res) {
      if (res && res.status === 200 && res.type === "basic") {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
      }
      return res;
    }).catch(function () {
      return caches.open(CACHE).then(function (cache) {
        return cache.match(event.request, { ignoreSearch: true }).then(function (cached) {
          return cached || cache.match("./index.html") || cache.match("./");
        });
      });
    }));
    return;
  }
  event.respondWith(caches.open(CACHE).then(function (cache) {
    return cache.match(event.request, { ignoreSearch: true }).then(function (cached) {
      var fetched = fetch(event.request).then(function (res) {
        if (res && res.status === 200 && res.type === "basic") cache.put(event.request, res.clone());
        return res;
      }).catch(function () { return cached || cache.match("./index.html"); });
      return cached || fetched;
    });
  }));
});
