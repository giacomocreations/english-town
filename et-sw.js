/* =====================================================================
   QuestTown — SERVICE WORKER (v217, apertura rifatta il 22 dic 2026)

   A COSA SERVE. Due cose, e la seconda conta piu' della prima:
   1. rende il gioco INSTALLABILE (Chrome/Edge/Android mostrano «Installa»
      solo se c'e' un service worker con un gestore `fetch`);
   2. tiene in cache i ~21 MB del gioco (13 MB di pagina + Babylon), cosi'
      ogni dispositivo li scarica UNA volta e poi apre in un attimo, anche
      senza rete. Venticinque Chromebook che scaricano 21 MB insieme sulla
      rete della scuola e' esattamente il problema che si vuole evitare.

   ⚠️ CONVIVENZA CON STUDENTAPP. Il gioco sta nel repository english-town
   (giacomocreations.github.io/english-town/), StudentApp in /myclass/:
   perimetri diversi, quindi i due service worker non si scalzano. Ma
   l'ORIGINE e' la stessa (giacomocreations.github.io), e le cache del
   browser sono per origine: questo service worker VEDE anche quelle di
   StudentApp. Per questo:
     - il file si chiama et-sw.js e le cache cominciano tutte con "et-";
     - in pulizia si toccano SOLO le cache "et-": quelle di StudentApp mai;
     - la pagina lo registra sulla SUA cartella (o sul prefisso del nome
       file, se un giorno stesse in una cartella condivisa).

   ⚠️ AUDIO E VIDEO NON SI TOCCANO. audio/ (Beat Club) e video/ (ODEON)
   vanno in rete esattamente come prima: il film si carica a pezzi (Range)
   e la sequenza showPlay -> load -> loadeddata -> play dell'ODEON e'
   intoccabile. Un service worker in mezzo e' proprio il genere di cosa che
   la rompe, quindi qui non passano: nessun respondWith per loro.

   AGGIORNAMENTI SENZA TOCCARE QUESTO FILE. Il classico guaio dei service
   worker e' che servono la versione vecchia per sempre finche' non cambi
   il loro file. Qui no: per pubblicare una build nuova basta caricare
   index.html come sempre.

   ⚠️ LA REGOLA (Giacomo, 22 dic): APPENA SI APRE si cerca la versione nuova
   e, se c'e', si gioca SUBITO con quella; MENTRE SI GIOCA non si aggiorna
   mai. Quindi a ogni apertura:
     1. si chiede al server, con una HEAD da pochi byte, la firma della
        pagina (al massimo ATTESA_FIRMA ms);
     2. uguale (o niente rete): si apre dalla copia in cache;
     3. diversa: si apre la schermata «Aggiornamento», che scarica la pagina
        nuova con la barra, la mette in cache e ricarica.
   Prima si apriva SEMPRE la copia vecchia e la nuova valeva dall'apertura
   dopo, e solo se lo scaricamento finiva prima di chiudere il gioco: per
   questo certi computer erano aggiornati e altri no.
   Questo file va ricaricato solo se si cambia il suo codice.
   ===================================================================== */
"use strict";

/* ⚠️ Cambiare questi nomi SOLO se cambia il formato di cosa ci sta dentro:
   un nome nuovo butta via la cache vecchia e si riscarica tutto. */
const C_APP = "et-app-v1";     // la pagina del gioco + le sue firme
const C_LIB = "et-lib-v2";     // Babylon, Firebase SDK, icone
/* ⚠️ v2, non v1 (v222). Il MANIFEST stava qui dentro, cache-first e SENZA
   scadenza: chi ha installato l'app quando il file diceva ancora "English
   Town" si e' portato dietro quel nome per sempre, perche' ogni apertura
   successiva leggeva la copia vecchia in cache invece di controllare il
   server — anche dopo che il file, sul server, diceva gia' QuestTown. Il
   nome cambiato la volta scorsa e quella prima non e' MAI arrivato al
   browser. Il manifest ora ha la sua funzione a parte (vedi isManifest),
   sempre di rete quando c'e' rete; qui restano solo le cose che davvero
   non cambiano da un giorno all'altro. Cambiare il nome della cache svuota
   quella vecchia (vedi activate) cosi' anche chi ha gia' installato riceve
   il manifest giusto alla prossima apertura, senza dover disinstallare.

/* la pagina da tenere in cache arriva dalla registrazione (?page=...):
   "" = cartella dedicata (english-town/), altrimenti il nome del file. */
