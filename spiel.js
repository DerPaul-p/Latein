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
  s = { bahn: 1, x: 1, sprung: 0, dinge: [], zeit: 0, naechste: 0.5, frageIn: 10 + Math.random() * 5, frage: null, muenzen: 0, meter: 0 };
  frageWeg(); hud();
}
function reihe() {
  const bahnen = mischen([0, 1, 2]);
  const anzahl = Math.random() < 0.35 ? 2 : 1;
  for (let i = 0; i < anzahl; i++) s.dinge.push({ art: Math.random() < 0.3 ? "huerde" : "wagen", bahn: bahnen[i], z: 1 });
  for (let i = 0; i < 3; i++) s.dinge.push({ art: "muenze", bahn: bahnen[2], z: 1 + i * 0.07 });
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
  wahl.forEach((t, i) => $("wahl" + i).textContent = t);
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
  for (const d of s.dinge) {
    d.z -= dt * tempo;
    if (d.z <= 0.03 && d.z > -0.08 && !d.weg && d.bahn === s.bahn) {
      if (d.art === "muenze") { d.weg = true; sammeln(1); }
      else if (!(d.art === "huerde" && s.sprung > 0)) { ende(d.art === "huerde" ? "Über die Hürde gestolpert." : "Gegen den Wagen gelaufen."); return; }
    }
  }
  s.dinge = s.dinge.filter(d => d.z > -0.15 && !d.weg);
}
// Perspektive: z = 1 ist weit weg, z = 0 beim Läufer
function punkt(bahn, z) {
  const p = 1 / (1 + 3 * Math.max(z, -0.15));
  return { x: W / 2 + (bahn - 1) * W * 0.31 * p, y: H * 0.3 + H * 0.56 * p, p };
}
function kasten(x, y, w, h, farbe) { c.fillStyle = farbe; c.fillRect(x - w / 2, y - h, w, h); }
function kreis(x, y, r, farbe) { c.fillStyle = farbe; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
function zeichnen() {
  kasten(W / 2, H, W, H, "#cdb98f");
  kasten(W / 2, H * 0.34, W, H * 0.34, "#8fc7e8");
  c.strokeStyle = "#7a6a4f"; c.lineWidth = 2;
  for (const b of [-0.5, 0.5, 1.5, 2.5]) {
    const a = punkt(b, 1), z = punkt(b, -0.15);
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(z.x, z.y); c.stroke();
  }
  if (!s) return;
  if (s.frage) for (let b = 0; b < 3; b++) {
    const q = punkt(b, s.frage.z);
    kasten(q.x, q.y, W * 0.27 * q.p, H * 0.2 * q.p, ["#3f7fc1aa", "#8a5cc2aa", "#d98a2baa"][b]);
  }
  for (const d of [...s.dinge].sort((a, b) => b.z - a.z)) {
    const q = punkt(d.bahn, d.z), w = W * 0.24 * q.p;
    if (d.art === "muenze") kreis(q.x, q.y - 24 * q.p, 13 * q.p, "#f4b400");
    else if (d.art === "huerde") kasten(q.x, q.y, w, 34 * q.p, "#c0392b");
    else { kasten(q.x, q.y, w, 130 * q.p, "#3d5a4c"); kasten(q.x, q.y - 70 * q.p, w * 0.7, 40 * q.p, "#cfe8f5"); }
  }
  const q = punkt(s.x, 0), h = Math.sin(Math.PI * s.sprung / 0.7) * 70;
  const bein = Math.sin(s.zeit * 16) * 8;
  kasten(q.x - 9, q.y - h + bein / 2, 10, 24, "#333"); kasten(q.x + 9, q.y - h - bein / 2, 10, 24, "#333");
  kasten(q.x, q.y - 20 - h, 34, 40, "#a52a2a"); // Tunika
  kreis(q.x, q.y - 74 - h, 14, "#e8b890");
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
