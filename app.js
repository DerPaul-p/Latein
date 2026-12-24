const VERSION = "4.9";
document.getElementById("version").textContent = "Version " + VERSION;

if (Object.keys(DATEN).length === 0) {
  document.getElementById("fehler").style.display = "block";
}


const ALLE = "Alle Themen";
const MERK = "★ Gemerkte Wörter";
let gemerkt = new Set(JSON.parse(localStorage.getItem("lateinMerk") || "[]"));
let thema = ALLE;

let aktuell = null;
let umgedreht = false;
let gesperrt = false;
let serieRichtig = 0;

let lern = JSON.parse(localStorage.getItem("lateinLern") || "{}");
let streak = JSON.parse(localStorage.getItem("lateinStreak") || '{"tage":[],"rekord":0}');

const karte = document.getElementById("karte");
const rahmen = document.getElementById("rahmen");

function speichern() {
  localStorage.setItem("lateinLern", JSON.stringify(lern));
  localStorage.setItem("lateinStreak", JSON.stringify(streak));
  localStorage.setItem("lateinTage", JSON.stringify(tageslog));
}
function eintrag(p) {
  const k = p[0];
  if (!lern[k]) lern[k] = { r: 0, f: 0, s: 0 };
  return lern[k];
}
function gewicht(p) {
  const e = lern[p[0]];
  if (!e) return 4;
  return Math.max(1, 4 - e.s);
}