const PAGE     = new URL(self.location.href).searchParams.get("page") || "";
const PAGE_URL = new URL(PAGE || "./", self.registration.scope).href;
const PAGE_PATH = new URL(PAGE_URL).pathname;
const META = (k) => new URL("__et_" + k + "__", self.registration.scope).href;

/* le librerie che la pagina carica con <script src>: tenute uguali agli
   URL dell'HTML. Se un giorno cambiano, la cache a runtime (isLib) prende
   comunque quelle nuove: questa lista serve solo a scaricarle in anticipo. */
const LIBS = [
  "https://cdn.jsdelivr.net/npm/babylonjs@8/babylon.js",
  "https://cdn.jsdelivr.net/npm/babylonjs-loaders@8/babylonjs.loaders.min.js",
  "https://cdn.jsdelivr.net/npm/babylonjs-gui@8/babylon.gui.min.js",
];
function isLib(u){
  return u.href.startsWith("https://cdn.jsdelivr.net/npm/babylonjs")
      || u.href.startsWith("https://www.gstatic.com/firebasejs/");   // SDK versionato: immutabile
}
function isPage(u){
  if(u.origin !== self.location.origin) return false;
  if(u.pathname === PAGE_PATH) return true;
  return PAGE_PATH.endsWith("/") && u.pathname === PAGE_PATH + "index.html";
}
function isIcon(u){
  return u.origin === self.location.origin && /\/et-icons\//.test(u.pathname);
}
function isManifest(u){
  return u.origin === self.location.origin && /\/et-manifest\.webmanifest$/.test(u.pathname);
}

/* ---------------------------------------------------------------- utilita' */
async function hashDi(resp){
  const buf = await resp.clone().arrayBuffer();
  const h = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(h)).map(b => b.toString(16).padStart(2, "0")).join("");
}
async function leggiMeta(cache, k){
  const r = await cache.match(META(k));
  return r ? r.text() : "";
}
/* ⚠️ la copia si RIFA pulita: una risposta arrivata dopo un redirect non
   si puo' usare per una navigazione (il browser la rifiuta), e GitHub
   Pages redirige /english-town -> /english-town/. */
async function conservaPagina(resp){
  const pulita = new Response(await resp.clone().blob(),
    { status: 200, statusText: "OK", headers: resp.headers });
  const hash = await hashDi(pulita);
  const app = await caches.open(C_APP);
  await app.put(PAGE_URL, pulita);
  await app.put(META("hash"), new Response(hash));
  return hash;
}
/* La firma: dimensione e data della pagina. GitHub Pages scrive l'ETag come
   "<data hex>-<byte hex>" (con W/ davanti se compressa). ⚠️ Non si confronta
   l'ETag intero: i server di GitHub danno alla STESSA build date diverse di
   qualche secondo, e sembrerebbe una versione nuova a ogni apertura.
   ⚠️ La firma della copia si legge dalla copia STESSA, mai da un'altra
   risposta: per qualche minuto dopo una pubblicazione la HEAD puo' venire da
   un server gia' aggiornato e la pagina da uno ancora indietro. Salvandole
   separate, il dispositivo si credeva aggiornato e restava alla vecchia. */
function firmaDi(resp){
  const etag = resp.headers.get("etag") || "";
  const m = /"([0-9a-f]+)-([0-9a-f]+)"/i.exec(etag);
  const lm = Date.parse(resp.headers.get("last-modified") || "") || 0;
  return { etag: etag, data: m ? parseInt(m[1], 16) * 1000 : lm, byte: m ? parseInt(m[2], 16) : 0 };
}
/* true se il server ha una pagina PIU' NUOVA della copia */
function piuNuova(server, copia){
  if(!server.data || !copia.data) return !!server.etag && server.etag !== copia.etag;
  if(server.data <= copia.data) return false;             // server ancora indietro: mai tornare alla vecchia
  return server.byte !== copia.byte || server.data - copia.data > 120000;
}
async function precaricaLibrerie(forza){
  const lib = await caches.open(C_LIB);
  await Promise.all(LIBS.map(async (u) => {
    try{
      if(!forza && await lib.match(u)) return;
      const r = await fetch(u, { mode: "no-cors", cache: forza ? "reload" : "default" });
      if(r && (r.ok || r.type === "opaque")) await lib.put(u, r);
    }catch(e){}
  }));
}
async function avvisaTutti(msg){
  const cl = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  cl.forEach(c => { try{ c.postMessage(msg); }catch(e){} });
}

