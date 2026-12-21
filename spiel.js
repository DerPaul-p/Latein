// Latein-Lauf: Endless-Runner mit Vokabeltoren. Nutzt Wörter und Lernstand aus app.js.
(() => {
const $ = id => document.getElementById(id);
const cv = $("spielCanvas"), c = cv.getContext("2d");
let s = null, raf = null, letzte = 0, W = 0, H = 0;
let muenzen = +localStorage.getItem("lateinMuenzen") || 0;
let rekord = +localStorage.getItem("lateinLaufRekord") || 0;
const zufall = a => a[Math.floor(Math.random() * a.length)];
const mischen = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function hud() {
  $("hudMuenzen").textContent = s ? s.muenzen : 0;
  $("hudMeter").textContent = (s ? Math.floor(s.meter) : 0) + " m";
  $("spielStand").textContent = "Münzen gesamt: " + muenzen + " · Rekord: " + rekord + " m";
}
function tafel(text, knopf) {
  $("spielText").textContent = text; $("spielStart").textContent = knopf;
  $("spielTafel").classList.remove("versteckt", "tot"); $("spielErgebnis").classList.add("versteckt");
}
function frageWeg() { $("spielFrage").classList.add("versteckt"); }

function neu() {
  s = { bahn: 1, x: 1, sprung: 0, dinge: [], ebene: 0, frei: 1, belegt: [0, 0, 0], zeit: 0, naechste: 0.5, frageIn: 10 + Math.random() * 5, frage: null, muenzen: 0, meter: 0 };
  frageWeg(); hud();
}
// Die Spur s.frei bleibt immer ohne Zug, damit es stets einen Weg gibt.
function reihe() {
  const nachbar = zufall([0, 1, 2].filter(b => Math.abs(b - s.frei) === 1));
  if (Math.random() < 0.3 && s.belegt[nachbar] <= 0) { s.belegt[s.frei] = 0.5; s.frei = nachbar; }
  const offen = [0, 1, 2].filter(b => b !== s.frei && s.belegt[b] <= 0);
  if (offen.length && Math.random() < 0.75) {
    const bahn = zufall(offen), len = 0.5 + Math.random() * 0.7, rampe = Math.random() < 0.45;
    s.dinge.push({ art: "zug", bahn, z: 1.2, len, rampe, farbe: zufall([0, 1, 2]) });
    if (rampe) for (let z = 0.1; z < len; z += 0.12) s.dinge.push({ art: "muenze", bahn, z: 1.2 + z, h: 1 });
    s.belegt[bahn] = len + 0.45;
  }
  if (Math.random() < 0.4 && s.belegt[s.frei] <= 0) s.dinge.push({ art: "huerde", bahn: s.frei, z: 1.2 });
  else for (let i = 0; i < 3; i++) s.dinge.push({ art: "muenze", bahn: s.frei, z: 1.2 + i * 0.07, h: 0 });
}
function frageStarten() {
  let liste = wortliste();
  if (!liste.length) liste = alleWoerter();
  if (!liste.length) { s.frageIn = 10; return; }
  let r = Math.random() * liste.reduce((a, p) => a + gewicht(p), 0);
  const wort = liste.find(p => (r -= gewicht(p)) <= 0) || liste[0];
  const falsche = mischen([...new Set(alleWoerter().map(p => p[1]).filter(d => d !== wort[1]))]).slice(0, 2);
  const wahl = mischen([wort[1], ...falsche]);
  s.frage = { wort, richtig: wahl.indexOf(wort[1]), z: 1, dauer: Math.max(3.5, 6 - s.zeit / 60) };
  $("spielWort").textContent = wort[0];
  s.frage.wahl = wahl;
  $("spielFrage").classList.remove("versteckt");
}
function werten(richtig) {
  const wort = s.frage.wort, e = eintrag(wort);
  if (richtig) { e.r++; e.s = Math.min(3, e.s + 1); } else { e.f++; e.s = 0; }
  logEintrag(wort[0], richtig);
  const neuerTag = tagVermerken();
  speichern(); streakAnzeigen(neuerTag); stand();
  s.frage = null; frageWeg();
  s.frageIn = 10 + Math.random() * 5; s.naechste = 1;
  if (richtig) { sammeln(10); meldung("Richtig! +10 Münzen"); }
  else ende("Falsche Bahn.\n" + wort[0] + " = " + wort[1]);
}
function sammeln(n) { s.muenzen += n; muenzen += n; localStorage.setItem("lateinMuenzen", muenzen); hud(); }
function ende(text) {
  const m = Math.floor(s.meter), punkte = s.muenzen;
  const neuerRekord = m > rekord;
  if (neuerRekord) { rekord = m; localStorage.setItem("lateinLaufRekord", m); }
  stopp(); frageWeg(); hud(); s = null;
  tafel(text, "Nochmal laufen");
  $("spielTafel").classList.add("tot"); $("spielErgebnis").classList.remove("versteckt");
  $("endeMeter").textContent = m + " m"; $("endeMuenzen").textContent = punkte;
  $("endeRekord").textContent = neuerRekord ? "🏆 Neuer Rekord!" : "Rekord: " + rekord + " m";
}
function schritt(dt) {
  s.zeit += dt;
  const tempo = Math.min(1.05, 0.6 + s.zeit / 240);
  s.meter += dt * tempo * 20;
  $("hudMeter").textContent = Math.floor(s.meter) + " m";
  s.x += (s.bahn - s.x) * Math.min(1, dt * 16);
  s.sprung = Math.max(0, s.sprung - dt);
  if (s.frage) {
    s.frage.z -= dt / s.frage.dauer;
    if (s.frage.z <= 0) werten(s.bahn === s.frage.richtig);
    if (!s) return;
  } else {
    s.frageIn -= dt; s.naechste -= dt;
    if (s.frageIn <= 0) { if (!s.dinge.length) frageStarten(); }
    else if (s.naechste <= 0) { reihe(); s.naechste = 0.6 / tempo; }
  }
  s.belegt = s.belegt.map(v => v - dt * tempo);
  let boden = 0;
  for (const d of s.dinge) {
    d.z -= dt * tempo;
    if (d.bahn !== s.bahn) continue;
    if (d.art === "zug") {
      if (d.rampe && d.z > 0 && d.z <= RAMPE) boden = Math.max(boden, 1 - d.z / RAMPE);
      else if (d.z <= 0 && d.z + d.len > 0) {
        if (s.ebene < 0.6) { ende("Gegen den Zug gelaufen."); return; }
        boden = 1;
      }
    } else if (d.z <= 0.03 && d.z > -0.08 && !d.weg) {
      if (d.art === "muenze") { if ((s.ebene > 0.5) === (d.h === 1)) { d.weg = true; sammeln(1); } }
      else if (s.sprung === 0 && s.ebene < 0.5) { ende("Über die Hürde gestolpert."); return; }
    }
  }
  s.ebene = boden >= s.ebene ? boden : Math.max(boden, s.ebene - dt * 5);
  s.dinge = s.dinge.filter(d => d.z + (d.len || 0) > -0.15 && !d.weg);
}
// Perspektive: z = 1 ist weit weg, z = 0 beim Läufer
function punkt(bahn, z) {
  const p = 1 / (1 + 3 * Math.max(z, -0.15));
  return { x: W / 2 + (bahn - 1) * W * 0.31 * p, y: H * 0.3 + H * 0.56 * p, p };
}
function ecke(bahn, z, h) { const q = punkt(bahn, z); return [q.x, q.y - h * q.p]; }
function flaeche(farbe, ...pkt) { c.fillStyle = farbe; c.beginPath(); pkt.forEach(p => c.lineTo(...p)); c.fill(); }
function block(x, y, w, h, farbe, r = 4) { c.fillStyle = farbe; c.beginPath(); c.roundRect(x - w / 2, y - h, w, h, r); c.fill(); }
function kreis(x, y, r, farbe) { c.fillStyle = farbe; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
const HOCH = 95, RAMPE = 0.2;
function kulisse() {
  const hz = H * 0.34, himmel = c.createLinearGradient(0, 0, 0, hz);
  himmel.addColorStop(0, "#4a90d9"); himmel.addColorStop(1, "#ffd9a0");
  c.fillStyle = himmel; c.fillRect(0, 0, W, hz);
  kreis(W * 0.8, hz * 0.55, 22, "#fff3c4");
  for (let i = 0; i < 9; i++) block(i * W / 8, hz, W / 10, 18 + (i * 37) % 40, "#b9856b", 2);
  c.fillStyle = "#c9a875"; c.fillRect(0, hz, W, H - hz);
  const lauf = s ? (s.meter / 20) % 0.2 : 0;
  for (let b = 0; b < 3; b++) {
    flaeche("#8d7c66", ecke(b - 0.42, 2, 0), ecke(b + 0.42, 2, 0), ecke(b + 0.42, -0.15, 0), ecke(b - 0.42, -0.15, 0));
    for (let z = 1.8 - lauf; z > -0.15; z -= 0.2) flaeche("#5d4a36", ecke(b - 0.36, z, 0), ecke(b + 0.36, z, 0), ecke(b + 0.36, z - 0.05, 0), ecke(b - 0.36, z - 0.05, 0));
    for (const r of [-0.22, 0.22]) flaeche("#e8e8ee", ecke(b + r - 0.02, 2, 2), ecke(b + r + 0.02, 2, 2), ecke(b + r + 0.02, -0.15, 2), ecke(b + r - 0.02, -0.15, 2));
  }
  // römische Säulen am Rand
  for (let z = 1.8 - (s ? (s.meter / 20) % 0.45 : 0); z > -0.1; z -= 0.45) for (const b of [-0.95, 2.95]) {
    const q = punkt(b, z);
    block(q.x, q.y, 26 * q.p, 170 * q.p, "#f1e8d8");
    block(q.x, q.y - 170 * q.p, 44 * q.p, 14 * q.p, "#d8cbb2");
  }
}
function zug(d) {
  const v = Math.max(d.z, -0.15), h = d.z + d.len, l = d.bahn - 0.4, r = d.bahn + 0.4;
  const [front, seite, dach] = [["#d64541", "#9e2f2c", "#ee7b6f"], ["#2f7fc1", "#1f5785", "#69aee3"], ["#3f9b63", "#2b6b44", "#72c492"]][d.farbe];
  if (d.bahn !== 1) {
    const k = d.bahn === 0 ? r : l;
    flaeche(seite, ecke(k, h, 0), ecke(k, h, HOCH), ecke(k, v, HOCH), ecke(k, v, 0));
    for (let z = v + 0.08; z < h - 0.1; z += 0.2) flaeche("#cfe8f5", ecke(k, z, 45), ecke(k, z, 75), ecke(k, z + 0.11, 75), ecke(k, z + 0.11, 45));
  }
  flaeche(dach, ecke(l, h, HOCH), ecke(r, h, HOCH), ecke(r, v, HOCH), ecke(l, v, HOCH));
  if (d.z > -0.15) {
    const q = punkt(d.bahn, d.z), w = W * 0.248 * q.p;
    block(q.x, q.y, w, HOCH * q.p, front, 8 * q.p);
    block(q.x, q.y - 48 * q.p, w * 0.75, 34 * q.p, "#cfe8f5", 6 * q.p);
    for (const x of [-0.3, 0.3]) kreis(q.x + x * w, q.y - 24 * q.p, 6 * q.p, "#ffe9a0");
  }
  if (d.rampe && d.z > -0.1) {
    const n = d.z - RAMPE;
    flaeche("#d9a441", ecke(l, d.z, HOCH), ecke(r, d.z, HOCH), ecke(r, n, 0), ecke(l, n, 0));
    for (let t = 0.2; t < 1; t += 0.2) flaeche("#8a5f1c", ecke(l, n + t * RAMPE, t * HOCH), ecke(r, n + t * RAMPE, t * HOCH), ecke(r, n + t * RAMPE, t * HOCH - 4), ecke(l, n + t * RAMPE, t * HOCH - 4));
  }
}
function schild(text, x, y, w, farbe) {
  block(x, y + 72, w, 72, farbe, 10); block(x, y + 68, w - 8, 64, "#fff", 7);
  c.fillStyle = "#1f2a24"; c.font = "600 13px system-ui"; c.textAlign = "center"; c.textBaseline = "middle";
  const zeilen = [""];
  for (let wort of text.split(" ")) {
    const probe = (zeilen.at(-1) + " " + wort).trim();
    if (c.measureText(probe).width <= w - 12) zeilen[zeilen.length - 1] = probe; else zeilen.push(wort);
  }
  const n = zeilen.filter(Boolean).slice(0, 4);
  n.forEach((t, i) => c.fillText(t, x, y + 36 + (i - (n.length - 1) / 2) * 15, w - 12));
}
function tor() {
  const z = s.frage.z, y = H * 0.19 + (1 - z) * H * 0.2, w = (W - 16) / 3;
  const farben = ["#3f7fc1", "#8a5cc2", "#d98a2b"];
  for (let b = 0; b < 4; b++) {
    const q = punkt(b - 0.5, z);
    c.strokeStyle = "#6b4a2f"; c.lineWidth = 3 + 6 * q.p;
    c.beginPath(); c.moveTo(8 + b * w, y + 70); c.lineTo(q.x, q.y); c.stroke();
  }
  s.frage.wahl.forEach((t, b) => schild(t, 8 + w * (b + 0.5), y, w - 4, farben[b]));
}
function laeufer() {
  const q = punkt(s.x, 0), y = q.y - s.ebene * HOCH - Math.sin(Math.PI * s.sprung / 0.7) * 70;
  const bein = Math.sin(s.zeit * 16) * 8;
  c.fillStyle = "#0004"; c.beginPath(); c.ellipse(q.x, q.y - s.ebene * HOCH, 22, 6, 0, 0, 7); c.fill();
  for (const i of [-1, 1]) { block(q.x + i * 9, y + i * bein / 2, 11, 26, "#e8b890", 5); block(q.x + i * 9, y + i * bein / 2, 13, 8, "#6b4a2f", 3); }
  block(q.x, y - 20, 36, 42, "#f4efe4", 10);
  flaeche("#b32626", [q.x - 16, y - 58], [q.x + 16, y - 58], [q.x + 24 + bein / 2, y - 18], [q.x - 24 + bein / 2, y - 18]);
  kreis(q.x, y - 75, 15, "#e8b890"); kreis(q.x, y - 78, 13, "#5a3a22");
  c.strokeStyle = "#6fae3c"; c.lineWidth = 4; c.beginPath(); c.arc(q.x, y - 77, 13, 3.4, 6); c.stroke();
}
function zeichnen() {
  kulisse();
  if (!s) return;
  const mitte = d => Math.abs(d.bahn - 1);
  for (const d of [...s.dinge].sort((a, b) => b.z - a.z || mitte(b) - mitte(a))) {
    if (d.art === "zug") { zug(d); continue; }
    const q = punkt(d.bahn, d.z), w = W * 0.24 * q.p;
    if (d.art === "muenze") { const y = q.y - (24 + (d.h || 0) * HOCH) * q.p; kreis(q.x, y, 13 * q.p, "#d99a00"); kreis(q.x, y, 9 * q.p, "#ffd84d"); }
    else { block(q.x, q.y, w, 34 * q.p, "#fff"); for (const i of [-0.3, 0.1]) block(q.x + i * w + w * 0.1, q.y, w * 0.2, 34 * q.p, "#c0392b", 1); }
  }
  if (s.frage) tor();
  laeufer();
}
function lauf(t) {
  const dt = Math.min(0.05, (t - letzte) / 1000 || 0); letzte = t;
  schritt(dt); zeichnen();
  if (raf !== null && s) raf = requestAnimationFrame(lauf);
}
function stopp() { cancelAnimationFrame(raf); raf = null; }
function start() {
  if (!s) neu();
  $("spielTafel").classList.add("versteckt");
  stopp(); letzte = performance.now(); raf = requestAnimationFrame(lauf);
}
window.spielPause = () => { if (raf === null) return; stopp(); tafel("Pause", "Weiter"); };
window.spielZeigen = () => {
  const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0);
  hud(); zeichnen();
};
function steuern(richtung) {
  if (!s || raf === null) return;
  if (richtung === "hoch") { if (s.sprung === 0) s.sprung = 0.7; }
  else s.bahn = Math.max(0, Math.min(2, s.bahn + (richtung === "links" ? -1 : 1)));
}
let a = null;
const feld = $("spielFeld");
feld.addEventListener("pointerdown", e => a = { x: e.clientX, y: e.clientY });
feld.addEventListener("pointermove", e => {
  if (!a) return;
  const dx = e.clientX - a.x, dy = e.clientY - a.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) return;
  if (Math.abs(dx) > Math.abs(dy)) steuern(dx < 0 ? "links" : "rechts"); else if (dy < 0) steuern("hoch");
  a = null;
});
document.addEventListener("keydown", e => { const r = { ArrowLeft: "links", ArrowRight: "rechts", ArrowUp: "hoch" }[e.key]; if (r) steuern(r); });
document.addEventListener("visibilitychange", () => { if (document.hidden) spielPause(); });
$("spielStart").onclick = start;
$("tabSpiel").onclick = () => { ansicht("Spiel"); spielZeigen(); };
})();
