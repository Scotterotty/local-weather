"use strict";
// Earthquakes near you: anything felt nearby in the last day, the last week's quakes, how many there were in the past
// year, and the biggest ones on record. Data from the USGS earthquake catalog (free, no key, updated within minutes).
// Real early warning (seconds before shaking) comes only from USGS ShakeAlert through Android's own Earthquake Alerts
// and the MyShake app; no other app may send it, so this says so plainly.
// Depends on helpers from index.html: $, esc, units, current, termBtn, TERMS, TERM_ORDER, scaleList, store, getJSON,
// fmtTime, secOpen, secSummary.

const QK_API = "https://earthquake.usgs.gov/fdsnws/event/1/";
const QK_NEAR_KM = 160;          // "nearby" for the week list and the yearly count (about 100 miles)
const QK_HIST_KM = 150;          // big quakes on record
// The panel and its reference parts start closed (the panel opens by itself after a felt quake).
["quakes", "qkyear", "qkbig", "qkwarn"].forEach((k) => SEC_START_CLOSED.add(k));
const quakes = { el: null, key: null, week: null, year: null, big: null, loading: false, at: 0 };

const qkRad = (d) => d * Math.PI / 180;
function qkDistKm(lat1, lon1, lat2, lon2) {
  const a = Math.sin(qkRad(lat2 - lat1) / 2) ** 2 + Math.cos(qkRad(lat1)) * Math.cos(qkRad(lat2)) * Math.sin(qkRad(lon2 - lon1) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}
function qkBearing(lat1, lon1, lat2, lon2) {
  const y = Math.sin(qkRad(lon2 - lon1)) * Math.cos(qkRad(lat2));
  const x = Math.cos(qkRad(lat1)) * Math.sin(qkRad(lat2)) - Math.sin(qkRad(lat1)) * Math.cos(qkRad(lat2)) * Math.cos(qkRad(lon2 - lon1));
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}
const qkDir = (deg) => ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(deg / 45) % 8];
const qkDist = (km) => units === "F" ? `${Math.max(1, Math.round(km / 1.609344))} mi` : `${Math.max(1, Math.round(km))} km`;
const qkMag = (m) => m == null ? "?" : (Math.round(m * 10) / 10).toFixed(1);

// Would people near you have felt it? Small quakes are felt only close by; big ones a long way off.
function qkFelt(mag, km) {
  return mag != null && ((mag >= 2.5 && km <= 30) || (mag >= 3.5 && km <= 100) || (mag >= 4.5 && km <= 250) || (mag >= 6 && km <= 500));
}
// What a magnitude feels like, in a few words (the same rows as the "Magnitude" explanation).
const QK_SCALE = [
  ["Under 2.5", "Almost never felt. Seismographs pick up thousands of these"],
  ["2.5 to 3.9", "Often felt nearby, like a big truck rumbling past"],
  ["4 to 4.9", "Felt by most people around, rattles windows and dishes. Little or no damage"],
  ["5 to 5.9", "Strong. Can knock things off shelves and damage weaker buildings"],
  ["6 to 6.9", "Very strong. Damage across a city-sized area"],
  ["7 and up", "Major. Serious damage over a wide region"]
];
const qkScaleIdx = (m) => m == null ? -1 : m < 2.5 ? 0 : m < 4 ? 1 : m < 5 ? 2 : m < 6 ? 3 : m < 7 ? 4 : 5;
const qkSays = (m) => { const i = qkScaleIdx(m); return i < 0 ? "" : QK_SCALE[i][1]; };

function qkAgo(ms) {
  const s = (Date.now() - ms) / 1000;
  if (s < 90) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) { const h = Math.round(s / 3600); return `${h} hour${h === 1 ? "" : "s"} ago`; }
  const d = Math.round(s / 86400);
  return d === 1 ? "yesterday" : `${d} days ago`;
}
const qkWhen = (ms) => { const d = new Date(ms); return `${d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}, ${fmtTime(d)}`; };