/* ------------------------------------------------------------ installazione */
self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    try{
      /* la copia c'e' gia' (e' cambiato solo questo file): alla pagina pensa
         il controllo di ogni apertura, inutile riscaricarla qui */
      if(await (await caches.open(C_APP)).match(PAGE_URL)) return void await self.skipWaiting();
      /* no-cache = si rivalida col server: se la pagina e' gia' nella cache
         HTTP del browser (appena scaricata per aprirla) torna un 304 e i
         13 MB NON si riscaricano. */
      const r = await fetch(PAGE_URL, { cache: "no-cache" });
      if(r.ok) await conservaPagina(r);
    }catch(err){}
    await precaricaLibrerie(false);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const tieni = [C_APP, C_LIB];
    const nomi = await caches.keys();
    /* ⚠️ SOLO le nostre ("et-"): le cache di StudentApp non si toccano */
    await Promise.all(nomi.filter(n => n.startsWith("et-") && tieni.indexOf(n) < 0)
                          .map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

/* ------------------------------------- controllo novita' (gioco aperto) */
/* Gira mentre si gioca (ogni 20 minuti, vedi index.html) e quando all'apertura
   il server non ha risposto in tempo: la pagina nuova va in cache e basta,
   cosi' alla prossima apertura e' gia' pronta. Non ricarica niente. */
let ultimoControllo = 0;
async function controllaNovita(){
  const ora = Date.now();
  if(ora - ultimoControllo < 5 * 60 * 1000) return;
  ultimoControllo = ora;
  const app = await caches.open(C_APP);
  const copia = await app.match(PAGE_URL);
  if(!copia) return;
  let nuova;
  try{
    const testa = await fetch(PAGE_URL, { method: "HEAD", cache: "no-store" });
    if(!testa.ok || !piuNuova(firmaDi(testa), firmaDi(copia))) return;
    nuova = await fetch(PAGE_URL, { cache: "no-store" });
  }catch(e){ return; }                                    // offline: si gioca con la copia
  if(!nuova.ok || !piuNuova(firmaDi(nuova), firmaDi(copia))) return;
  /* GitHub Pages ripubblica anche a contenuto identico: si avvisa (docente e
     schermata del codice) solo se l'IMPRONTA e' davvero diversa. */
  const prima = await leggiMeta(app, "hash");
  const dopo = await conservaPagina(nuova);
  if(prima && dopo !== prima){
    precaricaLibrerie(true);                              // build nuova: si rinfrescano anche le librerie
    await avvisaTutti({ type: "et-update" });
  }
}

/* ---------------------------------------------------- apertura del gioco */
const ATTESA_FIRMA = 5000;    // ms: oltre, si apre la copia (rete assente o bloccata)
async function firmaServer(){
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), ATTESA_FIRMA);
  try{
    const r = await fetch(PAGE_URL, { method: "HEAD", cache: "no-store", signal: stop.signal });
    return r.ok ? firmaDi(r) : null;
  }catch(e){ return null; }
  finally{ clearTimeout(t); }
}
/* La schermata «Aggiornamento» ha appena ricaricato la pagina: quella volta
   non si ricontrolla, altrimenti con un server ancora indietro (o uno
   scaricamento fallito) si girerebbe in tondo. Vale una volta e per un minuto. */