// ---- Streak ----
function fmt(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function heute() { return fmt(new Date()); }
function tagMinus(datum, n) { const [y, m, t] = datum.split("-").map(Number); return fmt(new Date(y, m - 1, t - n)); }
function streakLaenge() {
  const tage = new Set(streak.tage);
  let start = heute();
  if (!tage.has(start)) start = tagMinus(start, 1);
  let n = 0;
  while (tage.has(tagMinus(start, n))) n++;
  return n;
}
const ZIEL = 5;
let zeitraum = "gesamt";
let tageslog = JSON.parse(localStorage.getItem("lateinTage") || "{}");
function kurz(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
function logEintrag(key, richtig) {
  const d = heute();
  if (!tageslog[d]) tageslog[d] = { r: 0, f: 0, w: [] };
  const l = tageslog[d];
  if (richtig) l.r++; else l.f++;
  const k = kurz(key);
  if (!l.w.includes(k)) l.w.push(k);
}
function heutigeAnzahl() { return streak.zaehler && streak.zaehler.datum === heute() ? streak.zaehler.n : 0; }
function tagesziel() {
  const geschafft = streak.tage.includes(heute());
  const n = geschafft ? ZIEL : Math.min(heutigeAnzahl(), ZIEL);
  const f = document.getElementById("tzFuell");
  f.style.width = (n * 100 / ZIEL) + "%";
  f.classList.toggle("fertig", geschafft);
  document.getElementById("tzText").textContent = geschafft ? "✓ Tagesziel geschafft, deine Streak ist sicher" : "Heute: " + n + " von " + ZIEL + " Karten für die Streak";
}
function tagVermerken() {
  const h = heute();
  if (!streak.zaehler || streak.zaehler.datum !== h) streak.zaehler = { datum: h, n: 0 };
  streak.zaehler.n++;
  const neu = streak.zaehler.n >= ZIEL && !streak.tage.includes(h);
  if (neu) streak.tage.push(h);
  const n = streakLaenge();
  if (n > streak.rekord) streak.rekord = n;
  return neu;
}
function streakAnzeigen(puls) {
  const n = streakLaenge();
  const geuebt = streak.tage.includes(heute());
  let text = n === 0 ? "Noch keine Streak. Beantworte heute " + ZIEL + " Karten!" : "🔥 " + n + (n === 1 ? " Tag" : " Tage") + " in Folge";
  if (n > 0 && !geuebt) text += " (noch " + Math.max(0, ZIEL - heutigeAnzahl()) + " Karten heute, damit sie bleibt)";
  const el = document.getElementById("streak");
  el.textContent = text;
  if (puls) { el.classList.remove("puls"); void el.offsetWidth; el.classList.add("puls"); }
  tagesziel();
}

// ---- Meldung und Konfetti ----
let meldungTimer = null;
function meldung(text) {
  const m = document.getElementById("meldung");
  m.textContent = text;
  m.classList.add("zeigen");
  clearTimeout(meldungTimer);
  meldungTimer = setTimeout(() => m.classList.remove("zeigen"), 1800);
}
const cv = document.getElementById("konfetti");
const cx = cv.getContext("2d");
let teile = [];
let laeuft = false;
function groesse() { cv.width = window.innerWidth; cv.height = window.innerHeight; }
window.addEventListener("resize", groesse);
groesse();
function konfetti() {
  const farben = ["#4caf72", "#f4c542", "#e57373", "#5aa9e6", "#b57edc"];
  for (let i = 0; i < 90; i++) {
    teile.push({ x: cv.width / 2, y: cv.height * 0.45, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 14 - 4, g: 0.35, s: 5 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: farben[Math.floor(Math.random() * farben.length)], l: 90 + Math.random() * 40 });
  }
  if (!laeuft) { laeuft = true; requestAnimationFrame(zeichne); }
}
function zeichne() {
  cx.clearRect(0, 0, cv.width, cv.height);
  teile.forEach(t => {
    t.vy += t.g; t.x += t.vx; t.y += t.vy; t.r += t.vr; t.l--;
    cx.save(); cx.translate(t.x, t.y); cx.rotate(t.r);
    cx.globalAlpha = Math.max(0, Math.min(1, t.l / 30));
    cx.fillStyle = t.c; cx.fillRect(-t.s / 2, -t.s / 2, t.s, t.s * 0.6);
    cx.restore();
  });
  teile = teile.filter(t => t.l > 0 && t.y < cv.height + 20);
  if (teile.length) requestAnimationFrame(zeichne); else { laeuft = false; cx.clearRect(0, 0, cv.width, cv.height); }
}

// ---- Lernen ----
function alleWoerter() {
  const gesehen = new Set(), aus = [];
  Object.values(DATEN).flat().forEach(p => { if (!gesehen.has(p[0])) { gesehen.add(p[0]); aus.push(p); } });
  return aus;
}
function listeFuer(t) {
  if (t === ALLE) return alleWoerter();
  if (t === MERK) return alleWoerter().filter(p => gemerkt.has(p[0]));
  return DATEN[t] || [];
}
function wortliste() { return listeFuer(thema); }
function merkAnzahl() { return alleWoerter().filter(p => gemerkt.has(p[0])).length; }
function merkOptionen() {
  ["thema", "listeThema"].forEach(id => {
    const o = Array.from(document.getElementById(id).options).find(x => x.value === MERK);
    if (o) o.textContent = MERK + " (" + merkAnzahl() + ")";
  });
}
function merkStatus() {
  const an = !!aktuell && gemerkt.has(aktuell[0]);
  const b = document.getElementById("merk");
  b.textContent = an ? "★" : "☆";
  b.classList.toggle("an", an);
}
function merkUmschalten(key) {
  const neu = !gemerkt.has(key);
  if (neu) gemerkt.add(key); else gemerkt.delete(key);
  localStorage.setItem("lateinMerk", JSON.stringify(Array.from(gemerkt)));
  merkOptionen();
  merkStatus();
  return neu;
}
function leerKarte() {
  aktuell = null;
  gesperrt = true;
  umgedreht = false;
  karte.classList.remove("dreht");
  rahmen.classList.remove("zieht");
  rahmen.style.transform = "";
  rahmen.style.opacity = "";
  document.getElementById("tintRichtig").style.opacity = 0;
  document.getElementById("tintFalsch").style.opacity = 0;
  const v = document.getElementById("vorne");
  v.classList.add("leer");
  rahmen.classList.add("sofort"); karte.classList.add("sofort");
  void rahmen.offsetWidth;
  rahmen.classList.remove("sofort"); karte.classList.remove("sofort");
  v.textContent = Object.keys(DATEN).length === 0 ? "Keine Wörter geladen" : (thema === MERK ? "Noch nichts gemerkt. Tippe bei einem Wort auf ☆." : "In diesem Thema sind keine Wörter.");
  document.getElementById("hinten").textContent = "";
  document.getElementById("hintenLat").textContent = "";
  merkStatus();
  stand();
}
function naechste() {
  const liste = wortliste();
  if (!liste || liste.length === 0) { leerKarte(); return; }
  const gesamt = liste.reduce((a, p) => a + gewicht(p), 0);
  let r = Math.random() * gesamt;
  aktuell = null;
  for (const p of liste) { r -= gewicht(p); if (r <= 0) { aktuell = p; break; } }
  if (!aktuell) aktuell = liste[0];
  umgedreht = false;
  gesperrt = false;
  karte.classList.remove("dreht");
  rahmen.classList.remove("zieht");
  rahmen.style.transform = "";
  rahmen.style.opacity = "";
  document.getElementById("tintRichtig").style.opacity = 0;
  document.getElementById("tintFalsch").style.opacity = 0;
  document.getElementById("vorne").classList.remove("leer");
  const [frage, loesung] = einst.deutschLatein ? [aktuell[1], aktuell[0]] : [aktuell[0], aktuell[1]];
  document.getElementById("vorne").textContent = frage;
  document.getElementById("hinten").textContent = loesung;
  document.getElementById("hintenLat").textContent = frage;
  merkStatus();
  rahmen.classList.add("sofort"); karte.classList.add("sofort");
  void rahmen.offsetWidth;
  rahmen.classList.remove("sofort"); karte.classList.remove("sofort");
  rahmen.classList.remove("rein"); void rahmen.offsetWidth; rahmen.classList.add("rein");
  stand();
}
function stand() {
  const liste = wortliste();
  const sicher = liste.filter(p => lern[p[0]] && lern[p[0]].s >= 3).length;
  document.getElementById("stand").textContent = sicher + " von " + liste.length + " sicher gelernt";
  document.getElementById("fortschritt").style.width = (liste.length ? sicher * 100 / liste.length : 0) + "%";
}
function umdrehen() {
  if (umgedreht || gesperrt) return;
  umgedreht = true;
  karte.classList.add("dreht");
}
function antwort(richtig) {
  if (gesperrt || !aktuell) return;
  gesperrt = true;
  const e = eintrag(aktuell);
  if (richtig) { e.r++; e.s = Math.min(3, e.s + 1); serieRichtig++; } else { e.f++; e.s = 0; serieRichtig = 0; }
  logEintrag(aktuell[0], richtig);
  const neuerTag = tagVermerken();
  speichern();
  streakAnzeigen(neuerTag);
  if (neuerTag && streakLaenge() <= 1) meldung("🔥 Tagesziel geschafft, deine Streak startet!");
  if (neuerTag && streakLaenge() > 1) meldung("🔥 " + streakLaenge() + " Tage in Folge!");
  rahmen.classList.add(richtig ? "blitzRichtig" : "blitzFalsch");
  setTimeout(() => rahmen.classList.remove("blitzRichtig", "blitzFalsch"), 500);
  if (richtig && serieRichtig > 0 && serieRichtig % 5 === 0) { konfetti(); meldung(serieRichtig + " richtig in Folge!"); }
  rahmen.classList.remove("zieht");
  rahmen.style.opacity = "0";
  rahmen.style.transform = "translateX(" + (richtig ? 120 : -120) + "%) rotate(" + (richtig ? 10 : -10) + "deg)";
  setTimeout(naechste, 240);
}

// ---- Wischen: der Rahmen wandert, nicht die gedrehte Karte ----
let startX = null, startY = null, dx = 0, bewegt = false;
const buehne = document.getElementById("buehne");
buehne.addEventListener("touchstart", e => {
  if (gesperrt) return;
  startX = e.touches[0].clientX; startY = e.touches[0].clientY; dx = 0; bewegt = false; hoch = false;
  rahmen.classList.add("zieht");
}, { passive: true });
buehne.addEventListener("touchmove", e => {
  if (startX === null || gesperrt) return;
  dx = e.touches[0].clientX - startX;
  const dy = e.touches[0].clientY - startY;
  if (!bewegt && !hoch && dy < -14 && Math.abs(dy) > Math.abs(dx)) { hoch = true; }
  if (hoch) { hochZiehen(dy); return; }
  if (!bewegt && Math.abs(dx) < 10) return;
  if (!bewegt && Math.abs(dy) > Math.abs(dx)) { startX = null; rahmen.classList.remove("zieht"); return; }
  bewegt = true;
  rahmen.style.transform = "translateX(" + dx + "px) rotate(" + (dx / 18) + "deg)";
  const st = Math.min(1, Math.abs(dx) / 140);
  document.getElementById("tintRichtig").style.opacity = dx > 0 ? st : 0;
  document.getElementById("tintFalsch").style.opacity = dx < 0 ? st : 0;
}, { passive: true });
buehne.addEventListener("touchend", () => {
  if (startX === null) return;
  if (hoch) { hoch = false; startX = null; haltAbbrechen(); rahmen.classList.remove("zieht"); rahmen.style.transform = ""; return; }
  startX = null;
  rahmen.classList.remove("zieht");
  if (bewegt && Math.abs(dx) > 90) { antwort(dx > 0); }
  else {
    rahmen.style.transform = "";
    document.getElementById("tintRichtig").style.opacity = 0;
    document.getElementById("tintFalsch").style.opacity = 0;
    if (!bewegt) umdrehen();
  }
  bewegt = false;
});
karte.addEventListener("click", () => { if (!("ontouchstart" in window)) umdrehen(); });

// ---- Überspringen: Karte hochziehen und ca. 1 Sekunde halten ----
let hoch = false, haltTimer = null, haltStart = 0;
const HALT_MS = 1000, HOCH_PX = 70;
function hochZiehen(dy) {
  const y = Math.max(-110, Math.min(0, dy));
  rahmen.style.transform = "translateY(" + y + "px) scale(" + (1 + y / 1200) + ")";
  if (dy < -HOCH_PX && !haltStart) { haltStart = 1; skipStart(); }
  else if (dy >= -HOCH_PX && haltStart) { haltAbbrechen(); }
}
function skipStart() {
  document.getElementById("skipHinweis").classList.add("zeigen");
  const f = document.getElementById("skipFuell");
  f.classList.remove("laeuft"); void f.offsetWidth; f.classList.add("laeuft");
  haltTimer = setTimeout(() => { haltTimer = null; ueberspringen(); }, HALT_MS);
}
function haltAbbrechen() {
  clearTimeout(haltTimer); haltTimer = null; haltStart = 0;
  document.getElementById("skipHinweis").classList.remove("zeigen");
  document.getElementById("skipFuell").classList.remove("laeuft");
}
function ueberspringen() {
  if (gesperrt) return;
  gesperrt = true; hoch = false; startX = null; haltStart = 0;
  document.getElementById("skipHinweis").classList.remove("zeigen");
  document.getElementById("skipFuell").classList.remove("laeuft");
  rahmen.classList.remove("zieht");
  rahmen.style.opacity = "0";
  rahmen.style.transform = "translateY(-120%) scale(0.9)";
  setTimeout(naechste, 240);
}
buehne.addEventListener("touchcancel", () => {
  if (hoch) { hoch = false; haltAbbrechen(); }
  startX = null; rahmen.classList.remove("zieht"); rahmen.style.transform = "";
});

// ---- Statistik ----
function statistikZeigen() {
  let r = 0, f = 0, geuebt = 0, sicher = 0;
  const alle = alleWoerter();
  alle.forEach(p => {
    const e = lern[p[0]];
    if (e && (e.r + e.f) > 0) geuebt++;
    if (e && e.s >= 3) sicher++;
  });
  let tw = geuebt;
  if (zeitraum === "gesamt") { Object.values(lern).forEach(e => { r += e.r; f += e.f; }); }
  else {
    const ids = new Set();
    const tage = zeitraum === "tag" ? [heute()] : [0, 1, 2, 3, 4, 5, 6].map(i => tagMinus(heute(), i));
    tage.forEach(d => { const l = tageslog[d]; if (l) { r += l.r; f += l.f; l.w.forEach(x => ids.add(x)); } });
    tw = ids.size;
  }
  const gesamt = r + f;
  const prozent = gesamt === 0 ? 0 : Math.round(r * 100 / gesamt);
  document.getElementById("sAbgefragt").textContent = gesamt;
  document.getElementById("sBearbeitet").textContent = zeitraum === "gesamt" ? geuebt + " von " + alle.length : tw;
  document.getElementById("sRichtig").textContent = r;
  document.getElementById("sFalsch").textContent = f;
  document.getElementById("sProzent").textContent = prozent + " %";
  document.getElementById("sBalken").style.width = prozent + "%";
  document.getElementById("sKann").textContent = "Insgesamt: " + sicher + " Wörter sitzen sicher, " + (alle.length - sicher) + " noch nicht";
  document.getElementById("sStreak").textContent = streakLaenge() + " Tage";
  document.getElementById("sRekord").textContent = "Rekord: " + streak.rekord + " Tage";
}

// ---- Wörterübersicht ----
function listeZeigen() {
  const t = document.getElementById("listeThema").value;
  const sort = document.getElementById("listeSort").value;
  let liste = listeFuer(t).slice();
  const zahl = p => { const e = lern[p[0]]; return e ? e.r + e.f : 0; };
  const fehl = p => { const e = lern[p[0]]; return e ? e.f : 0; };
  if (sort === "alpha") liste.sort((a, b) => a[0].localeCompare(b[0], "la"));
  if (sort === "falsch") liste.sort((a, b) => fehl(b) - fehl(a) || a[0].localeCompare(b[0], "la"));
  if (sort === "neu") liste.sort((a, b) => zahl(a) - zahl(b) || a[0].localeCompare(b[0], "la"));
  const koerper = document.getElementById("listeKoerper");
  koerper.innerHTML = "";
  liste.forEach(p => {
    const e = lern[p[0]] || { r: 0, f: 0 };
    const tr = document.createElement("tr");
    const c0 = document.createElement("td"); c0.className = "z";
    const sb = document.createElement("button");
    sb.className = "stern" + (gemerkt.has(p[0]) ? " an" : "");
    sb.textContent = gemerkt.has(p[0]) ? "★" : "☆";
    sb.onclick = () => {
      merkUmschalten(p[0]);
      if (t === MERK) { listeZeigen(); } else { const an = gemerkt.has(p[0]); sb.textContent = an ? "★" : "☆"; sb.classList.toggle("an", an); }
    };
    c0.appendChild(sb);
    const c1 = document.createElement("td"); c1.textContent = p[0]; c1.title = p[1];
    const c2 = document.createElement("td"); c2.className = "z"; c2.textContent = e.r + e.f;
    const c3 = document.createElement("td"); c3.className = "z ok"; c3.textContent = e.r;
    const c4 = document.createElement("td"); c4.className = "z" + (e.f > 0 ? " schlecht" : ""); c4.textContent = e.f;
    tr.append(c0, c1, c2, c3, c4);
    koerper.appendChild(tr);
  });
}

// ---- Ansichten ----
function ansicht(name) {
  ["Lernen", "Spiel", "Stats", "Liste", "Einst"].forEach(n => {
    const el = document.getElementById("ansicht" + n);
    el.classList.toggle("versteckt", n !== name);
    if (n === name) { el.classList.remove("ansicht"); void el.offsetWidth; el.classList.add("ansicht"); }
    document.getElementById("tab" + n).classList.toggle("aktiv", n === name);
  });
  if (name !== "Spiel" && window.spielPause) spielPause();
  if (name === "Stats") statistikZeigen();
  if (name === "Liste") listeZeigen();
}

// ---- Aufbau ----
function optionen(select) {
  [ALLE, MERK].concat(Object.keys(DATEN)).forEach(k => { const o = document.createElement("option"); o.value = k; o.textContent = k === MERK ? MERK + " (" + merkAnzahl() + ")" : k; select.appendChild(o); });
}
optionen(document.getElementById("thema"));
optionen(document.getElementById("listeThema"));

document.getElementById("thema").onchange = e => { thema = e.target.value; serieRichtig = 0; naechste(); };
document.getElementById("listeThema").onchange = listeZeigen;
document.getElementById("listeSort").onchange = listeZeigen;
document.getElementById("gewusst").onclick = () => antwort(true);
document.getElementById("nicht").onclick = () => antwort(false);
document.getElementById("merk").onclick = () => {
  if (!aktuell) return;
  const neu = merkUmschalten(aktuell[0]);
  const b = document.getElementById("merk");
  b.classList.remove("puls"); void b.offsetWidth; b.classList.add("puls");
  if (neu) meldung("★ Gemerkt");
};
document.getElementById("reset").onclick = () => { if (confirm("Lernstand und Streak wirklich zurücksetzen? Deine Lesezeichen bleiben erhalten.")) { lern = {}; tageslog = {}; streak = { tage: [], rekord: 0 }; speichern(); streakAnzeigen(); naechste(); meldung("Lernstand zurückgesetzt"); } };
document.getElementById("tabLernen").onclick = () => ansicht("Lernen");
document.getElementById("tabStats").onclick = () => ansicht("Stats");
document.getElementById("tabListe").onclick = () => ansicht("Liste");

// ---- Einstellungen ----
let einst = { dunkel: false, hinweise: true, deutschLatein: false };
try { Object.assign(einst, JSON.parse(localStorage.getItem("lateinEinst") || "{}")); } catch (e) {}
function einstAnwenden() {
  document.documentElement.classList.toggle("dunkel", !!einst.dunkel);
  document.body.classList.toggle("ohneHinweise", !einst.hinweise);
  document.getElementById("swDunkel").classList.toggle("an", !!einst.dunkel);
  document.getElementById("swHinweise").classList.toggle("an", !!einst.hinweise);
  document.getElementById("swRichtung").classList.toggle("an", !!einst.deutschLatein);
  try { localStorage.setItem("lateinEinst", JSON.stringify(einst)); } catch (e) {}
}
document.getElementById("swDunkel").onclick = () => { einst.dunkel = !einst.dunkel; einstAnwenden(); };
document.getElementById("swHinweise").onclick = () => { einst.hinweise = !einst.hinweise; einstAnwenden(); };
document.getElementById("swRichtung").onclick = () => { einst.deutschLatein = !einst.deutschLatein; einstAnwenden(); naechste(); };
document.getElementById("tabEinst").onclick = () => ansicht("Einst");
einstAnwenden();
document.querySelectorAll("#zeitTabs button").forEach(b => b.onclick = () => {
  zeitraum = b.dataset.z;
  document.querySelectorAll("#zeitTabs button").forEach(x => x.classList.toggle("aktiv", x === b));
  statistikZeigen();
});

streakAnzeigen();
naechste();