// ---------- data ----------
function qkParse(gj, lat, lon) {
  return (gj?.features || []).filter((f) => f?.properties && f.geometry?.coordinates).map((f) => {
    const p = f.properties, [qlon, qlat, depth] = f.geometry.coordinates;
    const km = qkDistKm(lat, lon, qlat, qlon);
    return { id: f.id, mag: p.mag, place: p.place || "Unknown place", time: p.time, url: p.url, felt: p.felt, mmi: p.mmi,
      tsunami: p.tsunami, alert: p.alert, depth, km, dir: qkDir(qkBearing(lat, lon, qlat, qlon)) };
  });
}
async function loadQuakes(lat, lon) {
  const now = Date.now(), base = { latitude: lat.toFixed(3), longitude: lon.toFixed(3), format: "geojson" };
  const q = (o) => new URLSearchParams({ ...base, ...o });
  const iso = (ms) => new Date(ms).toISOString().slice(0, 19);
  // Last 7 days: everything 2.5+ within ~100 miles, plus bigger ones farther out that people here could have felt.
  const weekP = getJSON(`${QK_API}query?${q({ starttime: iso(now - 7 * 864e5), maxradiuskm: 500, minmagnitude: 2.5, orderby: "time", limit: 200 })}`);
  const yearP = getJSON(`${QK_API}count?${q({ starttime: iso(now - 365 * 864e5), maxradiuskm: QK_NEAR_KM, minmagnitude: 2.5 })}`).catch(() => null);
  // The biggest on record changes rarely: keep it a month.
  const bk = `lw.quakes.big.${lat.toFixed(1)},${lon.toFixed(1)}`, cached = store.get(bk);
  const bigP = cached && now - cached.at < 30 * 864e5 ? Promise.resolve(cached.gj)
    : getJSON(`${QK_API}query?${q({ starttime: "1900-01-01", maxradiuskm: QK_HIST_KM, minmagnitude: 5, orderby: "magnitude", limit: 8 })}`)
        .then((gj) => { store.set(bk, { at: now, gj: { features: gj.features.map((f) => ({ id: f.id, properties: { mag: f.properties.mag, place: f.properties.place, time: f.properties.time, url: f.properties.url }, geometry: f.geometry })) } }); return gj; })
        .catch(() => null);
  const [week, year, big] = await Promise.all([weekP, yearP, bigP]);
  const all = qkParse(week, lat, lon);
  return {
    week: all.filter((e) => e.km <= QK_NEAR_KM || qkFelt(e.mag, e.km)),
    year: year && typeof year.count === "number" ? year.count : null,
    big: big ? qkParse(big, lat, lon) : null
  };
}

// ---------- view ----------
function quakesPanel() {
  if (quakes.el) return quakes.el;
  const el = document.createElement("section");
  el.className = "panel quakes";
  el.setAttribute("aria-label", "Earthquakes");
  quakes.el = el;
  return el;
}

const qkBadge = (m) => `<span class="qk-mag qk-m${Math.max(0, qkScaleIdx(m))}">${qkMag(m)}</span>`;
function qkRow(e, showYear) {
  const when = showYear ? new Date(e.time).getFullYear() : qkAgo(e.time);
  return `<a class="qk-row" href="${esc(e.url)}" target="_blank" rel="noopener">${qkBadge(e.mag)}
    <span class="qk-txt"><span class="qk-place">${esc(e.place)}</span>
    <span class="qk-sub">${!showYear && qkFelt(e.mag, e.km) ? `<span class="qk-tag">Likely felt here</span> ` : ""}${qkDist(e.km)} ${e.dir} of you · ${esc(String(when))}${!showYear && e.depth != null ? ` · ${qkDist(e.depth)} deep` : ""}</span></span></a>`;
}

