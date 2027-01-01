/* Copyright © 2026–2027 Artistry Pavers, L.L.C. All rights reserved. This software, including its code, design, graphics, icons and written content, is the property of Artistry Pavers, L.L.C. No part of it may be copied, modified, distributed, or used to create other works without prior written permission from Artistry Pavers, L.L.C. The Artistry Pavers and Artistry Suite names and logos are the property of Artistry Pavers, L.L.C. */
/* Artistry Route — plan site visits: client list, Pending / Active visits, map, Google Maps route */
(function () {
  "use strict";
  var APP_VERSION = "v1.10";
  var APP_NAME = "Route";                       // addedBy / updatedBy on every sheet write
  var SETTINGS_KEY = "route-settings";
  var SUITE_CONN_KEY = "artistry-suite-connection"; // shared with the other Artistry apps on this origin
  var VISITS_KEY = "route-visits";
  var CLIENTS_KEY = "route-clients";
  var QUEUE_KEY = "route-sheet-queue";
  var GEO_KEY = "route-geocode";
  var MAX_PENDING = 15;
  var MAX_WAYPOINTS = 9;                        // Google Maps URL limit: 9 waypoints + 1 destination per link
    var VOICE_PKG = "com.google.android.apps.googlevoice";
  var DEFAULT_STATE = "FL";                     // Victor asked for Florida pre-filled in this app (overrides the blank-state rule)
  var HOME_VIEW = [26.8234, -80.1387];          // Palm Beach Gardens

  /* ---------------- UI text ---------------- */
  var UI = {
    en: {
      home: "Home", hub: "Hub", muteAria: "Mute sounds", unmuteAria: "Turn sounds on",
      updateReady: "New version ready, tap to refresh",
      routePlanner: "Route Planner", archive: "Archive", settings: "Settings",
      client: "Client", clientName: "Name", clientPh: "e.g. John Smith",
      street: "Street", streetPh: "e.g. 123 Green Ave",
      city: "City", cityPh: "e.g. Palm Beach Gardens",
      state: "State", statePh: "FL",
      zip: "Zip", zipPh: "e.g. 33410",
      phone: "Phone", phonePh: "e.g. (561) 555-1234",
      clientEmail: "Email", emailPh: "e.g. jane@email.com",
      emailWarn: "That email doesn't look quite right. You can still save.",
      zipWarn: "Zip should be 5 digits (or 9 with a dash).",
      phoneWarn: "That phone number looks short. You can still save.",
      visitNote: "Visit note", notePh: "e.g. Gate code 4412, wants a pool deck quote",
      noteHint: "Stays on this phone with the visit. It is not written to the client list.",
      addPending: "Add to Pending Visits", saveChanges: "Save Changes", cancel: "Cancel",
      added: "Added to Pending Visits", updated: "Visit updated", needName: "Add the client's name first.",
      noAddress: "Added without a street, so it won't get a map pin or route stop.",
      pendingFull: "Pending Visits is full (15). Move or delete one first.",
      editing: "Editing visit: {name}", noName: "(no name)",
      pendingTitle: "Pending Visits", activeTitle: "Active Visits",
      pendingEmpty: "No pending visits. Add one above.", activeEmpty: "Drag visits here by the ⠿ handle",
      pendingHint: "Drag a visit by its ⠿ handle into Active Visits.",
      activeHint: "The order here is the stop order. Press and hold a visit to archive it.",
      dragAria: "Drag to move", moreAria: "More options", callAria: "Call {name}", textAria: "Text {name}",
      openEdit: "Open / Edit", del: "Delete", toActive: "Move to Active", toPending: "Move to Pending", archiveIt: "Archive",
      confirmDelete: "Delete the visit for {name}? The client stays in the client list.", deleted: "Visit deleted",
      archived: "Archived · visited {date}", restored: "Back in Pending Visits: {name}",
      noPin: "Not found on the map", approxPin: "Approximate pin (street only)",
      approxShort: "Approximate pin", exactPin: "Exact pin", expandAria: "Show the full address for {name}", collapseAria: "Hide the full address for {name}", showPinHint: "Tap the address to see its pin on the map", noAddr: "No address saved",
      noteSaved: "Saved", noteSavedToast: "Visit note saved", numberCopied: "Number copied. Paste it in Google Voice.", voiceOpenApp: "Google Voice",
      sugAttrib: "Suggestions: Photon · © OpenStreetMap contributors", findingPin: "Finding on map…", noStreet: "No street, so no pin",
      mapTitle: "Map", mapEmpty: "Drag visits into Active Visits to see them on the map.",
      mapCount: "{n} of {total} active visits on the map.", mapMissing: " {m} couldn't be placed (see the note on the visit).",
      mapFinding: "Finding addresses on the map…", mapOffline: "The map needs an internet connection. Your lists still work offline.",
      createRoute: "Create Route", viewArchive: "View Archive", routeNone: "Add visits with an address to Active Visits first.",
      routeOne: "Open route in Google Maps", routeOneD: "From your current location · {n} stops",
      routeN: "Route {i} of {total}", routeFirstD: "From your current location · stops {a}–{b}", routeNextD: "From stop {from} · stops {a}–{b}",
      routeSplit: "Google Maps allows up to 10 stops per route link, so your {n} stops are split into {k} routes. Open Route 1 now, then open the next one when you reach its first stop.",
      routeSkipped: "{n} active visit(s) without an address were left out.",
      callTitle: "Call button", callD: "What happens when you tap the phone button on a visit.",
      callAsk: "Ask each time", callPhone: "Phone", callVoice: "Google Voice", callWho: "Call {name}", noPhone: "No phone number for this client.",
      textWho: "Text {name}", textMessages: "Messages",
      archiveD: "Visits you archived, newest first. Restore sends a visit back to Pending Visits.",
      archSearchPh: "Search archived visits", archEmpty: "Nothing archived yet. Press and hold an Active visit to archive it.",
      archNone: "No archived visits match.", visitedOn: "Visited {date}", restore: "Restore",
      language: "Language", languageD: "Changes the app's buttons and menus.",
      appearance: "Appearance", dark: "Dark", light: "Light", sound: "Sound", on: "On", off: "Off",
      backup: "Backup & Restore", backupBtn: "Back Up Visits", restoreBtn: "Restore From File",
      backupNote: "The backup has your visits only. The connection key is never included.",
      backupCount: "Saved on this phone: {p} pending, {a} active, {r} archived.", backupNone: "There are no visits to back up yet.",
      backupDone: "Backup file created", restoreDone: "Restored {n} visits", restoreBad: "That file isn't a Routes backup.",
      pickClient: "Pick client from list", pickSearchPh: "Search by name or street", close: "Close",
      pickNeedSetup: "The client list isn't connected yet. Go to Settings > Client list connection and enter the URL and key. You can keep typing the client by hand until then.",
      goSettings: "Open Settings", pickLoading: "Loading clients…", pickNone: "No clients match.", pickEmpty: "The list is empty.",
      pickFresh: "{n} clients · updated just now", pickCached: "Offline or unreachable. Showing the saved list ({n} clients, saved {when}).",
      pickFailNoCache: "Couldn't reach the client list and nothing is saved on this phone yet.",
      picked: "Filled in {name}",
      savedSheet: "Saved to sheet", willSync: "Will sync when online", syncPending: "Saving to the sheet…",
      syncBadKey: "The sheet rejected the key. Check Settings > Client list connection. Will sync once it's fixed.",
      sheetTitle: "Client list connection", sheetD: "Lets you pick and add clients in your Artistry Suite Data sheet.",
      sheetShared: "Shared with other Artistry apps on this device",
      sheetUrl: "Connection URL", sheetKey: "Private key", sheetKeyPh: "Paste your key", testConn: "Test connection",
      testing: "Testing…", testNeed: "Enter the URL and the key first.", testOk: "Connected. Found {n} clients.", testOkNoList: "Connected.",
      testBadKey: "The URL answered but rejected the key. Check the key.", testFail: "Couldn't connect. Check the URL, your internet, and that the script is deployed for Anyone.",
      archiveAllActive: "Archive All Active", archiveAllPending: "Archive All Pending",
      confirmArchiveAllActive: "Archive all {n} Active visits?", confirmArchiveAllPending: "Archive all {n} Pending visits?",
      archivedAllActive: "Archived {n} active visits", archivedAllPending: "Archived {n} pending visits",
      archiveAllNoneActive: "There are no Active visits to archive.", archiveAllNonePending: "There are no Pending visits to archive.",
      saveToCloud: "Save to Cloud", loadCloudVisits: "Load Cloud Visits", syncFromCloud: "Sync from Cloud",
      cloudSaving: "Saving to cloud…", cloudLoading: "Loading from cloud…",
      cloudSaved: "Saved to cloud · {p} pending, {a} active, {r} archived",
      cloudNeedSetup: "The cloud isn't connected yet. Go to Settings > Client list connection and enter the URL and key.",
      cloudBadKey: "The sheet rejected the key. Check Settings > Client list connection.",
      cloudOffline: "Couldn't reach the cloud. Check your internet connection and try again.",
      cloudNeedsUpdate: "The sheet script needs the v1.9 update before cloud visits can be saved or loaded.",
      cloudError: "The cloud couldn't finish that. Please try again.",
      cloudNothing: "The cloud has no saved Pending or Active visits yet. Nothing was changed.",
      confirmLoadCloud: "Load {p} pending and {a} active visits from the cloud (saved {when})? This replaces your current Pending and Active lists on this device. Your Archive stays untouched.",
      cloudLoaded: "Loaded from cloud · {p} pending, {a} active",
      cloudUnknownTime: "at an unknown time",
      copyright: "© 2026–2027 Artistry Pavers, L.L.C. All rights reserved.",
      copyrightTitle: "Copyright notice",
      copyrightText: "Copyright © 2026–2027 Artistry Pavers, L.L.C. All rights reserved. This software, including its code, design, graphics, icons and written content, is the property of Artistry Pavers, L.L.C. No part of it may be copied, modified, distributed, or used to create other works without prior written permission from Artistry Pavers, L.L.C. The Artistry Pavers and Artistry Suite names and logos are the property of Artistry Pavers, L.L.C.",
      copyrightClose: "Close"
    },
    es: {
      home: "Inicio", hub: "Central", muteAria: "Silenciar sonidos", unmuteAria: "Activar sonidos",
      updateReady: "Nueva versión lista, toque para actualizar",
      routePlanner: "Planificar Ruta", archive: "Archivo", settings: "Ajustes",
      client: "Cliente", clientName: "Nombre", clientPh: "ej. John Smith",
      street: "Calle", streetPh: "ej. 123 Green Ave",
      city: "Ciudad", cityPh: "ej. Palm Beach Gardens",
      state: "Estado", statePh: "FL",
      zip: "Código postal", zipPh: "ej. 33410",
      phone: "Teléfono", phonePh: "ej. (561) 555-1234",
      clientEmail: "Correo", emailPh: "ej. jane@email.com",
      emailWarn: "Ese correo no se ve bien. Aun así puede guardar.",
      zipWarn: "El código postal debe tener 5 dígitos (o 9 con un guion).",
      phoneWarn: "Ese teléfono se ve corto. Aun así puede guardar.",
      visitNote: "Nota de la visita", notePh: "ej. Código del portón 4412, quiere cotización de piscina",
      noteHint: "Se queda en este teléfono con la visita. No se escribe en la lista de clientes.",
      addPending: "Agregar a Visitas Pendientes", saveChanges: "Guardar Cambios", cancel: "Cancelar",
      added: "Agregado a Visitas Pendientes", updated: "Visita actualizada", needName: "Primero escriba el nombre del cliente.",
      noAddress: "Agregado sin calle, así que no tendrá marcador ni parada en la ruta.",
      pendingFull: "Visitas Pendientes está llena (15). Mueva o borre una primero.",
      editing: "Editando visita: {name}", noName: "(sin nombre)",
      pendingTitle: "Visitas Pendientes", activeTitle: "Visitas Activas",
      pendingEmpty: "No hay visitas pendientes. Agregue una arriba.", activeEmpty: "Arrastre visitas aquí con el asa ⠿",
      pendingHint: "Arrastre una visita con el asa ⠿ a Visitas Activas.",
      activeHint: "El orden aquí es el orden de las paradas. Mantenga presionada una visita para archivarla.",
      dragAria: "Arrastrar para mover", moreAria: "Más opciones", callAria: "Llamar a {name}", textAria: "Enviar mensaje a {name}",
      openEdit: "Abrir / Editar", del: "Borrar", toActive: "Mover a Activas", toPending: "Mover a Pendientes", archiveIt: "Archivar",
      confirmDelete: "¿Borrar la visita de {name}? El cliente sigue en la lista de clientes.", deleted: "Visita borrada",
      archived: "Archivada · visitada {date}", restored: "De vuelta en Pendientes: {name}",
      noPin: "No se encontró en el mapa", approxPin: "Marcador aproximado (solo la calle)",
      approxShort: "Marcador aproximado", exactPin: "Marcador exacto", expandAria: "Mostrar la dirección completa de {name}", collapseAria: "Ocultar la dirección completa de {name}", showPinHint: "Toque la dirección para ver su marcador en el mapa", noAddr: "Sin dirección guardada",
      noteSaved: "Guardado", noteSavedToast: "Nota de la visita guardada", numberCopied: "Número copiado. Péguelo en Google Voice.", voiceOpenApp: "Google Voice",
      sugAttrib: "Sugerencias: Photon · © colaboradores de OpenStreetMap", findingPin: "Buscando en el mapa…", noStreet: "Sin calle, sin marcador",
      mapTitle: "Mapa", mapEmpty: "Arrastre visitas a Visitas Activas para verlas en el mapa.",
      mapCount: "{n} de {total} visitas activas en el mapa.", mapMissing: " {m} no se pudieron ubicar (vea la nota en la visita).",
      mapFinding: "Buscando direcciones en el mapa…", mapOffline: "El mapa necesita internet. Sus listas funcionan sin conexión.",
      createRoute: "Crear Ruta", viewArchive: "Ver archivo", routeNone: "Primero agregue visitas con dirección a Visitas Activas.",
      routeOne: "Abrir ruta en Google Maps", routeOneD: "Desde su ubicación actual · {n} paradas",
      routeN: "Ruta {i} de {total}", routeFirstD: "Desde su ubicación actual · paradas {a}–{b}", routeNextD: "Desde la parada {from} · paradas {a}–{b}",
      routeSplit: "Google Maps permite hasta 10 paradas por enlace, así que sus {n} paradas se dividen en {k} rutas. Abra la Ruta 1 ahora y la siguiente al llegar a su primera parada.",
      routeSkipped: "Se omitieron {n} visita(s) activa(s) sin dirección.",
      callTitle: "Botón de llamada", callD: "Qué pasa al tocar el botón de teléfono en una visita.",
      callAsk: "Preguntar cada vez", callPhone: "Teléfono", callVoice: "Google Voice", callWho: "Llamar a {name}", noPhone: "Este cliente no tiene teléfono.",
      textWho: "Enviar mensaje a {name}", textMessages: "Mensajes",
      archiveD: "Visitas archivadas, las más recientes primero. Restaurar devuelve la visita a Pendientes.",
      archSearchPh: "Buscar visitas archivadas", archEmpty: "Nada archivado todavía. Mantenga presionada una visita activa para archivarla.",
      archNone: "Ninguna visita archivada coincide.", visitedOn: "Visitada {date}", restore: "Restaurar",
      language: "Idioma", languageD: "Cambia los botones y menús de la aplicación.",
      appearance: "Apariencia", dark: "Oscuro", light: "Claro", sound: "Sonido", on: "Sí", off: "No",
      backup: "Respaldo y Restauración", backupBtn: "Respaldar Visitas", restoreBtn: "Restaurar Desde Archivo",
      backupNote: "El respaldo solo tiene sus visitas. La clave de conexión nunca se incluye.",
      backupCount: "Guardadas en este teléfono: {p} pendientes, {a} activas, {r} archivadas.", backupNone: "Todavía no hay visitas para respaldar.",
      backupDone: "Archivo de respaldo creado", restoreDone: "Se restauraron {n} visitas", restoreBad: "Ese archivo no es un respaldo de Routes.",
      pickClient: "Elegir cliente de la lista", pickSearchPh: "Buscar por nombre o calle", close: "Cerrar",
      pickNeedSetup: "La lista de clientes aún no está conectada. Vaya a Ajustes > Conexión de la lista de clientes e ingrese la URL y la clave. Mientras tanto puede escribir el cliente a mano.",
      goSettings: "Abrir Ajustes", pickLoading: "Cargando clientes…", pickNone: "Ningún cliente coincide.", pickEmpty: "La lista está vacía.",
      pickFresh: "{n} clientes · actualizado ahora", pickCached: "Sin conexión. Mostrando la lista guardada ({n} clientes, guardada {when}).",
      pickFailNoCache: "No se pudo acceder a la lista de clientes y no hay nada guardado en este teléfono.",
      picked: "Se llenó {name}",
      savedSheet: "Guardado en la hoja", willSync: "Se sincronizará cuando haya conexión", syncPending: "Guardando en la hoja…",
      syncBadKey: "La hoja rechazó la clave. Revise Ajustes > Conexión de la lista de clientes. Se sincronizará cuando se corrija.",
      sheetTitle: "Conexión de la lista de clientes", sheetD: "Le permite elegir y agregar clientes en su hoja Artistry Suite Data.",
      sheetShared: "Compartida con las otras aplicaciones Artistry en este dispositivo",
      sheetUrl: "URL de conexión", sheetKey: "Clave privada", sheetKeyPh: "Pegue su clave", testConn: "Probar conexión",
      testing: "Probando…", testNeed: "Primero ingrese la URL y la clave.", testOk: "Conectado. Se encontraron {n} clientes.", testOkNoList: "Conectado.",
      testBadKey: "La URL respondió pero rechazó la clave. Revise la clave.", testFail: "No se pudo conectar. Revise la URL, su internet y que el script esté publicado para Cualquier persona.",
      archiveAllActive: "Archivar Todas las Activas", archiveAllPending: "Archivar Todas las Pendientes",
      confirmArchiveAllActive: "¿Archivar las {n} visitas activas?", confirmArchiveAllPending: "¿Archivar las {n} visitas pendientes?",
      archivedAllActive: "Se archivaron {n} visitas activas", archivedAllPending: "Se archivaron {n} visitas pendientes",
      archiveAllNoneActive: "No hay visitas activas para archivar.", archiveAllNonePending: "No hay visitas pendientes para archivar.",
      saveToCloud: "Guardar en la Nube", loadCloudVisits: "Cargar Visitas de la Nube", syncFromCloud: "Sincronizar desde la Nube",
      cloudSaving: "Guardando en la nube…", cloudLoading: "Cargando desde la nube…",
      cloudSaved: "Guardado en la nube · {p} pendientes, {a} activas, {r} archivadas",
      cloudNeedSetup: "La nube aún no está conectada. Vaya a Ajustes > Conexión de la lista de clientes e ingrese la URL y la clave.",
      cloudBadKey: "La hoja rechazó la clave. Revise Ajustes > Conexión de la lista de clientes.",
      cloudOffline: "No se pudo conectar con la nube. Revise su conexión a internet e intente de nuevo.",
      cloudNeedsUpdate: "El script de la hoja necesita la actualización v1.9 antes de poder guardar o cargar visitas en la nube.",
      cloudError: "La nube no pudo completar la operación. Intente de nuevo.",
      cloudNothing: "La nube todavía no tiene visitas pendientes ni activas guardadas. No se cambió nada.",
      confirmLoadCloud: "¿Cargar {p} pendientes y {a} activas desde la nube (guardadas {when})? Esto reemplaza sus listas actuales de Pendientes y Activas en este dispositivo. Su Archivo no se toca.",
      cloudLoaded: "Cargado desde la nube · {p} pendientes, {a} activas",
      cloudUnknownTime: "en un momento desconocido",
      copyright: "© 2026–2027 Artistry Pavers, L.L.C. Todos los derechos reservados.",
      copyrightTitle: "Aviso de derechos de autor",
      copyrightText: "Derechos de autor © 2026–2027 Artistry Pavers, L.L.C. Todos los derechos reservados. Este software, incluidos su código, diseño, gráficos, iconos y contenido escrito, es propiedad de Artistry Pavers, L.L.C. Ninguna parte de este software puede copiarse, modificarse, distribuirse ni utilizarse para crear otras obras sin el permiso previo por escrito de Artistry Pavers, L.L.C. Los nombres y logotipos de Artistry Pavers y Artistry Suite son propiedad de Artistry Pavers, L.L.C.",
      copyrightClose: "Cerrar"
    }
  };

  function fmt(s, vars) { return String(s).replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] != null ? vars[k] : m; }); }

  /* ---------------- settings + shared connection ----------------
     The connection (URL + key) lives ONLY in the shared localStorage key. It is held in memory as
     conn.url / conn.key and is never written to route-settings, backups, or exports. */
  var settings = { lang: "en", theme: "dark", sound: "on", callMethod: "ask" };
  var conn = { url: "", key: "" };
  var legacy = null;
  try {
    var ss = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null");
    if (ss && typeof ss === "object") {
      for (var k in settings) if (ss[k]) settings[k] = ss[k];
      if (ss.sheetUrl && ss.sheetKey) legacy = { url: ss.sheetUrl, key: ss.sheetKey, own: true };
    }
  } catch (e) {}
  function readSharedConnection() {
    try {
      var c = JSON.parse(localStorage.getItem(SUITE_CONN_KEY) || "null");
      if (c && typeof c === "object" && (c.url || c.key)) {
        conn.url = String(c.url || ""); conn.key = String(c.key || "");
        return true;
      }
    } catch (e) {}
    return false;
  }
  function writeSharedConnection() {
    try { localStorage.setItem(SUITE_CONN_KEY, JSON.stringify({ url: conn.url || "", key: conn.key || "" })); } catch (e) {}
  }
  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify({ lang: settings.lang, theme: settings.theme, sound: settings.sound, callMethod: settings.callMethod })); } catch (e) {}
  }
  // Auto-migration: shared key empty but an older local setting (this app's or Estimates' ae-settings) has URL + key.
  if (!readSharedConnection()) {
    if (!legacy) {
      try {
        var ae = JSON.parse(localStorage.getItem("ae-settings") || "null");
        if (ae && ae.sheetUrl && ae.sheetKey) legacy = { url: ae.sheetUrl, key: ae.sheetKey };
      } catch (e) {}
    }
    if (legacy) { conn.url = String(legacy.url); conn.key = String(legacy.key); writeSharedConnection(); }
  }
  if (legacy && legacy.own) saveSettings(); // strip the key out of route-settings
  function t(key, vars) { var tb = UI[settings.lang] || UI.en; return fmt(tb[key] != null ? tb[key] : (UI.en[key] != null ? UI.en[key] : key), vars); }

  /* ---------------- storage ---------------- */
  function loadVisits() { try { var l = JSON.parse(localStorage.getItem(VISITS_KEY) || "[]"); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function storeVisits(list) { try { localStorage.setItem(VISITS_KEY, JSON.stringify(list)); return true; } catch (e) { return false; } }
  function byStatus(list, st) { return list.filter(function (v) { return v.status === st; }); }
  function getVisit(id) { return loadVisits().filter(function (v) { return v.id === id; })[0] || null; }
  function newId() { return "v" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  var $ = function (id) { return document.getElementById(id); };
  var startEl = $("start"), appEl = $("app"), muteBtn = $("mute-btn"), toastEl = $("toast");
  var views = { planner: $("view-planner"), archive: $("view-archive"), settings: $("view-settings") };
  var F = { client: $("client"), street: $("street"), city: $("city"), state: $("state"), zip: $("zip"), phone: $("phone"), email: $("email"), note: $("note") };

  /* ---------------- sound (same as the other Artistry apps) ---------------- */
  var audioCtx = null, buffers = { click: null, coin: null };
  function getCtx() { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; if (!audioCtx) audioCtx = new C(); return audioCtx; }
  function decode(ctx, data) {
    return new Promise(function (res, rej) {
      var done = false;
      function ok(b) { if (!done) { done = true; res(b); } }
      function no(e) { if (!done) { done = true; rej(e); } }
      try { var r = ctx.decodeAudioData(data, ok, no); if (r && r.then) r.then(ok, no); } catch (e) { no(e); }
    });
  }
  var soundsLoaded = false;
  function loadSounds() {
    if (soundsLoaded) return; soundsLoaded = true;
    var ctx = getCtx(); if (!ctx) return;
    ["click", "coin"].forEach(function (n) {
      fetch("./sounds/" + n + ".mp3").then(function (r) { return r.arrayBuffer(); })
        .then(function (d) { return decode(ctx, d); }).then(function (b) { buffers[n] = b; }).catch(function () {});
    });
  }
  function muted() { return settings.sound === "off"; }
  function playSound(name) {
    if (muted()) return;
    var ctx = getCtx(); if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume();
    var b = buffers[name];
    if (!b) { loadSounds(); return; }
    var s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination);
    try { s.start(0); } catch (e) {}
  }
  document.addEventListener("pointerdown", function once() { loadSounds(); var c = getCtx(); if (c && c.state === "suspended") c.resume(); }, { once: true });
  document.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    var snd = b.getAttribute("data-sound"); if (snd === "none") return;
    playSound(snd || "click");
  });
  function updateMuteUi() {
    muteBtn.classList.toggle("is-muted", muted());
    muteBtn.setAttribute("aria-pressed", muted() ? "true" : "false");
    muteBtn.setAttribute("aria-label", muted() ? t("unmuteAria") : t("muteAria"));
  }
  muteBtn.addEventListener("click", function () {
    settings.sound = muted() ? "on" : "off"; saveSettings(); updateMuteUi(); renderSettings(); playSound("click");
  });

  /* ---------------- toast ---------------- */
  var toastTimer = null;
  function toast(msg, warn, ms) {
    toastEl.textContent = msg; toastEl.classList.toggle("warn", !!warn); toastEl.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, ms || 3200);
  }

  /* ---------------- navigation (same feel as the other Artistry apps) ---------------- */
  var started = false, currentView = null;
  function showView(name, push) {
    saveAllNoteBoxes(true);
    for (var v in views) views[v].classList.toggle("hidden", v !== name);
    currentView = name; closeMenu(); closeSheets();
    if (name === "archive") renderArchive();
    if (name === "settings") renderSettings();
    if (name === "planner") { renderLists(); setTimeout(ensureMap, 30); }
    window.scrollTo(0, 0);
    if (push !== false) { try { history.pushState({ view: name }, ""); } catch (e) {} }
  }
  function enterFromStart(name) {
    var first = !started; started = true;
    loadSounds(); playSound("click");
    showView(name);
    startEl.classList.toggle("quick", !first);
    document.body.classList.add("is-ready"); document.body.classList.remove("on-start");
    appEl.removeAttribute("aria-hidden"); startEl.setAttribute("aria-hidden", "true");
    startEl.classList.add("fade-out");
    setTimeout(function () { if (startEl.classList.contains("fade-out")) startEl.style.visibility = "hidden"; }, first ? 1500 : 500);
  }
  function goHome(fromPop) {
    saveAllNoteBoxes(true);
    closeMenu(); closeSheets();
    startEl.style.visibility = ""; startEl.classList.add("quick"); startEl.removeAttribute("aria-hidden");
    void startEl.offsetWidth;
    startEl.classList.remove("fade-out"); document.body.classList.add("on-start");
    appEl.setAttribute("aria-hidden", "true"); currentView = null;
    if (!fromPop) { try { history.pushState({ view: "start" }, ""); } catch (e) {} }
  }
  $("hub-btn").addEventListener("click", function () {
    setTimeout(function () { location.assign("https://artistry-suite.github.io/"); }, 80);
  });
  $("go-planner").addEventListener("click", function () { enterFromStart("planner"); });
  $("go-archive").addEventListener("click", function () { enterFromStart("archive"); });
  $("go-settings").addEventListener("click", function () { enterFromStart("settings"); });
  $("home-btn").addEventListener("click", function () { goHome(false); });
  try { history.replaceState({ view: "start" }, ""); } catch (e) {}
  window.addEventListener("popstate", function (e) {
    var v = e.state && e.state.view; if (!started) return;
    if (!v || v === "start") goHome(true);
    else {
      if (!startEl.classList.contains("fade-out")) { startEl.classList.add("fade-out"); document.body.classList.remove("on-start"); appEl.removeAttribute("aria-hidden"); }
      showView(v, false);
    }
  });

  /* ---------------- helpers ---------------- */
  function escapeHtml(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function clean(s) { return String(s == null ? "" : s).trim().replace(/\s+/g, " "); }
  function cityLine(v) {
    var sz = [clean(v.state).toUpperCase(), clean(v.zip)].filter(Boolean).join(" ");
    return [clean(v.city), sz].filter(Boolean).join(", ");
  }
  function fullAddress(v) { return [clean(v.street), cityLine(v)].filter(Boolean).join(", "); }
  function todayNY() { return new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" }); }
  function niceDate(ymd) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd || ""); if (!m) return ymd || "";
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return d.toLocaleDateString(settings.lang === "es" ? "es-US" : "en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
  }

  /* ---------------- client form ---------------- */
  var editingId = null, pickedClient = null, sheetBaseline = null, pickedGeo = null;
  function looksLikeEmail(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || "").trim()); }
  function looksLikeZip(s) { return /^\d{5}(-?\d{4})?$/.test(String(s || "").trim()); }
  function phoneDigits(s) { return String(s || "").replace(/\D/g, ""); }
  function looksLikePhone(s) { var d = phoneDigits(s); return d.length === 10 || (d.length === 11 && d.charAt(0) === "1"); }
  function renderContactWarn() {
    var el = $("contact-warn"), msgs = [];
    if ((F.email.value || "").trim() && !looksLikeEmail(F.email.value)) msgs.push(t("emailWarn"));
    if ((F.zip.value || "").trim() && !looksLikeZip(F.zip.value)) msgs.push(t("zipWarn"));
    if ((F.phone.value || "").trim() && !looksLikePhone(F.phone.value)) msgs.push(t("phoneWarn"));
    el.textContent = msgs.join(" "); el.classList.toggle("hidden", !msgs.length);
  }
  ["email", "zip", "phone"].forEach(function (k) { F[k].addEventListener("input", renderContactWarn); });
  F.state.addEventListener("input", function () {
    var p = F.state.selectionStart, up = F.state.value.toUpperCase();
    if (up !== F.state.value) { F.state.value = up; try { F.state.setSelectionRange(p, p); } catch (e) {} }
  });
  F.client.addEventListener("input", function () { F.client.classList.remove("need"); if (editingId) renderEditing(); });
  function fillContact(src) {
    src = src || {};
    F.client.value = src.name || "";
    F.street.value = src.street || ""; F.city.value = src.city || "";
    F.state.value = (src.state || DEFAULT_STATE).toUpperCase(); F.zip.value = src.zip || "";
    F.phone.value = src.phone || ""; F.email.value = src.email || "";
    renderContactWarn();
  }
  function contactSnapshot(src) {
    src = src || {};
    return {
      name: String(src.name || "").trim(), street: String(src.street || "").trim(), city: String(src.city || "").trim(),
      state: String(src.state || "").trim().toUpperCase(), zip: String(src.zip || "").trim(),
      phone: String(src.phone || "").trim(), email: String(src.email || "").trim()
    };
  }
  function formRecord() {
    var c = contactSnapshot({ name: F.client.value, street: F.street.value, city: F.city.value, state: F.state.value, zip: F.zip.value, phone: F.phone.value, email: F.email.value });
    c.note = String(F.note.value || "").trim();
    return c;
  }
  function resetForm() {
    editingId = null; pickedClient = null; sheetBaseline = null; closePicker();
    Object.keys(F).forEach(function (k) { F[k].value = ""; F[k].classList.remove("need"); });
    F.state.value = DEFAULT_STATE; pickedGeo = null; hideSugg();
    renderContactWarn(); renderEditing();
  }
  function renderEditing() {
    var b = $("editing-banner");
    $("add-btn").querySelector("span").textContent = editingId ? t("saveChanges") : t("addPending");
    $("add-btn").classList.toggle("editing-mode", !!editingId);
    $("edit-actions").classList.toggle("hidden", !editingId);
    if (!editingId) { b.classList.add("hidden"); return; }
    b.textContent = t("editing", { name: F.client.value.trim() || t("noName") }); b.classList.remove("hidden");
  }
  $("cancel-edit").addEventListener("click", function () { resetForm(); setSyncStatus(""); });

  $("add-btn").addEventListener("click", function () {
    var c = formRecord();
    if (!c.name) { toast(t("needName"), true); F.client.classList.add("need"); F.client.focus(); return; }
    var list = loadVisits(), now = new Date().toISOString(), rec;
    var geoNow = pickedGeo && pickedGeo.addr === addrKey(c) ? pickedGeo : null; // coordinates only count while the address is unchanged
    if (editingId) {
      rec = list.filter(function (v) { return v.id === editingId; })[0];
      if (!rec) { resetForm(); return; }
      Object.keys(c).forEach(function (k) { rec[k] = c[k]; });
      if (pickedClient && pickedClient.id) rec.clientId = pickedClient.id;
      if (sheetBaseline) rec.sheetSnapshot = sheetBaseline;
      applyGeoToVisit(rec, geoNow);
      rec.updated = now;
    } else {
      if (byStatus(list, "pending").length >= MAX_PENDING) { toast(t("pendingFull"), true); return; }
      rec = { id: newId(), clientId: (pickedClient && pickedClient.id) || "", status: "pending", created: now, updated: now, sheetSnapshot: sheetBaseline || null };
      Object.keys(c).forEach(function (k) { rec[k] = c[k]; });
      applyGeoToVisit(rec, geoNow);
      // new visits go to the end of the pending list (right after the last pending one)
      var lastPending = -1; list.forEach(function (v, i) { if (v.status === "pending") lastPending = i; });
      list.splice(lastPending + 1, 0, rec);
    }
    storeVisits(list);
    var wasEditing = !!editingId;
    playSound("coin");
    toast(wasEditing ? t("updated") : (c.street ? t("added") : t("noAddress")), !c.street && !wasEditing);
    resetForm(); renderLists();
    syncVisitToSheet(rec);
  });

  function applyGeoToVisit(rec, g) {
    if (g) { rec.lat = g.lat; rec.lon = g.lon; rec.geoApprox = !!g.approx; rec.geoAddr = g.addr; }
    else { delete rec.lat; delete rec.lon; delete rec.geoApprox; delete rec.geoAddr; }
  }

  /* ---------------- visit lists ---------------- */
  var ICON = {
    handle: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="9" cy="5.5" r="1.7"/><circle cx="15" cy="5.5" r="1.7"/><circle cx="9" cy="12" r="1.7"/><circle cx="15" cy="12" r="1.7"/><circle cx="9" cy="18.5" r="1.7"/><circle cx="15" cy="18.5" r="1.7"/></g></svg>',
    more: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></g></svg>',
    call: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02l-2.2 2.2z"/></svg>',
    text: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg>',
    edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>',
    del: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>',
    down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M11 4h2v12l5.5-5.5 1.42 1.42L12 19.84l-7.92-7.92L5.5 10.5 11 16z"/></svg>',
    up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13 20h-2V8l-5.5 5.5-1.42-1.42L12 4.16l7.92 7.92-1.42 1.42L13 8z"/></svg>',
    archive: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.54 5.23 19.15 3.55A1.45 1.45 0 0 0 18 3H6c-.47 0-.88.21-1.16.55L3.46 5.23A1.98 1.98 0 0 0 3 6.5V19a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.5c0-.48-.17-.93-.46-1.27zM12 17.5 6.5 12H10v-2h4v2h3.5L12 17.5zM5.12 5l.81-1h12l.94 1H5.12z"/></svg>'
  };
  function geoState(v) {
    if (!clean(v.street)) return "nostreet";
    var g = coordsFor(v);
    if (g) return g.approx ? "approx" : "ok";
    var f = geoCache[addrKey(v)];
    if (f && f.fail) return "fail";
    return "finding";
  }
  var noteDrafts = {};                        // unsaved typing in an open card's note box, by visit id
  var expanded = {};                          // visit ids whose card is expanded (kept across re-renders, not saved)
  function pinNoteHtml(v) {
    var gs = geoState(v);
    if (gs === "approx") return '<div class="xa-pin approx">\u2248 ' + escapeHtml(t("approxShort")) + "</div>";
    if (gs === "ok") return '<div class="xa-pin exact">\u2713 ' + escapeHtml(t("exactPin")) + "</div>";
    if (gs === "fail") return '<div class="xa-pin nopin">' + escapeHtml(t("noPin")) + "</div>";
    if (gs === "nostreet") return '<div class="xa-pin nopin">' + escapeHtml(t("noStreet")) + "</div>";
    if (gs === "finding" && geoPending()) return '<div class="xa-pin">' + escapeHtml(t("findingPin")) + "</div>";
    return "";
  }
  // v1.7: the expanded card also has the visit-note box (same "note" field as the Client form).
  function noteBoxHtml(v) {
    var val = noteDrafts[v.id] != null ? noteDrafts[v.id] : (v.note || "");
    return '<div class="xa-note"><div class="xa-note-head"><label for="xn-' + escapeHtml(v.id) + '">' + escapeHtml(t("visitNote")) + '</label><span class="xa-saved" aria-live="polite"></span></div>' +
      '<textarea class="field xnote" id="xn-' + escapeHtml(v.id) + '" data-note-for="' + escapeHtml(v.id) + '" rows="3" maxlength="500" placeholder="' + escapeHtml(t("notePh")) + '">' + escapeHtml(val) + "</textarea>" +
      '<div class="xa-note-hint">' + escapeHtml(t("noteHint")) + "</div></div>";
  }
  // Expanded card: Street on its own line, then "City, FL Zip".
  function xaddrHtml(v, active) {
    var street = clean(v.street);
    var sz = [clean(v.state).toUpperCase() || DEFAULT_STATE, clean(v.zip)].filter(Boolean).join(" ");
    var cityL = [clean(v.city), sz].filter(Boolean).join(", ");
    var open = !!expanded[v.id];
    var body = (street ? '<div class="xa-street">' + escapeHtml(street) + "</div>" : "") +
      (cityL ? '<div class="xa-city">' + escapeHtml(cityL) + "</div>" : "") +
      (!street && !clean(v.city) && !clean(v.zip) ? '<div class="xa-city">' + escapeHtml(t("noAddr")) + "</div>" : "") +
      pinNoteHtml(v) +
      noteBoxHtml(v);
    return '<div class="xaddr' + (open ? " open" : "") + '" aria-hidden="' + (open ? "false" : "true") + '"><div class="xaddr-clip"><div class="xaddr-in"' +
      ">" + body + "</div></div></div>";
  }
  function rowHtml(v, active, n) {
    var addr = fullAddress(v), sub = "";
    if (active) {
      var parts = [], gs = geoState(v);
      if (gs === "fail") parts.push('<span class="nopin">' + escapeHtml(t("noPin")) + "</span>");
      else if (gs === "nostreet") parts.push('<span class="nopin">' + escapeHtml(t("noStreet")) + "</span>");
      else if (gs === "approx") parts.push("<span>" + escapeHtml(t("approxPin")) + "</span>");
      else if (gs === "finding" && geoPending()) parts.push("<span>" + escapeHtml(t("findingPin")) + "</span>");
      if (v.note) parts.push('<span class="note">' + escapeHtml(v.note) + "</span>");
      if (parts.length) sub = '<div class="sub">' + parts.join(" · ") + "</div>";
    }
    var open = !!expanded[v.id], nm = v.name || t("noName");
    return '<div class="vrow' + (open ? " expanded" : "") + '" data-id="' + escapeHtml(v.id) + '">' +
      (active ? '<span class="num">' + n + "</span>" : "") +
      '<div class="txt" role="button" tabindex="0" aria-expanded="' + (open ? "true" : "false") + '" aria-label="' + escapeHtml(t(open ? "collapseAria" : "expandAria", { name: nm })) + '"><div class="line"><b>' + escapeHtml(nm) + "</b>" + (addr ? ' <span class="addr">\u00b7 ' + escapeHtml(addr) + "</span>" : "") + "</div>" + sub +
      "</div>" +
      (active && phoneDigits(v.phone) ? '<button type="button" class="rbtn call" data-call="' + escapeHtml(v.id) + '" data-sound="none" aria-label="' + escapeHtml(t("callAria", { name: v.name })) + '">' + ICON.call + "</button>" +
        '<button type="button" class="rbtn sms" data-sms="' + escapeHtml(v.id) + '" data-sound="none" aria-label="' + escapeHtml(t("textAria", { name: v.name })) + '">' + ICON.text + "</button>" : "") +
      '<button type="button" class="rbtn more" data-menu="' + escapeHtml(v.id) + '" aria-label="' + escapeHtml(t("moreAria")) + '">' + ICON.more + "</button>" +
      '<span class="handle" role="button" aria-label="' + escapeHtml(t("dragAria")) + '">' + ICON.handle + "</span>" +
      xaddrHtml(v, active) +
      "</div>";
  }
  var dragging = false;
  function captureNoteDrafts() {
    document.querySelectorAll("textarea.xnote").forEach(function (ta) {
      var id = ta.getAttribute("data-note-for"), v = getVisit(id);
      if (v && ta.value !== (v.note || "")) noteDrafts[id] = ta.value; else delete noteDrafts[id];
    });
  }
  function renderLists() {
    if (dragging) return; // never rebuild the rows under a finger; onEnd re-renders
    captureNoteDrafts();
    var list = loadVisits(), pend = byStatus(list, "pending"), act = byStatus(list, "active");
    $("pending-list").innerHTML = pend.map(function (v) { return rowHtml(v, false); }).join("");
    $("active-list").innerHTML = act.map(function (v, i) { return rowHtml(v, true, i + 1); }).join("");
    $("pending-list").setAttribute("data-empty", t("pendingEmpty"));
    $("active-list").setAttribute("data-empty", t("activeEmpty"));
    var pc = $("pending-count"); pc.textContent = pend.length + " / " + MAX_PENDING; pc.classList.toggle("full", pend.length >= MAX_PENDING);
    $("active-count").textContent = String(act.length);
    act.forEach(function (v) { ensureGeocode(v, true); });
    pend.forEach(function (v) { ensureGeocode(v, false); }); // pending visits get located too, so their pin is ready when dragged in
    updateMap();
    updateArchiveAllButtons();
  }
  // Rebuild statuses + order from what's on screen after a drag.
  function syncFromDom() {
    var list = loadVisits(), byId = {};
    list.forEach(function (v) { byId[v.id] = v; });
    var ids = function (el) { return Array.prototype.map.call(el.querySelectorAll(".vrow"), function (r) { return r.getAttribute("data-id"); }); };
    var pend = ids($("pending-list")), act = ids($("active-list")), out = [], seen = {};
    pend.forEach(function (id) { if (byId[id] && !seen[id]) { if (byId[id].status !== "pending") byId[id].updated = new Date().toISOString(); byId[id].status = "pending"; out.push(byId[id]); seen[id] = 1; } });
    act.forEach(function (id) { if (byId[id] && !seen[id]) { if (byId[id].status !== "active") byId[id].updated = new Date().toISOString(); byId[id].status = "active"; out.push(byId[id]); seen[id] = 1; } });
    list.forEach(function (v) { if (!seen[v.id]) out.push(v); });
    storeVisits(out);
    clearRouteLinks();
    renderLists();
  }
  var sortOpts = {
    group: {
      name: "visits",
      put: function (to, from) {
        if (to.el.id === "pending-list" && from.el.id !== "pending-list") return to.el.querySelectorAll(".vrow").length < MAX_PENDING;
        return true;
      }
    },
    handle: ".handle", draggable: ".vrow", animation: 160,
    ghostClass: "sortable-ghost", chosenClass: "sortable-chosen", dragClass: "sortable-drag",
    forceFallback: true, fallbackOnBody: true, fallbackTolerance: 2,
    scroll: true, bubbleScroll: true, scrollSensitivity: 70, scrollSpeed: 14,
    emptyInsertThreshold: 24,
    onStart: function () { dragging = true; closeMenu(); cancelPress(); if (navigator.vibrate) try { navigator.vibrate(10); } catch (e) {} },
    onEnd: function () { dragging = false; playSound("click"); syncFromDom(); }
  };
  if (window.Sortable) {
    window.Sortable.create($("pending-list"), sortOpts);
    window.Sortable.create($("active-list"), sortOpts);
  }

  function moveVisit(id, status) {
    var list = loadVisits(), v = null, i = -1;
    list.forEach(function (x, n) { if (x.id === id) { v = x; i = n; } });
    if (!v) return false;
    if (status === "pending" && v.status !== "pending" && byStatus(list, "pending").length >= MAX_PENDING) { toast(t("pendingFull"), true); return false; }
    list.splice(i, 1);
    v.status = status; v.updated = new Date().toISOString();
    if (status === "archived") { v.visited = todayNY(); v.archivedAt = v.updated; }
    if (status === "pending") { delete v.archivedAt; }
    var last = -1; list.forEach(function (x, n) { if (x.status === status) last = n; });
    if (status === "archived") list.push(v); else list.splice(last + 1, 0, v);
    storeVisits(list); clearRouteLinks();
    return v;
  }
  function deleteVisit(id) {
    var v = getVisit(id); if (!v) return;
    if (!window.confirm(t("confirmDelete", { name: v.name || t("noName") }))) return;
    storeVisits(loadVisits().filter(function (x) { return x.id !== id; }));
    storeQueue(loadQueue().filter(function (x) { return x.visitId !== id; }));
    if (editingId === id) resetForm();
    clearRouteLinks(); renderLists(); toast(t("deleted"));
  }
  function archiveVisit(id) {
    var v = moveVisit(id, "archived"); if (!v) return;
    playSound("coin"); renderLists(); toast(t("archived", { date: niceDate(v.visited) }));
  }
  function openVisit(id) {
    var v = getVisit(id); if (!v) return;
    resetForm();
    editingId = id;
    fillContact(v); F.note.value = v.note || "";
    pickedGeo = v.lat != null && v.geoAddr ? { lat: v.lat, lon: v.lon, approx: !!v.geoApprox, addr: v.geoAddr } : null;
    pickedClient = v.clientId ? { id: v.clientId, name: v.name } : null;
    sheetBaseline = v.sheetSnapshot || null;
    renderEditing(); setSyncStatus("");
    $("client-section").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ---------------- popup menu ---------------- */
  var menuEl = $("menu");
  function openMenu(anchor, items) {
    menuEl.innerHTML = items.map(function (it, i) {
      return '<button type="button" role="menuitem" data-mi="' + i + '"' + (it.danger ? ' class="danger"' : "") + ">" + (ICON[it.icon] || "") + "<span>" + escapeHtml(it.label) + "</span></button>";
    }).join("");
    menuEl._items = items; menuEl._y = window.scrollY;
    menuEl.classList.remove("hidden");
    var r = anchor.getBoundingClientRect(), mw = menuEl.offsetWidth, mh = menuEl.offsetHeight;
    var left = Math.min(window.innerWidth - mw - 8, Math.max(8, r.right - mw));
    var top = r.bottom + 4; if (top + mh > window.innerHeight - 8) top = Math.max(8, r.top - mh - 4);
    menuEl.style.left = left + "px"; menuEl.style.top = top + "px";
  }
  function closeMenu() { menuEl.classList.add("hidden"); menuEl._items = null; }
  menuEl.addEventListener("click", function (e) {
    var b = e.target.closest("[data-mi]"); if (!b || !menuEl._items) return;
    var it = menuEl._items[Number(b.dataset.mi)]; closeMenu(); if (it && it.run) it.run();
  });
  document.addEventListener("pointerdown", function (e) {
    if (menuEl.classList.contains("hidden")) return;
    if (!menuEl.contains(e.target) && !e.target.closest("[data-menu]")) closeMenu();
  }, true);
  window.addEventListener("scroll", function () {
    if (!pressOpen && !menuEl.classList.contains("hidden") && Math.abs(window.scrollY - (menuEl._y || 0)) > 40) closeMenu();
  }, { passive: true });
  function rowMenu(id, anchor) {
    var v = getVisit(id); if (!v) return;
    var items = [{ label: t("openEdit"), icon: "edit", run: function () { openVisit(id); } }];
    if (v.status === "pending") items.push({ label: t("toActive"), icon: "down", run: function () { if (moveVisit(id, "active")) renderLists(); } });
    if (v.status === "active") {
      items.push({ label: t("toPending"), icon: "up", run: function () { if (moveVisit(id, "pending")) renderLists(); } });
      items.push({ label: t("archiveIt"), icon: "archive", run: function () { archiveVisit(id); } });
    }
    items.push({ label: t("del"), icon: "del", danger: true, run: function () { deleteVisit(id); } });
    openMenu(anchor, items);
  }
  views.planner.addEventListener("click", function (e) {
    var m = e.target.closest("[data-menu]");
    if (m) { if (!menuEl.classList.contains("hidden") && menuEl._for === m) { closeMenu(); return; } rowMenu(m.dataset.menu, m); menuEl._for = m; return; }
    var c = e.target.closest("[data-call]");
    if (c) { startCall(c.dataset.call); return; }
    var sm = e.target.closest("[data-sms]");
    if (sm) { startText(sm.dataset.sms); return; }
  });

  /* ---------------- long-press on an Active row -> Archive (drag only starts from the handle) ---------------- */
  var pressTimer = null, pressRow = null, pressX = 0, pressY = 0, pressOpen = false, suppressClick = false;
  function cancelPress() { if (pressTimer) clearTimeout(pressTimer); pressTimer = null; if (pressRow) pressRow.classList.remove("pressing"); pressRow = null; }
  var activeEl = $("active-list");
  activeEl.addEventListener("pointerdown", function (e) {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest(".handle, .rbtn, textarea, .xa-note")) return;
    var row = e.target.closest(".vrow"); if (!row) return;
    cancelPress();
    pressRow = row; pressX = e.clientX; pressY = e.clientY; row.classList.add("pressing");
    pressTimer = setTimeout(function () {
      var id = row.getAttribute("data-id"); pressTimer = null; row.classList.remove("pressing");
      if (navigator.vibrate) try { navigator.vibrate(25); } catch (x) {}
      suppressClick = true; pressOpen = true;
      openMenu(row, [{ label: t("archiveIt"), icon: "archive", run: function () { archiveVisit(id); } }]);
      menuEl._for = null;
      setTimeout(function () { pressOpen = false; }, 400);
    }, 550);
  });
  activeEl.addEventListener("pointermove", function (e) {
    if (!pressTimer) return;
    if (Math.abs(e.clientX - pressX) > 10 || Math.abs(e.clientY - pressY) > 10) cancelPress();
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) { activeEl.addEventListener(ev, function () { if (pressTimer) cancelPress(); }); });
  activeEl.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  activeEl.addEventListener("click", function (e) { if (suppressClick) { suppressClick = false; e.stopPropagation(); e.preventDefault(); } }, true);
  $("pending-list").addEventListener("contextmenu", function (e) { if (e.target.closest(".vrow")) e.preventDefault(); });

  /* ---------------- tap the card body -> expand / collapse the full address ----------------
     Only a short tap on the name / card body toggles. The call, text, ⋮ and drag handle are left alone,
     a long-press still opens Archive (its click is swallowed by suppressClick above), and a finger that
     moved (scroll or drag) never toggles. */
  var tapStart = null;
  function onTapDown(e) { tapStart = { x: e.clientX, y: e.clientY, moved: false, t: Date.now() }; }
  function onTapMove(e) { if (tapStart && (Math.abs(e.clientX - tapStart.x) > 10 || Math.abs(e.clientY - tapStart.y) > 10)) tapStart.moved = true; }
  function setExpanded(row, open) {
    var id = row.getAttribute("data-id"), txt = row.querySelector(".txt"), box = row.querySelector(".xaddr");
    if (open) expanded[id] = 1; else delete expanded[id];
    row.classList.toggle("expanded", open);
    if (box) { box.classList.toggle("open", open); box.setAttribute("aria-hidden", open ? "false" : "true"); }
    if (txt) {
      txt.setAttribute("aria-expanded", open ? "true" : "false");
      var v = getVisit(id), nm = (v && v.name) || t("noName");
      txt.setAttribute("aria-label", t(open ? "collapseAria" : "expandAria", { name: nm }));
    }
  }
  function findNoteBox(id) { var l = document.querySelectorAll("textarea.xnote"); for (var i = 0; i < l.length; i++) if (l[i].getAttribute("data-note-for") === id) return l[i]; return null; }
  function flashSaved(id) {
    var ta = findNoteBox(id), el = ta && ta.parentNode.querySelector(".xa-saved");
    if (el) { el.textContent = "\u2713 " + t("noteSaved"); el.classList.add("show"); clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove("show"); }, 2200); }
  }
  // Save one note box to its visit (local, same "note" field as the Client form). Returns true if something changed.
  function saveNoteBox(ta, quiet) {
    if (!ta) return false;
    var id = ta.getAttribute("data-note-for"), val = String(ta.value || "").trim();
    var list = loadVisits(), v = null;
    list.forEach(function (x) { if (x.id === id) v = x; });
    delete noteDrafts[id];
    if (!v || (v.note || "") === val) return false;
    v.note = val; v.updated = new Date().toISOString();
    storeVisits(list);
    if (editingId === id) F.note.value = val;
    // refresh the note shown on the collapsed Active row, without rebuilding the lists
    var row = ta.closest(".vrow");
    if (row && row.closest("#active-list")) {
      var sub = row.querySelector(".txt .sub"), old = sub && sub.querySelector(".note");
      if (old) { if (val) old.textContent = val; else { var prev = old.previousSibling; old.remove(); if (prev && prev.nodeType === 3) prev.remove(); if (!sub.children.length) sub.remove(); } }
      else if (val) {
        if (!sub) { sub = document.createElement("div"); sub.className = "sub"; row.querySelector(".txt").appendChild(sub); }
        else sub.insertAdjacentHTML("beforeend", " \u00b7 ");
        var sp = document.createElement("span"); sp.className = "note"; sp.textContent = val; sub.appendChild(sp);
      }
    }
    if (!quiet) { flashSaved(id); toast(t("noteSavedToast"), false, 1600); }
    return true;
  }
  function saveAllNoteBoxes(quiet) { var changed = false; document.querySelectorAll("textarea.xnote").forEach(function (ta) { if (saveNoteBox(ta, true)) changed = true; }); if (changed && !quiet) toast(t("noteSavedToast"), false, 1600); return changed; }
  function noteBoxesDirty() {
    var l = document.querySelectorAll("textarea.xnote");
    for (var i = 0; i < l.length; i++) { var v = getVisit(l[i].getAttribute("data-note-for")); if (v && String(l[i].value || "").trim() !== (v.note || "")) return true; }
    for (var k in noteDrafts) { var w = getVisit(k); if (w && String(noteDrafts[k] || "").trim() !== (w.note || "")) return true; }
    return false;
  }
  function toggleRow(row) {
    var id = row.getAttribute("data-id");
    var open = !expanded[id];
    if (!open) saveNoteBox(findNoteBox(id));           // closing the card saves its note
    else saveAllNoteBoxes(true);                       // opening another card saves any other open note
    setExpanded(row, open);
    if (open && row.closest("#active-list")) focusPin(row.getAttribute("data-id"));
  }
  function onRowClick(e) {
    if (dragging) return;
    if (e.target.closest(".handle, .rbtn, button, a, textarea, label, .xa-note")) return;
    var row = e.target.closest(".vrow"); if (!row) return;
    if (tapStart && tapStart.moved) { tapStart = null; return; }
    tapStart = null;
    toggleRow(row);
  }
  function onRowKey(e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    var txt = e.target.closest(".txt"); if (!txt || e.target !== txt) return;
    var row = txt.closest(".vrow"); if (!row) return;
    e.preventDefault(); toggleRow(row);
  }
  // Save on leaving the box, and whenever the app is hidden, closed, or left.
  document.addEventListener("focusout", function (e) { if (e.target && e.target.classList && e.target.classList.contains("xnote")) saveNoteBox(e.target); });
  document.addEventListener("input", function (e) { if (e.target && e.target.classList && e.target.classList.contains("xnote")) { var id = e.target.getAttribute("data-note-for"); noteDrafts[id] = e.target.value; } });
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") saveAllNoteBoxes(true); });
  window.addEventListener("pagehide", function () { saveAllNoteBoxes(true); });
  window.addEventListener("popstate", function () { saveAllNoteBoxes(true); });
  [$("pending-list"), activeEl].forEach(function (list) {
    list.addEventListener("pointerdown", onTapDown);
    list.addEventListener("pointermove", onTapMove);
    list.addEventListener("click", onRowClick);
    list.addEventListener("keydown", onRowKey);
  });

  /* ---------------- calling: Phone (tel:) or Google Voice ---------------- */
  function e164(p) {
    var d = phoneDigits(p);
    if (d.length === 10) return "+1" + d;
    if (d.length === 11 && d.charAt(0) === "1") return "+" + d;
    return d ? "+" + d : "";
  }
  function telUrl(p) { return "tel:" + e164(p); }
  function smsUrl(p) { return "sms:" + e164(p); }
  function voiceWebUrl(p) { return "https://voice.google.com/calls?a=nc," + encodeURIComponent(e164(p)); }
  // Best-effort Voice web fallback for texts. Google documents calls?a=nc,+number for calls,
  // but not an equivalent for a new message. itemId=t.+number opens an existing thread if
  // there is one; otherwise Voice usually just opens the Messages inbox.
  function voiceSmsWebUrl(p) { return "https://voice.google.com/messages?itemId=t." + encodeURIComponent(e164(p)); }
  // Android Chrome intent: hand tel:+1XXXXXXXXXX to the Google Voice app only; if Voice can't take it,
  // Chrome opens the fallback (Google Voice on the web with the number ready).
  function voiceIntentUrl(p) {
    return "intent:" + e164(p) + "#Intent;scheme=tel;package=" + VOICE_PKG + ";S.browser_fallback_url=" + encodeURIComponent(voiceWebUrl(p)) + ";end";
  }
  function voiceSmsIntentUrl(p) {
    return "intent:" + e164(p) + "#Intent;scheme=smsto;package=" + VOICE_PKG + ";S.browser_fallback_url=" + encodeURIComponent(voiceSmsWebUrl(p)) + ";end";
  }
  function isAndroid() { return /Android/i.test(navigator.userAgent || ""); }
  function voiceUrl(p) { return isAndroid() ? voiceIntentUrl(p) : voiceWebUrl(p); }
  // v1.8: Victor's phone still opened v1.7's https://voice.google.com/messages in Chrome.
  // The Google Voice app (checked in version 2026.12.13) only lets a browser open it for:
  //   tel: links (DIAL/VIEW, BROWSABLE)            -> why the Google Voice call button opens the app
  //   https://voice.google.com/calls and /u/*/calls (verified app link)
  //   https://voice.google.com/mobileapp/open      (verified app link, opens the app)
  // It has no filter for /messages, sms: or smsto:, so those stay in the browser.
  // Texting now uses an intent: link aimed at the Voice package for /mobileapp/open, the same intent:
  // mechanism the working call button uses, and still copies the number so it can be pasted in Voice.
  function voiceOpenAppUrl() { return "https://voice.google.com/mobileapp/open"; }
  function voiceSmsIntentUrlV18() {
    return "intent://voice.google.com/mobileapp/open#Intent;scheme=https;action=android.intent.action.VIEW;package=" + VOICE_PKG +
      ";S.browser_fallback_url=" + encodeURIComponent(voiceOpenAppUrl()) + ";end";
  }
  function voiceSmsUrl(p) { return isAndroid() ? voiceSmsIntentUrlV18() : voiceSmsWebUrl(p); }
  function copyText(txt) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(txt);
    return new Promise(function (res, rej) {
      try {
        var ta = document.createElement("textarea"); ta.value = txt; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select(); var ok = document.execCommand("copy"); ta.remove(); ok ? res() : rej(new Error("copy"));
      } catch (e) { rej(e); }
    });
  }
  var callSheet = $("call-sheet"), smsSheet = $("sms-sheet"), backdrop = $("sheet-backdrop");
  function startCall(id) {
    var v = getVisit(id); if (!v) return;
    if (!phoneDigits(v.phone)) { toast(t("noPhone"), true); return; }
    playSound("click");
    closeSheets();
    if (settings.callMethod === "phone") { location.href = telUrl(v.phone); return; }
    if (settings.callMethod === "voice") { location.href = voiceUrl(v.phone); return; }
    $("call-title").textContent = t("callWho", { name: v.name || t("noName") });
    $("call-number").textContent = v.phone;
    $("call-phone").setAttribute("href", telUrl(v.phone));
    $("call-voice").setAttribute("href", voiceUrl(v.phone));
    callSheet.classList.remove("hidden"); backdrop.classList.remove("hidden");
  }
  function startText(id) {
    var v = getVisit(id); if (!v) return;
    if (!phoneDigits(v.phone)) { toast(t("noPhone"), true); return; }
    playSound("click");
    closeSheets();
    // Always ask Messages vs Google Voice — no remembered default.
    $("sms-title").textContent = t("textWho", { name: v.name || t("noName") });
    $("sms-number").textContent = v.phone;
    $("sms-messages").setAttribute("href", smsUrl(v.phone));
    $("sms-voice").setAttribute("href", voiceSmsUrl(v.phone));
    smsSheet.classList.remove("hidden"); backdrop.classList.remove("hidden");
  }
  function closeCall() { callSheet.classList.add("hidden"); if (!smsSheet || smsSheet.classList.contains("hidden")) backdrop.classList.add("hidden"); }
  function closeSms() { smsSheet.classList.add("hidden"); if (!callSheet || callSheet.classList.contains("hidden")) backdrop.classList.add("hidden"); }
  function closeSheets() { callSheet.classList.add("hidden"); smsSheet.classList.add("hidden"); backdrop.classList.add("hidden"); }
  $("call-cancel").addEventListener("click", closeCall);
  $("sms-cancel").addEventListener("click", closeSms);
  backdrop.addEventListener("click", closeSheets);
  ["call-phone", "call-voice"].forEach(function (id) { $(id).addEventListener("click", function () { setTimeout(closeCall, 300); }); });
  ["sms-messages", "sms-voice"].forEach(function (id) { $(id).addEventListener("click", function () { setTimeout(closeSms, 300); }); });
  $("sms-voice").addEventListener("click", function () {
    if (!isAndroid()) return;
    var num = ($("sms-number").textContent || "").trim(); if (!num) return;
    // Copy synchronously inside the tap, before the browser leaves the page for Voice.
    var full = e164(num) || num, ok = false;
    try {
      var ta = document.createElement("textarea"); ta.value = full; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select(); try { ta.setSelectionRange(0, full.length); } catch (x) {}
      ok = document.execCommand("copy"); ta.remove();
    } catch (e) { ok = false; }
    if (ok) toast(t("numberCopied"), false, 4000);
    else copyText(full).then(function () { toast(t("numberCopied"), false, 4000); }, function () {});
  });

  /* ---------------- geocoding ----------------
     Pins use, in order: coordinates saved with the visit from an address suggestion, then the per-address cache.
     Otherwise the address is looked up with free Nominatim (max 1 request / second; results cached in localStorage).
     Nominatim is tried in several forms because OpenStreetMap's "city" often differs from the mailing city
     (e.g. 67 West Palm Ave is "Lake Worth" by mail but "Florida Gardens" in OSM): full address, then without the
     city, then the street without the house number (approximate pin). If Nominatim still misses, Photon is asked. */
  var geoCache = {};
  try { geoCache = JSON.parse(localStorage.getItem(GEO_KEY) || "{}") || {}; } catch (e) { geoCache = {}; }
  function dropGeoFailures() { Object.keys(geoCache).forEach(function (k) { if (geoCache[k] && geoCache[k].fail) delete geoCache[k]; }); }
  dropGeoFailures(); // misses are retried every time the app opens (and when the phone comes back online)
  function saveGeo() { try { localStorage.setItem(GEO_KEY, JSON.stringify(geoCache)); } catch (e) {} }
  function addrKey(v) { return fullAddress(v).toLowerCase(); }
  function coordsFor(v) {
    if (v.lat != null && v.lon != null && v.geoAddr === addrKey(v) && isFinite(v.lat) && isFinite(v.lon)) {
      var own = { lat: Number(v.lat), lon: Number(v.lon), approx: !!v.geoApprox };
      if (!own.approx) return own;
      var c = geoCache[addrKey(v)];
      return c && c.lat != null && !c.approx ? c : own; // an exact lookup beats an approximate suggestion
    }
    var g = geoCache[addrKey(v)];
    return g && g.lat != null ? g : null;
  }
  var geoQueue = [], geoBusy = false, lastGeoAt = 0, geoNet = {};
  function geoPending() { return geoBusy || geoQueue.length > 0; }
  function stripNum(street) { return clean(street).replace(/^\d+[A-Za-z]?(-\d+)?\s+/, ""); }
  function geoSteps(v) {
    var street = clean(v.street), city = clean(v.city), st = clean(v.state).toUpperCase() || DEFAULT_STATE, zip = clean(v.zip);
    var stZip = [st, zip].filter(Boolean).join(" "), steps = [];
    steps.push({ api: "nom", q: [street, city, stZip].filter(Boolean).join(", ") });
    if (city) steps.push({ api: "nom", q: [street, stZip].join(", ") });
    var bare = stripNum(street);
    if (bare && bare !== street) steps.push({ api: "nom", q: [bare, city, stZip].filter(Boolean).join(", "), approx: true }, { api: "nom", q: [bare, stZip].join(", "), approx: true });
    steps.push({ api: "photon", q: [street, city, stZip].filter(Boolean).join(", ") });
    return steps;
  }
  function ensureGeocode(v, urgent) {
    if (!clean(v.street)) return;
    var key = addrKey(v), g = coordsFor(v);
    if (g && !g.approx) return;
    if (geoCache[key] && !(g && g.approx && !geoCache[key].tried)) return;
    if (geoNet[key] || geoQueue.some(function (x) { return x.key === key; })) return;
    var item = { key: key, v: { street: v.street, city: v.city, state: v.state, zip: v.zip }, steps: geoSteps(v), i: 0 };
    if (urgent) geoQueue.unshift(item); else geoQueue.push(item);
    pumpGeo();
  }
  function retryGeocodes() { // app open / back online: visits without coordinates are looked up again
    geoNet = {}; dropGeoFailures();
    loadVisits().filter(function (v) { return v.status !== "archived"; }).forEach(function (v) { ensureGeocode(v, v.status === "active"); });
  }
  function nomUrl(q) { return "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=us&q=" + encodeURIComponent(q); }
  function geoRequest(step) {
    if (step.api === "nom") {
      return fetch(nomUrl(step.q), { headers: { "Accept": "application/json", "Accept-Language": "en" } }).then(function (r) {
        if (!r.ok) throw new Error("http-" + r.status); return r.json();
      }).then(function (j) {
        if (!Array.isArray(j) || !j[0] || !isFinite(parseFloat(j[0].lat))) return null;
        var num = /^\s*(\d+[A-Za-z]?)\b/.exec(step.q), hasNum = !!num && new RegExp("^" + num[1] + "\\b").test(String(j[0].display_name || ""));
        return { lat: parseFloat(j[0].lat), lon: parseFloat(j[0].lon), approx: !!step.approx || !hasNum, src: "nominatim" };
      });
    }
    return photonSearch(step.q, 8, true).then(function (list) {
      var it = item0(list); return it ? { lat: it.lat, lon: it.lon, approx: !!it.approx, src: "photon" } : null;
    });
  }
  var geoItem = null;
  function item0(list) {
    var want = geoItem && geoItem.v, zip = want ? clean(want.zip).slice(0, 5) : "", city = want ? clean(want.city).toLowerCase() : "";
    for (var i = 0; i < list.length; i++) if (zip && list[i].zip && list[i].zip.slice(0, 5) === zip) return list[i];
    for (var j = 0; j < list.length; j++) if (city && list[j].city && list[j].city.toLowerCase() === city) return list[j];
    return null; // no confident match: better no pin than a wrong one
  }
  function pumpGeo() {
    if (geoBusy || !geoQueue.length) return;
    if (navigator.onLine === false) { updateMapStatus(); return; }
    geoBusy = true;
    var wait = Math.max(0, lastGeoAt + 1100 - Date.now());
    setTimeout(function () {
      var item = geoQueue.shift(); geoItem = item;
      lastGeoAt = Date.now();
      var step = item.steps[item.i];
      geoRequest(step).then(function (res) {
        if (res) { geoCache[item.key] = { lat: res.lat, lon: res.lon, approx: !!res.approx, src: res.src, t: Date.now(), tried: 1 }; saveGeo(); }
        else if (item.i + 1 < item.steps.length) { item.i++; geoQueue.unshift(item); }
        else { geoCache[item.key] = { fail: 1, t: Date.now() }; saveGeo(); }
      }, function () { geoNet[item.key] = 1; /* network trouble: not cached, retried on next open / when online */ })
        .then(function () { geoBusy = false; geoItem = null; if (currentView === "planner") renderLists(); pumpGeo(); });
    }, wait);
  }
  window.addEventListener("online", function () { retryGeocodes(); if (currentView === "planner") renderLists(); });

  /* ---------------- address suggestions (Photon: free, no key, autocomplete is allowed) ---------------- */
  var STATES = { Alabama: "AL", Alaska: "AK", Arizona: "AZ", Arkansas: "AR", California: "CA", Colorado: "CO", Connecticut: "CT", Delaware: "DE", "District of Columbia": "DC", Florida: "FL", Georgia: "GA", Hawaii: "HI", Idaho: "ID", Illinois: "IL", Indiana: "IN", Iowa: "IA", Kansas: "KS", Kentucky: "KY", Louisiana: "LA", Maine: "ME", Maryland: "MD", Massachusetts: "MA", Michigan: "MI", Minnesota: "MN", Mississippi: "MS", Missouri: "MO", Montana: "MT", Nebraska: "NE", Nevada: "NV", "New Hampshire": "NH", "New Jersey": "NJ", "New Mexico": "NM", "New York": "NY", "North Carolina": "NC", "North Dakota": "ND", Ohio: "OH", Oklahoma: "OK", Oregon: "OR", Pennsylvania: "PA", "Rhode Island": "RI", "South Carolina": "SC", "South Dakota": "SD", Tennessee: "TN", Texas: "TX", Utah: "UT", Vermont: "VT", Virginia: "VA", Washington: "WA", "West Virginia": "WV", Wisconsin: "WI", Wyoming: "WY" };
  var PHOTON = "https://photon.komoot.io/api/";
  var BIAS = { lat: 26.82, lon: -80.14 };               // Palm Beach Gardens
  var FL_BBOX = "-87.7,24.4,-79.8,31.1";                // Florida first, then anywhere in the US
  function photonUrl(q, limit, bbox) {
    return PHOTON + "?q=" + encodeURIComponent(q) + "&limit=" + limit + "&lang=en&lat=" + BIAS.lat + "&lon=" + BIAS.lon + "&location_bias_scale=0.6" + (bbox ? "&bbox=" + FL_BBOX : "");
  }
  function parsePhoton(j, typed) {
    var out = [], seen = {}, num = /^\s*(\d+[A-Za-z]?)\b/.exec(typed || "");
    ((j && j.features) || []).forEach(function (f) {
      var p = f.properties || {}, c = f.geometry && f.geometry.coordinates;
      if (p.countrycode !== "US" || !c) return;
      var st = p.housenumber ? p.street : (p.street || (p.type === "street" ? p.name : ""));
      if (!st) return;
      var approx = !p.housenumber, line = p.housenumber ? p.housenumber + " " + st : (num ? num[1] + " " + st : st);
      var it = { street: line, city: p.city || p.locality || p.district || "", state: STATES[p.state] || "", zip: p.postcode || "", lat: c[1], lon: c[0], approx: approx };
      var k = [it.street, it.city, it.zip].join("|").toLowerCase();
      if (!seen[k]) { seen[k] = 1; out.push(it); }
    });
    return out;
  }
  function photonSearch(q, limit, forGeocode, signal) {
    function go(bbox) {
      return fetch(photonUrl(q, limit, bbox), { headers: { "Accept": "application/json" }, signal: signal }).then(function (r) {
        if (!r.ok) throw new Error("http-" + r.status); return r.json();
      }).then(function (j) { return parsePhoton(j, q); });
    }
    return go(true).then(function (l) { return l.length || forGeocode ? l : go(false); });
  }
  var sugBox = $("sugg"), sugTimer = null, sugSeq = 0, sugAbort = null, sugCache = {}, sugItems = [];
  function hideSugg() { sugSeq++; if (sugTimer) clearTimeout(sugTimer); if (sugAbort) try { sugAbort.abort(); } catch (e) {} sugBox.classList.add("hidden"); sugBox.innerHTML = ""; sugItems = []; }
  function renderSugg(list) {
    sugItems = list;
    if (!list.length) { sugBox.classList.add("hidden"); sugBox.innerHTML = ""; return; }
    sugBox.innerHTML = list.map(function (it, i) {
      var l2 = [it.city, [it.state, it.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
      return '<button type="button" class="sugg-item" data-sug="' + i + '"><span class="sn">' + escapeHtml(it.street) + '</span><span class="sa">' + escapeHtml(l2) + "</span></button>";
    }).join("") + '<p class="sugg-attr">' + escapeHtml(t("sugAttrib")) + "</p>";
    sugBox.classList.remove("hidden");
  }
  function onStreetInput() {
    var q = clean(F.street.value);
    if (sugTimer) clearTimeout(sugTimer);
    if (q.length < 3) { hideSugg(); return; }
    sugTimer = setTimeout(function () {
      if (navigator.onLine === false) { hideSugg(); return; }
      var key = q.toLowerCase();
      if (sugCache[key]) { renderSugg(sugCache[key]); return; }
      var seq = ++sugSeq; if (sugAbort) try { sugAbort.abort(); } catch (e) {}
      sugAbort = window.AbortController ? new AbortController() : null;
      photonSearch(q, 8, false, sugAbort && sugAbort.signal).then(function (list) {
        if (seq !== sugSeq) return;
        list = list.slice(0, 5); sugCache[key] = list; renderSugg(list);
      }, function () { if (seq === sugSeq) { sugBox.classList.add("hidden"); sugBox.innerHTML = ""; } }); // offline / blocked: manual typing keeps working
    }, 300);
  }
  F.street.addEventListener("input", onStreetInput);
  F.street.addEventListener("blur", function () { setTimeout(function () { if (document.activeElement !== F.street) { sugBox.classList.add("hidden"); } }, 350); });
  F.street.addEventListener("focus", function () { if (sugItems.length && clean(F.street.value).length >= 3) sugBox.classList.remove("hidden"); });
  sugBox.addEventListener("click", function (e) {
    var b = e.target.closest("[data-sug]"); if (!b) return;
    var it = sugItems[Number(b.dataset.sug)]; if (!it) return;
    F.street.value = it.street; F.city.value = it.city; F.zip.value = it.zip;
    if (it.state) F.state.value = it.state;
    var c = formRecord();
    pickedGeo = { lat: it.lat, lon: it.lon, approx: !!it.approx, addr: addrKey(c) };
    hideSugg(); renderContactWarn();
    toast(it.approx ? t("approxPin") : t("picked", { name: it.street }));
  });

  /* ---------------- map (Leaflet + OpenStreetMap tiles) ---------------- */
  var map = null, pinLayer = null, markersById = {}, lastFitSig = "", tileErrors = 0;
  function ensureMap() {
    if (!window.L || currentView !== "planner") return;
    if (!map) {
      map = L.map("map", { zoomControl: true, tap: true, scrollWheelZoom: true }).setView(HOME_VIEW, 10);
      var tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
      }).addTo(map);
      tiles.on("tileerror", function () { tileErrors++; updateMapStatus(); });
      tiles.on("tileload", function () { if (tileErrors) { tileErrors = 0; updateMapStatus(); } });
      pinLayer = L.layerGroup().addTo(map);
    }
    map.invalidateSize();
    updateMap(true);
  }
  function updateMap(force) {
    if (!map) { updateMapStatus(); return; }
    var act = byStatus(loadVisits(), "active");
    pinLayer.clearLayers(); markersById = {};
    var pts = [], sig = [];
    act.forEach(function (v, i) {
      var g = coordsFor(v);
      if (!clean(v.street) || !g) return;
      var icon = L.divIcon({ className: "", html: '<div class="pin"><span>' + (i + 1) + "</span></div>", iconSize: [30, 30], iconAnchor: [15, 30], popupAnchor: [0, -28] });
      markersById[v.id] = L.marker([g.lat, g.lon], { icon: icon, title: v.name }).bindPopup("<b>" + escapeHtml(i + 1 + ". " + v.name) + "</b><br>" + escapeHtml(fullAddress(v))).addTo(pinLayer);
      pts.push([g.lat, g.lon]); sig.push(g.lat.toFixed(5) + "," + g.lon.toFixed(5));
    });
    var s = sig.slice().sort().join("|");
    if (force || s !== lastFitSig) {
      lastFitSig = s;
      if (!pts.length) map.setView(HOME_VIEW, 10);
      else if (pts.length === 1) map.setView(pts[0], 14);
      else if (pts.length > 1) map.fitBounds(pts, { padding: [36, 36], maxZoom: 15 });
    }
    updateMapStatus(act, pts.length);
  }
  // Center the map on one visit's pin and open its label. scroll = also bring the map into view.
  function focusPin(id) {
    var m = markersById[id]; if (!map || !m) return;
    var ll = m.getLatLng();
    map.setView(ll, Math.max(map.getZoom(), 16), { animate: true });
    m.openPopup();
  }
  function updateMapStatus(act, placed) {
    var el = $("map-status"); if (!el) return;
    act = act || byStatus(loadVisits(), "active");
    if (placed == null) placed = act.filter(function (v) { return clean(v.street) && coordsFor(v); }).length;
    var msg = "", warn = false;
    if (navigator.onLine === false || tileErrors > 3) { msg = t("mapOffline"); warn = true; }
    else if (!act.length) msg = t("mapEmpty");
    else {
      msg = t("mapCount", { n: placed, total: act.length });
      var missing = act.filter(function (v) { var gs = geoState(v); return gs === "fail" || gs === "nostreet" || (gs === "finding" && !geoPending()); }).length;
      if (missing) { msg += t("mapMissing", { m: missing }); warn = true; }
      if (geoPending()) msg += " " + t("mapFinding");
    }
    el.textContent = msg; el.className = "hint" + (warn ? " warn" : "");
  }

  /* ---------------- Create Route (Google Maps directions links) ---------------- */
  function routeStops() {
    var act = byStatus(loadVisits(), "active"), stops = [], skipped = 0;
    act.forEach(function (v) { var a = fullAddress(v); if (clean(v.street) && a) stops.push(a); else skipped++; });
    return { stops: stops, skipped: skipped };
  }
  // No origin = Google Maps starts from the phone's current location. Up to 9 waypoints + 1 destination per link;
  // longer days are split, and each later link starts at the previous link's last stop.
  function buildRouteLinks(stops) {
    var links = [], i = 0, origin = null, originIdx = 0;
    while (i < stops.length) {
      var chunk = stops.slice(i, i + MAX_WAYPOINTS + 1);
      var dest = chunk[chunk.length - 1], wps = chunk.slice(0, -1);
      var u = "https://www.google.com/maps/dir/?api=1";
      if (origin) u += "&origin=" + encodeURIComponent(origin);
      u += "&destination=" + encodeURIComponent(dest);
      if (wps.length) u += "&waypoints=" + wps.map(encodeURIComponent).join("%7C");
      u += "&travelmode=driving";
      links.push({ url: u, a: i + 1, b: i + chunk.length, from: origin ? originIdx : 0 });
      origin = dest; originIdx = i + chunk.length; i += chunk.length;
    }
    return links;
  }
  function clearRouteLinks() { var b = $("route-links"); b.innerHTML = ""; b.classList.add("hidden"); }
  // "View Archive" under Create Route: opens the same Archive screen as the home screen.
  // It pushes a history entry, so the phone's Back button returns to the Route Planner.
  $("view-archive-btn").addEventListener("click", function () { showView("archive"); });
  $("route-btn").addEventListener("click", function () {
    var r = routeStops(), box = $("route-links");
    if (!r.stops.length) { toast(t("routeNone"), true); clearRouteLinks(); return; }
    var links = buildRouteLinks(r.stops), h = "";
    if (links.length > 1) h += '<p class="hint warn">' + escapeHtml(t("routeSplit", { n: r.stops.length, k: links.length })) + "</p>";
    links.forEach(function (l, i) {
      var title = links.length === 1 ? t("routeOne") : t("routeN", { i: i + 1, total: links.length });
      var d = links.length === 1 ? t("routeOneD", { n: r.stops.length }) : (i === 0 ? t("routeFirstD", { a: l.a, b: l.b }) : t("routeNextD", { from: l.from, a: l.a, b: l.b }));
      h += '<a class="rl" href="' + escapeHtml(l.url) + '" target="_blank" rel="noopener" data-route="' + i + '"><b>' + escapeHtml(title) + "</b><span>" + escapeHtml(d) + "</span></a>";
    });
    if (r.skipped) h += '<p class="hint warn">' + escapeHtml(t("routeSkipped", { n: r.skipped })) + "</p>";
    box.innerHTML = h; box.classList.remove("hidden");
    if (links.length === 1 && !window.__rtNoOpen) window.open(links[0].url, "_blank", "noopener");
  });

  /* ---------------- client list (Google Sheet via Apps Script) — same protocol as Estimates v1.4 ---------------- */
  function sheetConfigured() { return !!(conn.url && conn.key); }
  function loadCache() { try { var c = JSON.parse(localStorage.getItem(CLIENTS_KEY) || "null"); return c && Array.isArray(c.clients) ? c : null; } catch (e) { return null; } }
  function saveCache(clients) { try { localStorage.setItem(CLIENTS_KEY, JSON.stringify({ saved: new Date().toISOString(), clients: clients })); } catch (e) {} }
  var sheetInFlight = 0;
  function sheetCall(params) {
    var u;
    try { u = new URL(conn.url.trim()); } catch (e) { return Promise.reject(new Error("bad-url")); }
    Object.keys(params).forEach(function (k) { u.searchParams.set(k, params[k]); });
    u.searchParams.set("key", conn.key.trim());
    sheetInFlight++;
    return fetch(u.toString(), { method: "GET", redirect: "follow", cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("http-" + r.status);
      return r.json();
    }).then(function (j) {
      if (!j || j.ok !== true) throw new Error(j && j.error === "unauthorized" ? "unauthorized" : (j && j.error) || "bad-response");
      return j;
    }).then(function (j) { sheetInFlight = Math.max(0, sheetInFlight - 1); return j; }, function (err) { sheetInFlight = Math.max(0, sheetInFlight - 1); throw err; });
  }
  function fetchClients() {
    return sheetCall({ action: "list" }).then(function (j) { var list = Array.isArray(j.clients) ? j.clients : []; saveCache(list); pickList = list; return list; });
  }
  function sheetUpsert(client) { return sheetCall({ action: "upsert", client: JSON.stringify(client) }); }

  function findCachedRow(id) {
    var c = loadCache(); if (!c || !id) return null;
    for (var i = 0; i < c.clients.length; i++) if (c.clients[i].id === id) return c.clients[i];
    return null;
  }
  function setSyncStatus(msg, kind) { var el = $("sheet-sync"); el.textContent = msg || ""; el.className = "hint" + (kind ? " " + kind : ""); }
  function normKey(name, street) {
    return String(name || "").trim().toLowerCase().replace(/\s+/g, " ") + "\t" + String(street || "").trim().toLowerCase().replace(/\s+/g, " ");
  }
  function findClientMatch(list, name, street) {
    if (!list) return null;
    var key = normKey(name, street);
    for (var i = 0; i < list.length; i++) if (normKey(list[i].name, list[i].street) === key) return list[i];
    return null;
  }
  function loadQueue() { try { var q = JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]"); return Array.isArray(q) ? q : []; } catch (e) { return []; } }
  function storeQueue(q) { try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); } catch (e) {} }
  function queueWrite(visitId, client) {
    var q = loadQueue().filter(function (x) { return x.visitId !== visitId; });
    q.push({ visitId: visitId, client: client, queued: new Date().toISOString() });
    storeQueue(q);
  }
  function patchSavedVisit(visitId, fields) {
    var list = loadVisits(), changed = false;
    list.forEach(function (x) { if (x.id !== visitId) return; Object.keys(fields).forEach(function (k) { x[k] = fields[k]; }); changed = true; });
    if (changed) storeVisits(list);
    if (editingId === visitId && fields.clientId) { pickedClient = pickedClient || { id: fields.clientId, name: F.client.value.trim() }; pickedClient.id = fields.clientId; }
  }
  function patchClientCache(row) {
    if (!row || !row.id) return;
    var c = loadCache(), list = c ? c.clients.slice() : [], i = -1;
    list.forEach(function (x, n) { if (x.id === row.id) i = n; });
    var next = i >= 0 ? Object.assign({}, list[i]) : { phone: "", email: "", city: "", state: "", zip: "", street: "" };
    Object.keys(row).forEach(function (k) { if (row[k] || i < 0) next[k] = row[k]; }); // never blank a cached value either
    if (i >= 0) list[i] = next; else list.push(next);
    saveCache(list); pickList = list;
  }
  // Only changed, non-empty fields for a known client; every entered field for a new one. Always updatedBy = Route.
  // loose = the row was found by the name + street duplicate guard: differences in case or spacing only
  // don't count as changes, so a hand-typed "ROSA  MENDEZ" never overwrites the sheet's "Rosa Mendez".
  function looseEq(a, b) { return String(a || "").trim().toLowerCase().replace(/\s+/g, " ") === String(b || "").trim().toLowerCase().replace(/\s+/g, " "); }
  function buildSheetClient(rec, clientId, baseline, loose) {
    var payload = {}, current = contactSnapshot(rec), fields = ["name", "street", "city", "state", "zip", "phone", "email"];
    if (clientId) {
      payload.id = clientId;
      var base = contactSnapshot(baseline || {});
      fields.forEach(function (k) { if (current[k] && current[k] !== base[k] && !(loose && looseEq(current[k], base[k]))) payload[k] = current[k]; });
    } else {
      payload.addedBy = APP_NAME;
      fields.forEach(function (k) { if (current[k]) payload[k] = current[k]; });
    }
    payload.updatedBy = APP_NAME;
    return payload;
  }
  function resolveClient(rec) {
    function pack(id, row) { return { id: id || "", row: row || null }; }
    if (rec.clientId) {
      return fetchClients().then(function (list) {
        var row = null; list.forEach(function (c) { if (c.id === rec.clientId) row = c; });
        return pack(rec.clientId, row || findCachedRow(rec.clientId));
      }, function () { return pack(rec.clientId, findCachedRow(rec.clientId)); });
    }
    var cache = loadCache(), fromCache = findClientMatch(cache && cache.clients, rec.name, rec.street);
    return fetchClients().then(function (list) {
      var row = findClientMatch(list, rec.name, rec.street) || fromCache;
      return pack(row && row.id, row);
    }, function () { return pack(fromCache && fromCache.id, fromCache); });
  }
  function applySheetResult(visitId, rec, result, payload) {
    var id = (result && result.id) || payload.id || rec.clientId || "";
    var snap = contactSnapshot(rec);
    patchSavedVisit(visitId, id ? { clientId: id, sheetSnapshot: snap } : { sheetSnapshot: snap });
    if (editingId === visitId) sheetBaseline = snap;
    var row = { id: id }; ["name", "street", "city", "state", "zip", "phone", "email"].forEach(function (k) { row[k] = snap[k]; });
    patchClientCache(row);
    fetchClients().catch(function () {});
    setSyncStatus(t("savedSheet"));
  }
  function failStatus(err) {
    if (err && err.message === "unauthorized") setSyncStatus(t("syncBadKey"), "bad");
    else setSyncStatus(t("willSync"), "warn");
  }
  function syncVisitToSheet(rec) {
    if (!sheetConfigured()) { setSyncStatus(""); return Promise.resolve(); }
    setSyncStatus(t("syncPending"));
    return resolveClient(rec).then(function (resolved) {
      var id = (resolved && resolved.id) || "";
      if (!rec.clientId && resolved && resolved.row) { // duplicate-guard match: adopt the sheet's spelling locally
        var fix = {};
        ["name", "street", "city", "state", "zip"].forEach(function (k) { var a = rec[k], b = resolved.row[k]; if (a && b && a !== b && looseEq(a, b)) fix[k] = String(b); });
        if (Object.keys(fix).length) { patchSavedVisit(rec.id, fix); Object.keys(fix).forEach(function (k) { rec[k] = fix[k]; }); if (currentView === "planner") renderLists(); }
      }
      var baseline = (resolved && resolved.row) ? contactSnapshot(resolved.row) : (rec.sheetSnapshot || null);
      var payload = buildSheetClient(rec, id, baseline, !rec.clientId);
      if (id && Object.keys(payload).length <= 2) { applySheetResult(rec.id, rec, { id: id }, payload); return; } // nothing changed
      return sheetUpsert(payload).then(function (result) { applySheetResult(rec.id, rec, result, payload); },
        function (err) { queueWrite(rec.id, payload); failStatus(err); });
    }, function (err) {
      queueWrite(rec.id, buildSheetClient(rec, rec.clientId || "", rec.sheetSnapshot || null)); failStatus(err);
    });
  }
  var flushing = false;
  function flushSheetQueue() {
    if (flushing || !sheetConfigured()) return Promise.resolve();
    var q = loadQueue(); if (!q.length) return Promise.resolve();
    flushing = true;
    return new Promise(function (done) {
      var run = function (i) {
        if (i >= q.length) { flushing = false; if (!loadQueue().length) setSyncStatus(t("savedSheet")); done(); return; }
        var item = q[i];
        // A queued "create" may already exist now (added by another app meanwhile): run the duplicate guard again.
        var pre = item.client.id ? Promise.resolve(item.client) : fetchClients().then(function (list) {
          var m = findClientMatch(list, item.client.name, item.client.street);
          return m ? buildSheetClient(item.client, m.id, contactSnapshot(m), true) : item.client;
        }, function () { return item.client; });
        pre.then(function (payload) { return sheetUpsert(payload).then(function (result) { return { result: result, payload: payload }; }); }).then(function (r) {
          var rec = getVisit(item.visitId) || { id: item.visitId, name: item.client.name || "", street: item.client.street || "" };
          applySheetResult(item.visitId, rec, r.result, r.payload);
          storeQueue(loadQueue().filter(function (x) { return x.visitId !== item.visitId || x.queued !== item.queued; }));
          run(i + 1);
        }, function (err) { flushing = false; failStatus(err); done(); });
      };
      run(0);
    });
  }

  /* ---------------- Pick client from list (newest first) ---------------- */
  var pickList = [];
  function whenText(iso) {
    var d = new Date(iso); if (isNaN(d)) return "";
    return d.toLocaleString(settings.lang === "es" ? "es-US" : "en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }
  function closePicker() { $("pick-panel").classList.add("hidden"); }
  function norm(s) { return String(s || "").toLowerCase(); }
  function newestFirst(list) { return (list || []).slice().reverse(); }
  function renderPickList() {
    var q = norm($("pick-search").value).trim();
    var items = newestFirst(pickList).filter(function (c) {
      if (!q) return true;
      return norm(c.name).indexOf(q) >= 0 || norm(c.street).indexOf(q) >= 0 || norm(c.city).indexOf(q) >= 0;
    });
    var box = $("pick-list");
    if (!items.length) { box.innerHTML = '<p class="empty">' + escapeHtml(pickList.length ? t("pickNone") : t("pickEmpty")) + "</p>"; return; }
    box.innerHTML = items.map(function (c) {
      var line2 = [c.street, cityLine(c)].filter(Boolean).join(" · ");
      return '<button type="button" class="pick-item" data-pick="' + escapeHtml(c.id) + '"><span class="pn">' + escapeHtml(c.name) + '</span><span class="pa">' + escapeHtml(line2) + "</span></button>";
    }).join("");
  }
  function openPicker() {
    var panel = $("pick-panel"), status = $("pick-status");
    panel.classList.remove("hidden");
    $("pick-search").value = "";
    if (!sheetConfigured()) {
      $("pick-search").classList.add("hidden");
      status.className = "hint warn"; status.textContent = t("pickNeedSetup");
      $("pick-list").innerHTML = '<button type="button" class="ghost small" id="pick-settings">' + escapeHtml(t("goSettings")) + "</button>";
      return;
    }
    $("pick-search").classList.remove("hidden");
    var cache = loadCache();
    pickList = cache ? cache.clients : [];
    renderPickList();
    status.className = "hint"; status.textContent = t("pickLoading");
    fetchClients().then(function (list) {
      status.className = "hint"; status.textContent = t("pickFresh", { n: list.length }); renderPickList();
    }, function (err) {
      var c = loadCache();
      if (err && err.message === "unauthorized") { status.className = "hint bad"; status.textContent = t("testBadKey"); }
      else if (c) { status.className = "hint warn"; status.textContent = t("pickCached", { n: c.clients.length, when: whenText(c.saved) }); }
      else { status.className = "hint bad"; status.textContent = t("pickFailNoCache"); }
    });
  }
  $("pick-btn").addEventListener("click", function () { if ($("pick-panel").classList.contains("hidden")) openPicker(); else closePicker(); });
  $("pick-close").addEventListener("click", closePicker);
  $("pick-search").addEventListener("input", renderPickList);
  $("pick-panel").addEventListener("click", function (e) {
    if (e.target.closest("#pick-settings")) { closePicker(); showView("settings"); return; }
    var b = e.target.closest("[data-pick]"); if (!b) return;
    var c = pickList.filter(function (x) { return x.id === b.dataset.pick; })[0]; if (!c) return;
    pickedClient = { id: c.id, name: c.name };
    sheetBaseline = contactSnapshot(c);
    fillContact(c);
    closePicker(); toast(t("picked", { name: c.name }));
  });

  /* ---------------- Settings ---------------- */
  $("sheet-url").addEventListener("input", function () { conn.url = this.value.trim(); writeSharedConnection(); });
  $("sheet-key").addEventListener("input", function () { conn.key = this.value.trim(); writeSharedConnection(); });
  $("sheet-test").addEventListener("click", function () {
    var st = $("sheet-status");
    conn.url = $("sheet-url").value.trim(); conn.key = $("sheet-key").value.trim(); writeSharedConnection();
    if (!sheetConfigured()) { st.className = "hint warn"; st.textContent = t("testNeed"); return; }
    st.className = "hint"; st.textContent = t("testing");
    sheetCall({ action: "ping" }).then(function () {
      st.className = "hint"; st.textContent = t("testOkNoList");
      fetchClients().then(function (list) { st.textContent = t("testOk", { n: list.length }); }, function () {});
      flushSheetQueue();
    }, function (err) { st.className = "hint bad"; st.textContent = err && err.message === "unauthorized" ? t("testBadKey") : t("testFail"); });
  });
  function renderSettings() {
    document.querySelectorAll("[data-setting]").forEach(function (b) {
      var on = settings[b.dataset.setting] === b.dataset.value;
      b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    var l = loadVisits();
    $("backup-count").textContent = t("backupCount", { p: byStatus(l, "pending").length, a: byStatus(l, "active").length, r: byStatus(l, "archived").length });
    readSharedConnection();
    if (document.activeElement !== $("sheet-url")) $("sheet-url").value = conn.url || "";
    if (document.activeElement !== $("sheet-key")) $("sheet-key").value = conn.key || "";
    $("version-label").textContent = "Routes · " + APP_VERSION;
  }
  $("view-settings").addEventListener("click", function (e) {
    var b = e.target.closest("[data-setting]"); if (!b) return;
    settings[b.dataset.setting] = b.dataset.value; saveSettings();
    if (b.dataset.setting === "theme") applyTheme();
    if (b.dataset.setting === "lang") applyLanguage();
    if (b.dataset.setting === "sound") updateMuteUi();
    renderSettings();
  });

  /* ---------------- Backup / restore (visits only; never the connection) ---------------- */
  function backupName() {
    var d = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; };
    return "artistry-route-backup-" + d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + ".json";
  }
  function backupJson() {
    var visits = loadVisits().map(function (v) { var c = Object.assign({}, v); delete c.key; delete c.sheetKey; return c; });
    return JSON.stringify({ app: "artistry-route", version: APP_VERSION, exported: new Date().toISOString(), visits: visits }, null, 2);
  }
  function downloadBlob(blob, name) {
    var url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 8000);
  }
  $("backup-btn").addEventListener("click", function () {
    if (!loadVisits().length) { toast(t("backupNone"), true); return; }
    var name = backupName(), blob = new Blob([backupJson()], { type: "application/json" }), files = null;
    try { files = [new File([blob], name, { type: "application/json" })]; } catch (e) {}
    var canShare = false; try { canShare = !!(files && navigator.share && navigator.canShare && navigator.canShare({ files: files })); } catch (e) {}
    if (canShare) {
      navigator.share({ files: files, title: name }).then(function () { toast(t("backupDone")); }, function (err) {
        if (err && err.name === "AbortError") return; downloadBlob(blob, name); toast(t("backupDone"));
      });
    } else { downloadBlob(blob, name); toast(t("backupDone")); }
  });
  $("restore-btn").addEventListener("click", function () { $("restore-file").value = ""; $("restore-file").click(); });
  $("restore-file").addEventListener("change", function () {
    var file = this.files && this.files[0]; if (!file) return;
    var r = new FileReader();
    r.onload = function () {
      var data; try { data = JSON.parse(r.result); } catch (e) { toast(t("restoreBad"), true); return; }
      var incoming = data && data.app === "artistry-route" && Array.isArray(data.visits) ? data.visits : null;
      if (!incoming) { toast(t("restoreBad"), true); return; }
      var list = loadVisits(), byId = {}, order = [];
      list.forEach(function (x) { byId[x.id] = x; order.push(x.id); });
      var n = 0;
      incoming.forEach(function (x) {
        if (!x || !x.id || ["pending", "active", "archived"].indexOf(x.status) < 0) return;
        var have = byId[x.id];
        if (!have || String(x.updated || "") >= String(have.updated || "")) { if (!have) order.push(x.id); byId[x.id] = x; n++; }
      });
      storeVisits(order.map(function (id) { return byId[id]; }));
      renderSettings(); toast(t("restoreDone", { n: n }));
    };
    r.readAsText(file);
  });

  /* ---------------- Archive screen ---------------- */
  function renderArchive() {
    var q = norm($("arch-search").value).trim();
    var all = byStatus(loadVisits(), "archived");
    all.sort(function (a, b) { return String(b.archivedAt || b.visited || "").localeCompare(String(a.archivedAt || a.visited || "")); });
    var items = all.filter(function (v) { return !q || norm(v.name).indexOf(q) >= 0 || norm(fullAddress(v)).indexOf(q) >= 0 || norm(v.note).indexOf(q) >= 0; });
    var box = $("archive-list");
    if (!items.length) { box.innerHTML = '<p class="empty">' + escapeHtml(all.length ? t("archNone") : t("archEmpty")) + "</p>"; return; }
    box.innerHTML = items.map(function (v) {
      return '<div class="arow"><div class="x"><div class="n">' + escapeHtml(v.name || t("noName")) + '</div><div class="a">' + escapeHtml(fullAddress(v)) + "</div>" +
        '<div class="v">' + escapeHtml(t("visitedOn", { date: niceDate(v.visited) })) + "</div>" +
        (v.note ? '<div class="note">' + escapeHtml(v.note) + "</div>" : "") +
        '</div><button type="button" class="ghost restore" data-restore="' + escapeHtml(v.id) + '">' + escapeHtml(t("restore")) + "</button></div>";
    }).join("");
  }
  $("arch-search").addEventListener("input", renderArchive);
  $("archive-list").addEventListener("click", function (e) {
    var b = e.target.closest("[data-restore]"); if (!b) return;
    var v = moveVisit(b.dataset.restore, "pending"); if (!v) return;
    renderArchive(); toast(t("restored", { name: v.name }));
  });

  /* ---------------- theme / language / boot ---------------- */
  function applyTheme() {
    var light = settings.theme === "light";
    document.body.classList.toggle("light", light);
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", light ? "#355e3b" : "#000000");
  }
  function applyLanguage() {
    document.documentElement.lang = settings.lang;
    document.querySelectorAll("[data-i18n]").forEach(function (el) { el.textContent = t(el.getAttribute("data-i18n")); });
    document.querySelectorAll("[data-i18n-ph]").forEach(function (el) { el.setAttribute("placeholder", t(el.getAttribute("data-i18n-ph"))); });
    document.querySelectorAll("[data-i18n-aria]").forEach(function (el) { el.setAttribute("aria-label", t(el.getAttribute("data-i18n-aria"))); });
    var ub = document.getElementById("as-update-bar");
    if (ub) { ub.textContent = t("updateReady"); ub.setAttribute("aria-label", t("updateReady")); }
    updateMuteUi(); renderEditing(); renderContactWarn(); renderLists();
    if (currentView === "archive") renderArchive();
  }

  $("start-version").textContent = APP_VERSION;
  applyTheme(); resetForm(); applyLanguage(); updateMuteUi();
  window.addEventListener("online", function () { flushSheetQueue(); });
  setTimeout(flushSheetQueue, 1600);
  setTimeout(retryGeocodes, 2200);

  function hasUnsavedWork() {
    if (editingId || pickedClient) return true;
    if (F.client.value.trim() || F.street.value.trim() || F.city.value.trim() || F.zip.value.trim() || F.phone.value.trim() || F.email.value.trim() || F.note.value.trim()) return true;
    if (String(F.state.value || "").trim() && String(F.state.value).trim().toUpperCase() !== DEFAULT_STATE) return true;
    if (dragging) return true;
    if (noteBoxesDirty()) return true;
    if (menuEl && !menuEl.classList.contains("hidden")) return true;
    var callSheet = $("call-sheet");
    if (callSheet && !callSheet.classList.contains("hidden")) return true;
    var smsSheetEl = $("sms-sheet");
    if (smsSheetEl && !smsSheetEl.classList.contains("hidden")) return true;
    var pick = $("pick-panel");
    if (pick && !pick.classList.contains("hidden")) return true;
    if (sugBox && !sugBox.classList.contains("hidden")) return true;
    if (sheetInFlight > 0) return true;
    return false;
  }
  function showUpdateBar() {
    if (document.getElementById("as-update-bar")) return;
    var bar = document.createElement("button");
    bar.id = "as-update-bar";
    bar.type = "button";
    bar.textContent = t("updateReady");
    bar.setAttribute("aria-label", t("updateReady"));
    bar.addEventListener("click", function () { window.location.reload(); });
    document.body.appendChild(bar);
    document.body.classList.add("has-update-bar");
  }
  if ("serviceWorker" in navigator && location.protocol !== "file:" && !window.__rtNoSW) {
    var hadController = !!navigator.serviceWorker.controller;
    var reloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (reloading) return;
      if (!hadController) {
        hadController = true; // first install — stay on this page
        return;
      }
      if (hasUnsavedWork()) {
        showUpdateBar();
        return;
      }
      reloading = true;
      window.location.reload();
    });
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js").then(function (reg) {
        function checkForUpdate() {
          try { reg.update(); } catch (e) {}
        }
        checkForUpdate();
        document.addEventListener("visibilitychange", function () {
          if (document.visibilityState === "visible") checkForUpdate();
        });
      }).catch(function () {});
    });
  }
  // test hooks (no secrets exposed beyond what's already on this device)

  /* ---------------- v1.9: Archive All + cloud visits ---------------- */
  function archiveAll(status) {
    saveAllNoteBoxes(true);
    var n = byStatus(loadVisits(), status).length;
    var act = status === "active";
    if (!n) { toast(t(act ? "archiveAllNoneActive" : "archiveAllNonePending"), true); return 0; }
    if (!window.confirm(t(act ? "confirmArchiveAllActive" : "confirmArchiveAllPending", { n: n }))) return 0;
    saveAllNoteBoxes(true);
    var list = loadVisits(), now = new Date().toISOString(), today = todayNY(), moved = [], rest = [];
    list.forEach(function (v) {
      if (v.status === status) { v.status = "archived"; v.visited = today; v.archivedAt = now; v.updated = now; moved.push(v); }
      else rest.push(v);
    });
    storeVisits(rest.concat(moved));
    clearRouteLinks();
    playSound("coin");
    renderLists();
    toast(t(act ? "archivedAllActive" : "archivedAllPending", { n: moved.length }));
    return moved.length;
  }
  function updateArchiveAllButtons() {
    var list = loadVisits();
    [["archive-all-active", "active"], ["archive-all-pending", "pending"]].forEach(function (p) {
      var b = $(p[0]); if (b) b.disabled = byStatus(list, p[1]).length === 0;
    });
  }
  $("archive-all-active").addEventListener("click", function () { archiveAll("active"); });
  $("archive-all-pending").addEventListener("click", function () { archiveAll("pending"); });

  function cloudStatus(msg, kind) { var el = $("cloud-status"); if (!el) return; el.textContent = msg || ""; el.className = "hint" + (kind ? " " + kind : ""); }
  function cloudErrorMessage(err) {
    var m = err && err.message || "";
    if (m === "unauthorized") return t("cloudBadKey");
    if (m === "unknown action") return t("cloudNeedsUpdate");
    if (m === "not-configured" || m === "bad-url") return t("cloudNeedSetup");
    if (/^http-/.test(m) || m === "bad-response") return t("cloudError");
    return t("cloudOffline");
  }
  function cloudUrl() {
    if (!sheetConfigured()) throw new Error("not-configured");
    try { return new URL(conn.url.trim()); } catch (e) { throw new Error("bad-url"); }
  }
  function cloudJson(r) {
    if (!r.ok) throw new Error("http-" + r.status);
    return r.text().then(function (txt) {
      var j; try { j = JSON.parse(txt); } catch (e) { throw new Error("bad-response"); }
      if (!j || j.ok !== true) throw new Error(j && j.error ? String(j.error) : "bad-response");
      return j;
    });
  }
  function cloudVisitsForSave() {
    return loadVisits().filter(function (v) { return v && ["pending", "active", "archived"].indexOf(v.status) >= 0; }).map(function (v) {
      var c = Object.assign({}, v); delete c.key; delete c.sheetKey; return c;
    });
  }
  var cloudBusy = false;
  function setCloudBusy(on) {
    cloudBusy = on;
    ["cloud-save-btn", "cloud-load-btn", "go-sync"].forEach(function (id) { var b = $(id); if (b) b.disabled = on; });
  }
  function saveToCloud() {
    if (cloudBusy) return Promise.resolve(false);
    saveAllNoteBoxes(true);
    var u;
    try { u = cloudUrl(); } catch (e) { var m0 = cloudErrorMessage(e); cloudStatus(m0, "warn"); toast(m0, true, 4500); return Promise.resolve(false); }
    var visits = cloudVisitsForSave();
    var body = JSON.stringify({ action: "saveRouteVisits", key: conn.key.trim(), savedBy: APP_NAME, savedAt: new Date().toISOString(), visits: visits });
    setCloudBusy(true); cloudStatus(t("cloudSaving"));
    return fetch(u.toString(), { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: body, redirect: "follow", cache: "no-store" })
      .then(cloudJson)
      .then(function (j) {
        var c = j.counts || {};
        var p = c.pending != null ? c.pending : visits.filter(function (v) { return v.status === "pending"; }).length;
        var a = c.active != null ? c.active : visits.filter(function (v) { return v.status === "active"; }).length;
        var r = c.archived != null ? c.archived : visits.filter(function (v) { return v.status === "archived"; }).length;
        var msg = t("cloudSaved", { p: p, a: a, r: r });
        cloudStatus(msg); toast(msg, false, 4000); playSound("coin");
        return true;
      }, function (err) { var m = cloudErrorMessage(err); cloudStatus(m, "warn"); toast(m, true, 5000); return false; })
      .then(function (ok) { setCloudBusy(false); return ok; });
  }
  function cloudWhen(iso) {
    var d = iso ? new Date(iso) : null;
    if (!d || isNaN(d.getTime())) return t("cloudUnknownTime");
    try {
      return d.toLocaleString(settings.lang === "es" ? "es-US" : "en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) + " ET";
    } catch (e) { return d.toISOString(); }
  }
  function applyCloudVisits(cloud) {
    saveAllNoteBoxes(true);
    var local = loadVisits();
    var archived = local.filter(function (v) { return v.status === "archived"; });
    var taken = {}; archived.forEach(function (v) { taken[v.id] = 1; });
    var pend = [], act = [];
    cloud.forEach(function (v) {
      if (!v || typeof v !== "object") return;
      var c = Object.assign({}, v); delete c.key; delete c.sheetKey;
      if (!c.id || taken[c.id]) c.id = newId();
      taken[c.id] = 1;
      if (c.status === "pending") pend.push(c); else if (c.status === "active") act.push(c);
    });
    storeVisits(pend.concat(act, archived));
    clearRouteLinks();
    renderLists();
    return { p: pend.length, a: act.length };
  }
  // Pull Pending + Active only. fromStart: open the Route Planner after a successful load.
  function loadCloudVisits(fromStart) {
    if (cloudBusy) return Promise.resolve(false);
    saveAllNoteBoxes(true);
    var u;
    try { u = cloudUrl(); } catch (e) { var m0 = cloudErrorMessage(e); if (!fromStart) cloudStatus(m0, "warn"); toast(m0, true, 4500); return Promise.resolve(false); }
    u.searchParams.set("action", "loadRouteVisits");
    u.searchParams.set("key", conn.key.trim());
    setCloudBusy(true); if (!fromStart) cloudStatus(t("cloudLoading")); else toast(t("cloudLoading"), false, 2000);
    return fetch(u.toString(), { method: "GET", redirect: "follow", cache: "no-store" })
      .then(cloudJson)
      .then(function (j) {
        setCloudBusy(false);
        var visits = Array.isArray(j.visits) ? j.visits : [];
        var p = visits.filter(function (v) { return v && v.status === "pending"; }).length;
        var a = visits.filter(function (v) { return v && v.status === "active"; }).length;
        if (!p && !a) { var none = t("cloudNothing"); if (!fromStart) cloudStatus(none); toast(none, true, 4500); return false; }
        if (!window.confirm(t("confirmLoadCloud", { p: p, a: a, when: cloudWhen(j.savedAt) }))) { if (!fromStart) cloudStatus(""); return false; }
        var n = applyCloudVisits(visits);
        if (fromStart) enterFromStart("planner");
        var msg = t("cloudLoaded", { p: n.p, a: n.a });
        cloudStatus(msg); toast(msg, false, 4000); playSound("coin");
        return true;
      }, function (err) {
        setCloudBusy(false);
        var m = cloudErrorMessage(err); if (!fromStart) cloudStatus(m, "warn"); toast(m, true, 5000);
        return false;
      });
  }
  $("cloud-save-btn").addEventListener("click", function () { saveToCloud(); });
  $("cloud-load-btn").addEventListener("click", function () { loadCloudVisits(false); });
  $("go-sync").addEventListener("click", function () { loadCloudVisits(true); });

  /* ---------------- copyright notice ---------------- */
  (function bindCopyright() {
    var trigger = $("copyright"), overlay = $("copyright-overlay"), closeBtn = $("copyright-close");
    function isOpen() { return !overlay.classList.contains("hidden"); }
    function open() {
      overlay.classList.remove("hidden");
      overlay.querySelector(".copyright-dialog").scrollTop = 0;
      closeBtn.focus();
    }
    function close() {
      if (!isOpen()) return;
      overlay.classList.add("hidden");
      trigger.focus();
    }
    trigger.addEventListener("click", open);
    trigger.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
    });
    closeBtn.addEventListener("click", close);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) close(); });
    document.addEventListener("keydown", function (e) {
      if (!isOpen()) return;
      if (e.key === "Escape") { e.preventDefault(); close(); }
      else if (e.key === "Tab") {
        e.preventDefault();
        var dialog = $("copyright-dialog");
        (document.activeElement === closeBtn ? dialog : closeBtn).focus();
      }
    });
  })();


  window.__rt = {
    t: t, settings: settings, loadVisits: loadVisits, loadQueue: loadQueue, flushSheetQueue: flushSheetQueue, syncVisitToSheet: syncVisitToSheet,
    buildSheetClient: buildSheetClient, buildRouteLinks: buildRouteLinks, backupJson: backupJson, voiceIntentUrl: voiceIntentUrl, voiceWebUrl: voiceWebUrl,
    telUrl: telUrl, smsUrl: smsUrl, voiceSmsIntentUrl: voiceSmsIntentUrl, voiceSmsWebUrl: voiceSmsWebUrl, voiceSmsUrl: voiceSmsUrl, voiceSmsIntentUrlV18: voiceSmsIntentUrlV18, voiceOpenAppUrl: voiceOpenAppUrl, parsePhoton: parsePhoton, photonUrl: photonUrl, geoSteps: geoSteps, coordsFor: coordsFor, SUITE_CONN_KEY: SUITE_CONN_KEY, renderLists: renderLists, archiveVisit: archiveVisit, saveAllNoteBoxes: saveAllNoteBoxes, noteBoxesDirty: noteBoxesDirty, archiveAll: archiveAll, saveToCloud: saveToCloud, loadCloudVisits: loadCloudVisits, cloudVisitsForSave: cloudVisitsForSave,
    hasUnsavedWork: hasUnsavedWork, showUpdateBar: showUpdateBar
  };
})();
