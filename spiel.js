// Latein-Lauf: Endless-Runner mit Vokabeltoren. Nutzt Wörter aus app.js, aber nicht Statistik/Streak.
(() => {
const $ = id => document.getElementById(id);
const cv = $("spielCanvas"), c = cv.getContext("2d");
const HOCH = 150, RAMPE = 0.22, SPAWN = 2.4, TOR = 0.4, SPH = 110, SPD = 0.8, BALKEN = 230;
let s = null, raf = null, letzte = 0, W = 0, H = 0;
const lade = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch (e) { return f; } };
let muenzen = lade("lateinMuenzen", 0), rekord = lade("lateinLaufRekord", 0);
let liste = lade("lateinLaufListe", []), stat = lade("lateinLaufStat", { r: 0, f: 0 });
const speicher = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const zufall = a => a[Math.floor(Math.random() * a.length)];
const mischen = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const G = 1500;
function springen() { s.rutsch = 0; s.nachRutsch = false; s.vy = Math.sqrt(2 * G * SPH); s.boden = false; s.koy = 0; s.puffer = 0; s.fall = false; }

// Wortart aus der Schreibweise ableiten: N Substantiv, V Verb, A Adjektiv, S Sonstiges
function art(p) {
  const l = p[0];
  if (/\b[mfn]\.(\/[mfn]\.)?\s*$/.test(l)) return "N";
  if (/^(se\s)?[a-z]+(are|ere|ire|ari|eri|iri|ferre|esse|velle|nolle)\b/i.test(l) || /,\s*\w+o,\s*\w+/.test(l)) return "V";
  if (/,\s*-/.test(l)) return "A";
  return "S";
}
function hud() {
  $("hudMuenzen").textContent = s ? s.muenzen : 0;
  $("hudMeter").textContent = (s ? Math.floor(s.meter) : 0) + " m";
  $("spielStand").textContent = "Münzen gesamt: " + muenzen + " · Rekord: " + rekord + " m · Fragen: " + stat.r + " richtig, " + stat.f + " falsch";
}
function bestenliste() {
  $("spielListe").textContent = liste.length ? "Bestenliste\n" + liste.map((e, i) => (i + 1) + ". " + e.m + " m · " + e.k + " Münzen · " + e.d).join("\n") : "";
}
function tafel(text, knopf) {
  $("spielText").textContent = text; $("spielStart").textContent = knopf;
  $("spielTafel").classList.remove("versteckt", "tot"); $("spielErgebnis").classList.add("versteckt"); bestenliste();
}
function frageWeg() { $("spielFrage").classList.add("versteckt"); }
function neu() {
  s = { bahn: 1, x: 1, dinge: [], y: 0, vy: 0, stuetz: 0, boden: true, koy: 0, puffer: 0, cam: 0, rutsch: 0, nachRutsch: false, fall: false, fx: [], frei: 1, belegt: [0, 0, 0], zeit: 0, naechste: 0.5, frageIn: 6 + Math.random() * 3, frage: null, muenzen: 0, meter: 0 };
  frageWeg(); hud();
}
// Die Spur s.frei bleibt ohne Zug, damit es immer einen Weg gibt.
function reihe() {
  const nachbar = zufall([0, 1, 2].filter(b => Math.abs(b - s.frei) === 1));
  if (Math.random() < 0.3 && s.belegt[nachbar] <= 0) { s.belegt[s.frei] = 0.5; s.frei = nachbar; }
  const offen = [0, 1, 2].filter(b => b !== s.frei && s.belegt[b] <= 0);
  if (offen.length && Math.random() < 0.75) {
    const bahn = zufall(offen), len = 0.5 + Math.random() * 0.7, rampe = Math.random() < 0.45;
    s.dinge.push({ art: "zug", bahn, z: SPAWN, len, rampe, farbe: zufall([0, 1, 2]) });
    if (rampe) for (let z = 0.1; z < len; z += 0.12) s.dinge.push({ art: "muenze", bahn, z: SPAWN + z, h: 1 });
    s.belegt[bahn] = len + 0.45;
  }
  const w = Math.random();
  if (w < 0.5 && s.belegt[s.frei] <= 0) {
    // 1 niedrige Mauer (springen oder rutschen), 2 hohe Mauer unten zu (nur springen), 3 Stange oben zu (nur rutschen)
    const typ = zufall(["huerde", "huerde", "balken", "balken", "tor"]);
    s.dinge.push({ art: typ, bahn: s.frei, z: SPAWN });
    // Münzenspur als Köder vor der Barriere
    if (Math.random() < 0.5) for (let i = 1; i <= 3; i++) s.dinge.push({ art: "muenze", bahn: s.frei, z: SPAWN + i * 0.09, h: 0 });
  }
  else for (let i = 0; i < 3; i++) s.dinge.push({ art: "muenze", bahn: s.frei, z: SPAWN + i * 0.07, h: 0 });
  s.belegt[s.frei] = Math.max(s.belegt[s.frei], 0.3);
}
function frageStarten() {
  let l = wortliste();
  if (!l.length) l = alleWoerter();
  if (!l.length) { s.frageIn = 6; return; }
  let r = Math.random() * l.reduce((a, p) => a + gewicht(p), 0);
  const wort = l.find(p => (r -= gewicht(p)) <= 0) || l[0], a = art(wort);
  const alle = alleWoerter().filter(p => p[1] !== wort[1]);
  const gleich = [...new Set(alle.filter(p => art(p) === a).map(p => p[1]))];
  const rest = [...new Set(alle.map(p => p[1]))].filter(t => !gleich.includes(t));
  const falsche = mischen(gleich).concat(mischen(rest)).slice(0, 2);
  const wahl = mischen([wort[1], ...falsche]);
  s.frage = { wort, wahl, richtig: wahl.indexOf(wort[1]), z: TOR, alter: 0, dauer: Math.max(3.5, 6 - s.zeit / 60) };
  $("spielWort").textContent = wort[0];
  $("spielFrage").classList.remove("versteckt");
}
function werten(richtig) {
  const wort = s.frage.wort;
  richtig ? stat.r++ : stat.f++; speicher("lateinLaufStat", stat);
  s.frage = null; frageWeg();
  s.frageIn = 6 + Math.random() * 3; s.naechste = 1;
  if (richtig) { sammeln(10); meldung("Richtig! +10 Münzen"); }
  else ende("Falsche Bahn.\n" + wort[0] + " = " + wort[1]);
}
function sammeln(n) { s.muenzen += n; muenzen += n; speicher("lateinMuenzen", muenzen); hud(); }
function ende(text) {
  const m = Math.floor(s.meter), k = s.muenzen, neuerRekord = m > rekord;
  if (neuerRekord) { rekord = m; speicher("lateinLaufRekord", m); }
  liste.push({ m, k, d: new Date().toLocaleDateString("de-DE", { day: "numeric", month: "numeric" }) });
  liste = liste.sort((a, b) => b.m - a.m).slice(0, 5); speicher("lateinLaufListe", liste);
  stopp(); frageWeg(); s = null; hud();
  tafel(text, "Nochmal laufen");
  $("spielTafel").classList.add("tot"); $("spielErgebnis").classList.remove("versteckt");
  $("endeMeter").textContent = m + " m"; $("endeMuenzen").textContent = k;
  $("endeRekord").textContent = neuerRekord ? "🏆 Neuer Rekord!" : "Rekord: " + rekord + " m";
}
function schritt(dt) {
  s.zeit += dt;
  const tempo = Math.min(1.6, 0.65 + s.zeit / 150);
  s.meter += dt * tempo * 20;
  $("hudMeter").textContent = Math.floor(s.meter) + " m";
  s.x += (s.bahn - s.x) * Math.min(1, dt * 22);
  s.rutsch = Math.max(0, s.rutsch - dt);
  s.fx = s.fx.filter(f => (f.t += dt) < 0.55);
  if (s.frage) {
    s.frage.alter += dt; s.frage.z -= dt * TOR / s.frage.dauer;
    if (s.frage.z <= 0) { werten(s.bahn === s.frage.richtig); if (!s) return; }
  } else {
    s.frageIn -= dt; s.naechste -= dt;
    if (s.frageIn <= 0) { if (!s.dinge.length) frageStarten(); }
    else if (s.naechste <= 0 && s.frageIn > 3.5) { reihe(); s.naechste = 0.6 / tempo; }
  }
  s.belegt = s.belegt.map(v => v - dt * tempo);
  let stuetz = 0;
  for (const d of s.dinge) {
    d.z -= dt * tempo;
    if (d.bahn !== s.bahn) continue;
    if (d.art === "zug") {
      if (d.rampe && d.z > 0 && d.z <= RAMPE) stuetz = Math.max(stuetz, (1 - d.z / RAMPE) * HOCH);
      else if (d.z <= 0 && d.z + d.len > 0) {
        if (s.y < 0.8 * HOCH) { ende("Gegen den Zug gelaufen."); return; }
        stuetz = HOCH;
      }
    } else if (d.z <= 0.03 && d.z > -0.08 && !d.weg) {
      if (d.art === "muenze") {
        if ((s.y > 0.5 * HOCH) === (d.h === 1)) { d.weg = true; sammeln(1); const q = punkt(d.bahn, d.z); s.fx.push({ x: q.x, y: q.y - (30 + (d.h || 0) * HOCH) * q.p, t: 0 }); }
      } else if (d.art === "balken") {
        if (!(s.rutsch > 0)) { ende("Gegen die Stange gelaufen."); return; }
      } else if (d.art === "tor") {
        if (s.y < 60) { ende("Gegen das Tor gelaufen."); return; }
      } else if (s.y < 45 && !(s.rutsch > 0)) { ende("Über die Hürde gestolpert."); return; }
    }
  }
  // Schwerkraft: weiches Fallen, kurzer Nachsprung nach dem Verlassen des Bodens
  s.stuetz = stuetz;
  s.vy -= (s.fall ? 5200 : G) * dt; s.y += s.vy * dt;
  if (s.y <= stuetz && s.vy <= 0) {
    if (!s.boden && s.nachRutsch) { s.rutsch = 0.6; s.nachRutsch = false; } s.y = stuetz; s.vy = 0; s.boden = true; s.koy = 0.15; s.fall = false; }
  else { s.boden = false; s.koy = Math.max(0, s.koy - dt); }
  s.puffer = Math.max(0, s.puffer - dt);
  if (s.puffer > 0 && (s.boden || s.koy > 0)) springen();
  s.cam += (Math.min(s.y, HOCH) / HOCH * 50 - s.cam) * Math.min(1, dt * 6);
  s.dinge = s.dinge.filter(d => d.z + (d.len || 0) > -0.25 && !d.weg);
}
// Perspektive: z = 1 ist weit weg, z = 0 beim Läufer
function punkt(bahn, z) {
  const p = 1 / (1 + 3 * Math.max(z, -0.25));
  return { x: W / 2 + (bahn - 1) * W * 0.31 * p, y: H * 0.3 + H * 0.56 * p, p };
}
function ecke(bahn, z, h) { const q = punkt(bahn, z); return [q.x, q.y - h * q.p]; }
function flaeche(farbe, ...pkt) { c.fillStyle = farbe; c.beginPath(); pkt.forEach(p => c.lineTo(...p)); c.fill(); }
function block(x, y, w, h, farbe, r = 4) { c.fillStyle = farbe; c.beginPath(); c.roundRect(x - w / 2, y - h, w, h, r); c.fill(); c.strokeStyle = "#0003"; c.lineWidth = 1; c.stroke(); }
function kreis(x, y, r, farbe) { c.fillStyle = farbe; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
const blende = z => Math.max(0, Math.min(1, (SPAWN - z) / 0.8));
function kulisse() {
  const hz = H * 0.3, t = s ? s.zeit : 0;
  const himmel = c.createLinearGradient(0, -120, 0, hz);
  himmel.addColorStop(0, "#2f6fc4"); himmel.addColorStop(0.7, "#8fc4ee"); himmel.addColorStop(1, "#ffe2b0");
  c.fillStyle = himmel; c.fillRect(0, -120, W, hz + 120);
  const sonne = c.createRadialGradient(W * 0.78, hz * 0.6, 4, W * 0.78, hz * 0.6, 80);
  sonne.addColorStop(0, "#fffbe0"); sonne.addColorStop(0.25, "#fff1b0"); sonne.addColorStop(1, "#fff1b000");
  c.fillStyle = sonne; c.fillRect(0, 0, W, hz);
  for (let i = 0; i < 4; i++) {
    const x = ((i * 130 + t * 6) % (W + 120)) - 60, y = 18 + (i * 29) % 50;
    for (const [dx, r] of [[0, 14], [16, 18], [34, 13]]) kreis(x + dx, y, r, "#ffffffcc");
  }
  for (let i = 0; i < 12; i++) block(i * W / 10, hz, W / 12, 14 + (i * 53) % 34, "#a89bb4", 2);
  for (let i = 0; i < 9; i++) { const hh = 18 + (i * 37) % 40; block(i * W / 8 + 8, hz, W / 10, hh, "#c9876b", 2); block(i * W / 8 + 8, hz - hh, W / 10 + 4, 4, "#a8503a", 1); }
  const boden = c.createLinearGradient(0, hz, 0, H);
  boden.addColorStop(0, "#dcc496"); boden.addColorStop(1, "#b09462");
  c.fillStyle = boden; c.fillRect(0, hz, W, H - hz);
  const dunst = c.createLinearGradient(0, hz - 30, 0, hz + 50);
  dunst.addColorStop(0, "#ffe2b000"); dunst.addColorStop(0.5, "#ffe2b0bb"); dunst.addColorStop(1, "#ffe2b000");
  c.fillStyle = dunst; c.fillRect(0, hz - 30, W, 80);
  const lauf = s ? (s.meter / 20) % 0.2 : 0;
  for (let b = 0; b < 3; b++) {
    flaeche("#7d6e5a", ecke(b - 0.42, 3, 0), ecke(b + 0.42, 3, 0), ecke(b + 0.42, -0.25, 0), ecke(b - 0.42, -0.25, 0));
    for (let z = 2.8 - lauf; z > -0.25; z -= 0.2) flaeche("#5d4a36", ecke(b - 0.36, z, 0), ecke(b + 0.36, z, 0), ecke(b + 0.36, z - 0.05, 0), ecke(b - 0.36, z - 0.05, 0));
    for (const r of [-0.22, 0.22]) flaeche("#f0f0f6", ecke(b + r - 0.02, 3, 2), ecke(b + r + 0.02, 3, 2), ecke(b + r + 0.02, -0.25, 2), ecke(b + r - 0.02, -0.25, 2));
  }
  for (let z = 2.7 - (s ? (s.meter / 20) % 0.45 : 0); z > -0.2; z -= 0.45) for (const b of [-0.95, 2.95]) {
    const q = punkt(b, z); c.globalAlpha = blende(z);
    block(q.x, q.y, 26 * q.p, 170 * q.p, "#f1e8d8"); block(q.x - 5 * q.p, q.y, 5 * q.p, 170 * q.p, "#d8cbb2", 0);
    block(q.x, q.y - 170 * q.p, 44 * q.p, 14 * q.p, "#d8cbb2"); block(q.x, q.y, 40 * q.p, 12 * q.p, "#d8cbb2");
  }
  c.globalAlpha = 1;
}
function hohesTor(d) {
  const l = d.bahn - 0.42, r = d.bahn + 0.42, z = d.z, hh = 95;
  flaeche("#0003", ecke(l, z, 0), ecke(r, z, 0), ecke(r, z - 0.05, 0), ecke(l, z - 0.05, 0));
  flaeche("#d8cbb2", ecke(l, z, 0), ecke(r, z, 0), ecke(r, z, hh), ecke(l, z, hh));
  for (let i = 0; i < 7; i++) { const a = l + (r - l) * i / 7; flaeche(i % 2 ? "#c9ba9c" : "#e6dcc6", ecke(a, z, 0), ecke(a + (r - l) / 7, z, 0), ecke(a + (r - l) / 7, z, hh), ecke(a, z, hh)); }
  flaeche("#b32626", ecke(l - 0.03, z, hh), ecke(r + 0.03, z, hh), ecke(r + 0.03, z, hh + 14), ecke(l - 0.03, z, hh + 14));
}
function balken(d) {
  const l = d.bahn - 0.42, r = d.bahn + 0.42, z = d.z;
  flaeche("#0003", ecke(l, z, 0), ecke(r, z, 0), ecke(r, z - 0.05, 0), ecke(l, z - 0.05, 0));
  c.strokeStyle = "#4a4a52"; c.lineCap = "butt"; c.lineWidth = 7 * punkt(0, z).p + 2;
  for (const x of [l, r]) { c.beginPath(); c.moveTo(...ecke(x, z, 0)); c.lineTo(...ecke(x, z, 125)); c.stroke(); }
  for (let i = 0; i < 8; i++) {
    const a = l + (r - l) * i / 8, b = l + (r - l) * (i + 1) / 8;
    flaeche(i % 2 ? "#ffffff" : "#e0342b", ecke(a, z, 58), ecke(b, z, 58), ecke(b, z, 122), ecke(a, z, 122));
  }
}
function zug(d) {
  const v = Math.max(d.z, -0.25), h = d.z + d.len, l = d.bahn - 0.4, r = d.bahn + 0.4;
  const [front, seite, dach] = [["#d64541", "#9e2f2c", "#ee7b6f"], ["#2f7fc1", "#1f5785", "#69aee3"], ["#3f9b63", "#2b6b44", "#72c492"]][d.farbe];
  flaeche("#0003", ecke(l - 0.06, h, 0), ecke(r + 0.06, h, 0), ecke(r + 0.06, v, 0), ecke(l - 0.06, v, 0));
  if (d.bahn !== 1) {
    const k = d.bahn === 0 ? r : l;
    flaeche(seite, ecke(k, h, 0), ecke(k, h, HOCH), ecke(k, v, HOCH), ecke(k, v, 0));
    flaeche("#ffffff35", ecke(k, h, 28), ecke(k, h, 40), ecke(k, v, 40), ecke(k, v, 28));
    for (let z = d.z + 0.1; z < h - 0.12; z += 0.2) { // Fenster fest am Zug
      if (z + 0.11 < -0.25) continue;
      const a = Math.max(z, -0.25);
      flaeche("#cfe8f5", ecke(k, a, 75), ecke(k, a, 115), ecke(k, z + 0.11, 115), ecke(k, z + 0.11, 75));
    }
  }
  flaeche(dach, ecke(l, h, HOCH), ecke(r, h, HOCH), ecke(r, v, HOCH), ecke(l, v, HOCH));
  const q = punkt(d.bahn, d.z), w = W * 0.248 * q.p;
  block(q.x, q.y, w, HOCH * q.p, front, 8 * q.p);
  block(q.x, q.y - 20 * q.p, w, 12 * q.p, "#ffffff66", 0);
  block(q.x, q.y - 128 * q.p, w * 0.9, 10 * q.p, "#00000033", 3 * q.p);
  block(q.x, q.y - 85 * q.p, w * 0.75, 50 * q.p, "#cfe8f5", 6 * q.p);
  for (const x of [-0.3, 0.3]) kreis(q.x + x * w, q.y - 30 * q.p, 7 * q.p, "#ffe9a0");
  if (d.rampe && d.z > -0.25) {
    const n = d.z - RAMPE, nz = Math.max(n, -0.25), hn = HOCH * (nz - n) / RAMPE;
    flaeche("#d9a441", ecke(l, d.z, HOCH), ecke(r, d.z, HOCH), ecke(r, nz, hn), ecke(l, nz, hn));
    for (let t = 0.2; t < 1; t += 0.2) {
      const zz = n + t * RAMPE; if (zz < -0.25) continue;
      flaeche("#8a5f1c", ecke(l, zz, t * HOCH), ecke(r, zz, t * HOCH), ecke(r, zz, t * HOCH - 5), ecke(l, zz, t * HOCH - 5));
    }
  }
}
function muenze(d) {
  const q = punkt(d.bahn, d.z), y = q.y - (30 + (d.h || 0) * HOCH) * q.p, r = 19 * q.p;
  const dreh = Math.abs(Math.cos(s.zeit * 5 + d.bahn * 2 + d.z * 6));
  c.fillStyle = "#d99a00"; c.beginPath(); c.ellipse(q.x, y, r * dreh + 1.5, r, 0, 0, 7); c.fill();
  c.fillStyle = "#ffd84d"; c.beginPath(); c.ellipse(q.x, y, (r * 0.7) * dreh + 1, r * 0.7, 0, 0, 7); c.fill();
}
function tor() {
  const f = s.frage, z = f.z, farben = ["#3f7fc1", "#8a5cc2", "#d98a2b"];
  c.globalAlpha = Math.min(1, f.alter / 0.5); c.strokeStyle = "#6b4a2f"; c.lineCap = "round";
  for (let b = 0; b < 4; b++) {
    const q = punkt(b - 0.5, z); c.lineWidth = 3 + 6 * q.p;
    c.beginPath(); c.moveTo(...ecke(b - 0.5, z, 0)); c.lineTo(...ecke(b - 0.5, z, BALKEN)); c.stroke();
  }
  const p0 = punkt(1, z).p; c.lineWidth = 6 + 10 * p0;
  c.beginPath(); c.moveTo(...ecke(-0.5, z, BALKEN)); c.lineTo(...ecke(2.5, z, BALKEN)); c.stroke();
  f.wahl.forEach((t, b) => {
    const [x, y] = ecke(b, z, BALKEN), w = W * 0.31 * p0 * 0.94, hs = w * 0.72, fs = Math.max(9, Math.min(14, w * 0.14));
    block(x, y + hs + 4, w, hs, farben[b], 8); block(x, y + hs, w - 6, hs - 6, "#fff", 6);
    c.fillStyle = "#1f2a24"; c.font = "600 " + fs + "px system-ui"; c.textAlign = "center"; c.textBaseline = "middle";
    const zeilen = [""];
    for (const wort of t.split(" ")) { const pr = (zeilen.at(-1) + " " + wort).trim(); if (c.measureText(pr).width <= w - 10) zeilen[zeilen.length - 1] = pr; else zeilen.push(wort); }
    const n = zeilen.filter(Boolean).slice(0, 4);
    n.forEach((l, i) => c.fillText(l, x, y + hs * 0.5 + 3 + (i - (n.length - 1) / 2) * (fs + 2), w - 8));
  });
  c.globalAlpha = 1;
}
function laeufer() {
  const q = punkt(s.x, 0), basis = q.y - s.stuetz, y = q.y - s.y, bein = Math.sin(s.zeit * 16) * 8 * (s.boden ? 1 : 0.3);
  c.fillStyle = "#0004"; c.beginPath(); c.ellipse(q.x, basis, 22, 6, 0, 0, 7); c.fill();
  c.save();
  if (s.rutsch > 0) { c.translate(q.x, y); c.scale(1.25, 0.5); c.translate(-q.x, -y); }
  for (const i of [-1, 1]) { block(q.x + i * 9, y + i * bein / 2, 11, 26, "#e8b890", 5); block(q.x + i * 9, y + i * bein / 2, 13, 8, "#6b4a2f", 3); }
  block(q.x, y - 20, 36, 42, "#f4efe4", 10);
  flaeche("#b32626", [q.x - 16, y - 58], [q.x + 16, y - 58], [q.x + 24 + bein / 2, y - 18], [q.x - 24 + bein / 2, y - 18]);
  for (const i of [-1, 1]) block(q.x + i * 22, y - 30 - i * bein / 2.5, 8, 24, "#e8b890", 4);
  kreis(q.x, y - 75, 15, "#e8b890"); kreis(q.x, y - 79, 13, "#5a3a22");
  c.strokeStyle = "#6fae3c"; c.lineWidth = 4; c.beginPath(); c.arc(q.x, y - 77, 13, 3.4, 6); c.stroke();
  c.restore();
}
function funken() {
  for (const f of s.fx) {
    const k = f.t / 0.55, y = f.y - 40 * k;
    c.globalAlpha = 1 - k;
    for (let i = 0; i < 6; i++) { const w = i * 1.05; kreis(f.x + Math.cos(w) * 34 * k, y + Math.sin(w) * 34 * k, 3.5 * (1 - k) + 1, "#ffd84d"); }
    c.fillStyle = "#fff6c2"; c.font = "700 16px system-ui"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText("+1", f.x, y - 16 - 10 * k);
  }
  c.globalAlpha = 1;
}
function zeichnen() {
  c.save();
  if (s) c.translate(0, s.cam); // Kamera hebt sich mit dem Läufer
  kulisse();
  if (!s) { c.restore(); return; }
  const mitte = d => Math.abs(d.bahn - 1), tief = d => d.art === "zug" ? d.z + d.len : d.z;
  for (const d of [...s.dinge].sort((a, b) => mitte(b) - mitte(a) || tief(b) - tief(a))) {
    c.globalAlpha = blende(d.z);
    if (d.art === "zug") zug(d);
    else if (d.art === "muenze") muenze(d);
    else if (d.art === "balken") balken(d);
    else if (d.art === "tor") hohesTor(d);
    else { const q = punkt(d.bahn, d.z), w = W * 0.24 * q.p; block(q.x, q.y, w, 36 * q.p, "#fff"); block(q.x + w * 0.2, q.y, w * 0.25, 36 * q.p, "#c0392b", 1); block(q.x - w * 0.3, q.y, w * 0.25, 36 * q.p, "#c0392b", 1); }
  }
  c.globalAlpha = 1;
  if (s.frage) tor();
  laeufer(); funken();
  c.restore();
  const v = c.createRadialGradient(W / 2, H * 0.55, H * 0.35, W / 2, H * 0.55, H * 0.85);
  v.addColorStop(0, "#00000000"); v.addColorStop(1, "#00000055"); c.fillStyle = v; c.fillRect(0, 0, W, H);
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
  hud(); bestenliste(); zeichnen();
};
function steuern(richtung) {
  if (!s || raf === null) return;
  if (richtung === "hoch") { if (s.boden || s.koy > 0) springen(); else s.puffer = 0.15; }
  else if (richtung === "runter") { if (s.boden) s.rutsch = 0.6; else { s.fall = true; s.nachRutsch = true; s.vy = Math.min(s.vy, -600); } }
  else s.bahn = Math.max(0, Math.min(2, s.bahn + (richtung === "links" ? -1 : 1)));
}
let a = null;
const feld = $("spielFeld");
feld.addEventListener("pointerdown", e => a = { x: e.clientX, y: e.clientY });
feld.addEventListener("pointermove", e => {
  if (!a) return;
  const dx = e.clientX - a.x, dy = e.clientY - a.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) return;
  if (Math.abs(dx) > Math.abs(dy)) steuern(dx < 0 ? "links" : "rechts"); else steuern(dy < 0 ? "hoch" : "runter");
  a = null;
});
document.addEventListener("keydown", e => { const r = { ArrowLeft: "links", ArrowRight: "rechts", ArrowUp: "hoch", ArrowDown: "runter" }[e.key]; if (r) steuern(r); });
document.addEventListener("visibilitychange", () => { if (document.hidden) spielPause(); });
$("spielStart").onclick = start;
function voll(an) {
  const f = $("spielFeld"), ein = an ?? !f.classList.contains("voll");
  f.classList.toggle("voll", ein);
  try {
    if (ein) { const r = (f.requestFullscreen || f.webkitRequestFullscreen)?.call(f); r?.catch?.(() => {}); }
    else if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  } catch (e) {}
  setTimeout(spielZeigen, 60);
}
$("spielVoll").onclick = () => voll();
$("spielVoll").addEventListener("pointerdown", e => e.stopPropagation());
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && $("spielFeld").classList.contains("voll")) voll(false); });
window.addEventListener("resize", () => { if (!$("ansichtSpiel").classList.contains("versteckt")) spielZeigen(); });
$("tabSpiel").onclick = () => { ansicht("Spiel"); spielZeigen(); };
})();