async function appenaProvato(app){
  const t = +(await leggiMeta(app, "provato"));
  if(!t) return false;
  await app.delete(META("provato"));
  return Math.abs(Date.now() - t) < 60000;
}
async function pagina(e){
  const app = await caches.open(C_APP);
  const hit = await app.match(PAGE_URL);
  if(hit){
    if(await appenaProvato(app)) return hit;
    const server = await firmaServer();
    if(server && piuNuova(server, firmaDi(hit))) return schermataAggiornamento(server.byte);
    if(!server) e.waitUntil(controllaNovita().catch(() => {}));
    return hit;
  }
  /* prima apertura sotto questo service worker (o cache svuotata) */
  try{
    /* si chiede sempre PAGE_URL, senza la query: il ?c=CODICE resta nella
       barra (la pagina lo legge da li') ma non entra mai in cache. */
    const r = await fetch(PAGE_URL, { cache: "no-cache" });
    if(r.ok) e.waitUntil(conservaPagina(r.clone()).catch(() => {}));
    return r.redirected ? new Response(await r.blob(), { status: 200, headers: r.headers }) : r;
  }catch(err){
    return new Response(
      "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'>" +
      "<body style='font:16px system-ui;background:#1d2a32;color:#fbf7ec;padding:24px'>" +
      "<h2>QuestTown</h2><p>Per la <b>prima</b> apertura serve la connessione a Internet. " +
      "Dopo, il gioco si apre anche senza.</p></body>",
      { headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
}
/* Scarica qui, nella pagina, e non nel service worker: il browser puo'
   spegnere un service worker a meta', e cosi' si vede la barra che avanza.
   Se la rete si ferma per 15 secondi (o ci mette piu' di 3 minuti) si apre
   la versione che c'e' gia': meglio giocare con quella che non giocare. */
function schermataAggiornamento(byte){
  const dati = JSON.stringify({ url: PAGE_URL, cache: C_APP, hash: META("hash"), provato: META("provato"), byte: byte });
  const html = `<!doctype html><html lang="it"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>QuestTown</title>
<meta name="theme-color" content="#1d2a32"><style>
html,body{margin:0;height:100%;background:#1d2a32;color:#fbf7ec;font:600 17px/1.4 system-ui,sans-serif}
body{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 24px;box-sizing:border-box}
h1{font-size:30px;margin:0 0 6px}p{margin:0 0 18px;opacity:.85}
#b{width:min(320px,80vw);height:12px;border-radius:9px;background:rgba(251,247,236,.2);overflow:hidden}
#i{width:0;height:100%;background:#e8b04b}#n{margin-top:8px;font-size:14px;opacity:.7}
</style></head><body><h1>QuestTown</h1><p>Sto aggiornando il gioco, un attimo…</p>
<div id="b"><div id="i"></div></div><div id="n">0%</div><script>
(async function(){
  var D = ${dati}, stop = new AbortController(), fermo, max = setTimeout(function(){ stop.abort(); }, 180000);
  function vivo(){ clearTimeout(fermo); fermo = setTimeout(function(){ stop.abort(); }, 15000); }
  var app = null;
  try{
    app = await caches.open(D.cache);
    vivo();
    var r = await fetch(D.url, { cache: "no-store", signal: stop.signal });
    if(!r.ok) throw new Error("HTTP " + r.status);
    var m = /-([0-9a-f]+)"/i.exec(r.headers.get("etag") || ""), attesi = m ? parseInt(m[1], 16) : 0;
    var rd = r.body.getReader(), pezzi = [], n = 0, tot = attesi || D.byte;
    for(;;){
      var x = await rd.read(); if(x.done) break;
      vivo(); pezzi.push(x.value); n += x.value.length;
      if(tot){ var pc = Math.min(100, Math.floor(100 * n / tot)) + "%";
        document.getElementById("i").style.width = pc; document.getElementById("n").textContent = pc; }
    }
    if(attesi && n !== attesi) throw new Error("scaricamento incompleto");
    var corpo = new Blob(pezzi), h = { "Content-Type": "text/html; charset=utf-8" };
    ["etag", "last-modified"].forEach(function(k){ var v = r.headers.get(k); if(v) h[k] = v; });
    var imp = await crypto.subtle.digest("SHA-256", await corpo.arrayBuffer());
    imp = Array.from(new Uint8Array(imp)).map(function(b){ return b.toString(16).padStart(2, "0"); }).join("");
    await app.put(D.url, new Response(corpo, { status: 200, headers: h }));
    await app.put(D.hash, new Response(imp));
    if(navigator.serviceWorker.controller) navigator.serviceWorker.controller.postMessage({ type: "et-librerie" });
  }catch(e){ console.warn("[ET] aggiornamento non riuscito:", e && e.message); }
  clearTimeout(fermo); clearTimeout(max);
  try{ await app.put(D.provato, new Response(String(Date.now()))); }catch(e){}
  location.reload();
})();
</script></body></html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
async function cacheFirst(req){
  const lib = await caches.open(C_LIB);
  const hit = await lib.match(req.url);
  if(hit) return hit;
  const r = await fetch(req);
  if(r && (r.ok || r.type === "opaque")) lib.put(req.url, r.clone()).catch(() => {});
  return r;
}
/* il manifest e' l'identita' dell'app (nome, icona, colori): a differenza
   delle librerie deve poter cambiare, quindi si chiede sempre al server
   prima. La copia in cache serve solo se il dispositivo e' offline in quel
   momento — non e' mai quella che decide cosa vede il browser. */
async function manifestDiRete(req){
  const lib = await caches.open(C_LIB);
  try{
    const r = await fetch(req, { cache: "no-cache" });
    if(r && r.ok) lib.put(req.url, r.clone()).catch(() => {});
    return r;
  }catch(e){
    const hit = await lib.match(req.url);
    if(hit) return hit;
    throw e;
  }
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if(req.method !== "GET") return;
  let u; try{ u = new URL(req.url); }catch(err){ return; }
  if(req.mode === "navigate" && isPage(u)){ e.respondWith(pagina(e)); return; }
  if(isManifest(u)){ e.respondWith(manifestDiRete(req)); return; }
  if(isLib(u) || isIcon(u)){ e.respondWith(cacheFirst(req)); return; }
  /* tutto il resto (Firebase, autenticazione, presenza...) va in rete come
     se il service worker non ci fosse: i dati vivi non si mettono in cache. */
});

/* la pagina puo' chiedere un controllo (tablet lasciati aperti ore) */
self.addEventListener("message", (e) => {
  if(e.data && e.data.type === "et-librerie") e.waitUntil(precaricaLibrerie(true));
  if(e.data && e.data.type === "et-controlla"){
    ultimoControllo = 0;
    e.waitUntil(controllaNovita().catch(() => {}));
  }
});

/* ------------------------------------------------------------- notifiche
   v539 (Giacomo, 31 ott: «se apro una nuova unit, manda notifica a chi ha
   installato; se creo un evento nuovo, posso mandare notifica»).
   Il docente invia dal gioco (pannello docente) con FCM; qui arriva un push
   con i soli dati {title, body, tag, url} e la notifica la disegniamo noi,
   cosi' e' uguale su ogni browser. Niente SDK Firebase in questo file: il
   push di FCM e' un normale push web, e leggerlo a mano costa dieci righe.
   ⚠️ Si mostra SEMPRE una notifica, anche a gioco aperto: Safari (iPhone/
   iPad) toglie l'abbonamento a chi riceve push senza mostrare niente. A
   gioco aperto si avvisa anche la pagina, che lo ripete dentro il gioco. */
function datiPush(e){
  let o = {};
  try{ o = e.data ? e.data.json() : {}; }
  catch(err){ try{ o = { data: { body: e.data.text() } }; }catch(e2){} }
  const d = Object.assign({}, o.notification || {}, o.data || {});
  return {
    title: d.title || "QuestTown",
    body:  d.body || "",
    tag:   d.tag || "et-avviso",
    url:   d.url || (o.fcmOptions && o.fcmOptions.link) || PAGE_URL,
  };
}
self.addEventListener("push", (e) => {
  const d = datiPush(e);
  e.waitUntil((async () => {
    const icona = new URL("et-icons/icon-192.png", self.registration.scope).href;
    await self.registration.showNotification(d.title, {
      body: d.body, tag: d.tag, renotify: true, icon: icona, badge: icona,
      vibrate: [150, 60, 150], data: { url: d.url },
    });
    const finestre = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    finestre.forEach(c => { try{ c.postMessage({ type: "et-avviso", title: d.title, body: d.body }); }catch(err){} });
  })());
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || PAGE_URL;
  e.waitUntil((async () => {
    const finestre = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    /* il gioco e' gia' aperto: lo si porta davanti invece di aprirne un altro */
    for(const c of finestre){
      if(c.url.startsWith(self.registration.scope) && "focus" in c){ try{ return await c.focus(); }catch(err){} }
    }
    if(self.clients.openWindow) return self.clients.openWindow(url);
  })());
});