function renderQuakes() {
  const el = quakes.el;
  if (!el) return;
  const W = quakes.week;
  const recentFelt = (W || []).filter((e) => qkFelt(e.mag, e.km) && Date.now() - e.time < 864e5).sort((a, b) => b.mag - a.mag)[0];
  // Open by itself after a quake people here would have felt in the last day.
  const open = recentFelt ? " open" : secOpen("quakes");
  let html = `<details class="alm-all" data-sec="quakes"${open}>%%SUMMARY%%<div class="alm-body">`;

  if (!W) {
    html += `<p class="hint">${quakes.loading ? "Checking the USGS earthquake catalog…" : "Earthquake info needs a connection to load."}</p>`;
    el.innerHTML = (html + `</div></details>`).replace("%%SUMMARY%%", secSummary("Earthquakes", ""));
    return;
  }

  if (recentFelt) {
    const e = recentFelt;
    html += `<div class="qk-felt"><div class="k">Felt nearby · ${qkAgo(e.time)}</div>
      <p class="qk-head">${termBtn("magnitude", `Magnitude ${qkMag(e.mag)}`)}, ${qkDist(e.km)} ${e.dir} of you</p>
      <p>${esc(e.place)}, at ${fmtTime(new Date(e.time))}${e.depth != null ? `, ${qkDist(e.depth)} ${termBtn("epicenter", "deep")}` : ""}. ${esc(qkSays(e.mag))}.</p>
      ${e.felt ? `<p>${e.felt.toLocaleString()} ${e.felt === 1 ? "person has" : "people have"} told the USGS they felt it.</p>` : ""}
      ${e.mag >= 4 ? `<p>Smaller ${termBtn("aftershock", "aftershocks")} often follow. If shaking starts, ${termBtn("dropcover", "drop, cover and hold on")}.</p>` : ""}
      ${e.tsunami ? `<p>This one was in or near the ocean. Check <a href="https://www.tsunami.gov" target="_blank" rel="noopener">tsunami.gov</a> for any tsunami message.</p>` : ""}</div>`;
  }

  // 1. The last week
  const shown = W.slice(0, 8);
  html += `<details class="alm-sec" data-sec="qkweek"${secOpen("qkweek")}><summary><h3>The last 7 days</h3></summary>
    <p class="hint">Quakes of ${termBtn("magnitude", "magnitude")} 2.5 or more within ${units === "F" ? "100 miles" : "160 km"}, plus bigger ones farther away. The distance is to the ${termBtn("epicenter", "epicenter")}. Tap one for the USGS page.</p>
    ${shown.length ? `<div class="qk-list">${shown.map((e) => qkRow(e)).join("")}</div>${W.length > shown.length ? `<p class="hint">and ${W.length - shown.length} more.</p>` : ""}`
      : `<p>None this week. Quiet weeks are normal, even in earthquake country.</p>`}</details>`;

  // 2. The past year
  if (quakes.year != null) {
    const n = quakes.year, wk = n / 52;
    const rate = n === 0 ? "" : wk >= 1.5 ? `That's about ${Math.round(wk)} a week. ` : n >= 12 ? `That's about ${Math.round(n / 12)} a month. ` : "";
    html += `<details class="alm-sec" data-sec="qkyear"${secOpen("qkyear")}><summary><h3>The past year <span class="qk-count">${n.toLocaleString()}</span></h3></summary>
      <p><b>${n.toLocaleString()}</b> quake${n === 1 ? "" : "s"} of magnitude 2.5 or more within ${units === "F" ? "100 miles" : "160 km"} of you. ${rate}${n > 0 ? "Most were too small or too far away to notice." : ""}</p></details>`;
  }

  // 3. Biggest on record
  const B = quakes.big;
  html += `<details class="alm-sec" data-sec="qkbig"${secOpen("qkbig")}><summary><h3>Biggest on record nearby${B && B.length ? ` <span class="qk-count">${qkMag(B[0].mag)}</span>` : ""}</h3></summary>`;
  if (B && B.length) html += `<p class="hint">Magnitude 5 or more within ${units === "F" ? "95 miles" : "150 km"}, since 1900. Older ones were measured with fewer instruments, so their sizes are rougher.</p>
    <div class="qk-list">${B.map((e) => qkRow(e, true)).join("")}</div>`;
  else html += `<p>${B ? `No quakes of magnitude 5 or more within ${units === "F" ? "95 miles" : "150 km"} since 1900.` : "Couldn't load the history right now."}</p>`;
  html += `</details>`;

  // 4. Warnings, honestly
  html += `<details class="alm-sec" data-sec="qkwarn"${secOpen("qkwarn")}><summary><h3>Warnings before the shaking</h3></summary>
    <p>${termBtn("shakealert", "Earthquake early warning")} can give a few seconds' notice before shaking reaches you. In the US it reaches phones only through:</p>
    <p><b>Android's own Earthquake Alerts</b>, on by default: Settings › Safety & emergency › Earthquake alerts (on some phones, Settings › Location › Earthquake alerts).</p>
    <p><b>The <a href="https://myshake.berkeley.edu" target="_blank" rel="noopener">MyShake</a> app</b> on iPhone and iPad, and Wireless Emergency Alerts for big quakes.</p>
    <p>No other app is allowed to send these early warnings. ${NATIVE_APP ? "Sunnyloha notifies you right after a quake you'd likely feel, usually within a few minutes, with what it was and where. Change that in Settings." : "In the Sunnyloha Android app you also get a notification right after a quake you'd likely feel."}</p></details>`;
  html += `</div></details>`;

  const last = W[0];
  const peek = recentFelt ? `<b>Felt nearby: ${qkMag(recentFelt.mag)}</b>, ${qkAgo(recentFelt.time)}`
    : last ? `Latest ${qkMag(last.mag)}, ${qkDist(last.km)} ${last.dir}, ${qkAgo(last.time)}` : "None nearby this week";
  el.innerHTML = html.replace("%%SUMMARY%%", secSummary("Earthquakes", peek));
}

async function refreshQuakes() {
  if (!current) return;
  const key = `${current.lat.toFixed(2)},${current.lon.toFixed(2)}`;
  // Re-check at most every 5 minutes for the same place.
  if (quakes.key === key && (quakes.loading || (quakes.week && Date.now() - quakes.at < 5 * 6e4))) { renderQuakes(); return; }
  if (quakes.key !== key) Object.assign(quakes, { week: null, year: null, big: null });
  quakes.key = key; quakes.loading = true;
  renderQuakes();
  const { lat, lon } = current;
  const r = await loadQuakes(lat, lon).catch(() => null);
  if (quakes.key !== key) return;
  quakes.loading = false;
  if (r) Object.assign(quakes, r, { at: Date.now() });
  renderQuakes();
}

function mountQuakes() {
  const slot = $("quakesSlot");
  if (!slot) return;
  slot.replaceWith(quakesPanel());
  refreshQuakes();
}

// ---------- words ----------
Object.assign(TERMS, {
  magnitude: {
    title: "Magnitude",
    aka: "How big an earthquake is",
    what: "Magnitude measures how much energy an earthquake lets out, from what seismographs record. Each step up is a big jump: a magnitude 5 shakes the ground about 10 times harder than a 4 and releases about 32 times more energy. Size isn't the whole story, though. How much you feel depends on how far away it was, how deep it was, and the ground under you.",
    extra: () => scaleList(QK_SCALE, qkScaleIdx(quakes.week?.[0]?.mag)),
    nowLabel: "Most recent nearby",
    now: () => { const e = quakes.week?.[0]; return e ? `Magnitude ${qkMag(e.mag)}, ${qkDist(e.km)} ${e.dir} of you, ${qkAgo(e.time)}.` : null; }
  },
  epicenter: {
    title: "Epicenter and depth",
    aka: "Where an earthquake happened",
    what: "An earthquake starts underground where rocks along a fault suddenly slip. That starting point is the focus, or hypocenter. The epicenter is the spot on the surface straight above it, and it's what maps and distances use. Depth is how far down the slip started. In Southern California most quakes start 3 to 10 miles down. A shallow quake usually feels stronger close by; a deep one spreads gentler shaking over a wider area."
  },
  aftershock: {
    title: "Aftershocks",
    what: "Smaller quakes that follow a bigger one in the same area, as the rocks around the fault settle. They're most common in the first hours and days and slowly get rarer, but they can keep coming for months after a large quake. Now and then, what seemed like a big quake turns out to be a foreshock, and a bigger one follows."
  },
  shakealert: {
    title: "Earthquake early warning",
    aka: "ShakeAlert, run by the US Geological Survey",
    what: "Nobody can predict earthquakes. But once one starts, sensors near it detect the first, faster waves, and computers send an alert that can travel faster than the slower, stronger shaking. That gives people farther away a few seconds of warning, enough to drop, cover and hold on. If you're very close to the epicenter, the shaking may arrive before any alert. On Android phones it comes from the phone itself (Earthquake Alerts in Settings). On iPhone and iPad, use the MyShake app."
  },
  dropcover: {
    title: "Drop, cover and hold on",
    aka: "What to do when the shaking starts",
    what: "Drop onto your hands and knees so the shaking can't knock you down. Cover your head and neck with one arm, and crawl under a sturdy table or desk if one is close; otherwise get down next to an inside wall, away from windows. Hold on until the shaking stops. Don't run outside during shaking: most injuries happen from falling things and broken glass. In bed, stay there and cover your head with a pillow."
  }
});
TERM_ORDER.push("magnitude", "epicenter", "aftershock", "shakealert", "dropcover");
