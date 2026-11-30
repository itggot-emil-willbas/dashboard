"use strict";

const TZ = "Europe/Stockholm";
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const IMG = (id, w = 2000) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=70`;
const ICON = (sym) => `https://cdn.jsdelivr.net/gh/metno/weathericons@main/weather/svg/${sym}.svg`;

// ------------------------------------------------------------------ formatering
const fmt = {
  dayKey: (d) => new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d),
  hour: (d) => new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, hour: "2-digit" }).format(d),
  time: (d) => new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(d),
  weekday: (d) => new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, weekday: "long" }).format(d),
  wdShort: (d) => new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, weekday: "short" }).format(d).replace(".", ""),
  dateLong: (d) => new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" }).format(d),
  dateMed: (d) => new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" }).format(d),
  dateYear: (d) => new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, day: "numeric", month: "long", year: "numeric" }).format(d),
  dayMonth: (d) => new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, day: "numeric", month: "short" }).format(d),
  num: (n, dec = 0) => n == null ? "–" : n.toLocaleString("sv-SE", { minimumFractionDigits: dec, maximumFractionDigits: dec }),
  hourNum: (d) => +new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "numeric", hour12: false }).format(d) % 24,
};
const dateFromKey = (k) => new Date(k + "T12:00:00Z");
const daysBetween = (a, b) => Math.round((dateFromKey(b) - dateFromKey(a)) / 864e5);
function relDay(key) {
  const diff = daysBetween(fmt.dayKey(new Date()), key);
  if (diff === 0) return "idag";
  if (diff === 1) return "imorgon";
  return fmt.weekday(dateFromKey(key));
}
function isoWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
}
function sparkPath(vals, w = 300, h = 40, pad = 3) {
  const lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
  return vals.map((v, i) => `${i ? "L" : "M"}${(i / (vals.length - 1) * w).toFixed(1)},${(pad + (1 - (v - lo) / span) * (h - 2 * pad)).toFixed(1)}`).join("");
}

// ------------------------------------------------------------------ nedräkningar
function countdownParts(target) {
  let s = Math.max(0, Math.floor((target - Date.now()) / 1000));
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60); s -= m * 60;
  return { d, h, m, s };
}
function countdownHTML(target) {
  return `<div class="countdown" data-countdown="${target.toISOString()}">${cdInner(target)}</div>`;
}
function cdInner(target) {
  const p = countdownParts(target);
  return [["d", "dagar"], ["h", "tim"], ["m", "min"], ["s", "sek"]]
    .map(([k, l]) => `<div><b>${String(p[k]).padStart(k === "d" ? 1 : 2, "0")}</b><span>${l}</span></div>`).join("");
}
function tick() {
  const now = new Date();
  $("hero-clock").textContent = fmt.time(now);
  document.querySelectorAll("[data-countdown]").forEach((el) => { el.innerHTML = cdInner(new Date(el.dataset.countdown)); });
  document.querySelectorAll("[data-days]").forEach((el) => {
    const p = countdownParts(new Date(el.dataset.days));
    el.innerHTML = `${p.d} <small>dagar ${p.h} tim</small>`;
  });
}

// ------------------------------------------------------------------ hero
const HERO_IMG = { winter: "1704883425087-a424eeaf587d", spring: "1771607508623-1971c3f3bf7e", summer: "1698701680003-5272b37f57c0", autumn: "1698703302438-0e90680207ca" };
function renderHero(data) {
  const now = new Date();
  const m = now.getMonth() + 1;
  const season = m === 12 || m <= 2 ? "winter" : m <= 5 ? "spring" : m <= 8 ? "summer" : "autumn";
  $("hero").style.backgroundImage = `url('${IMG(HERO_IMG[season])}')`;
  const h = fmt.hourNum(now);
  $("hero-greeting").textContent = h < 5 ? "God natt" : h < 10 ? "God morgon" : h < 12 ? "God förmiddag" : h < 18 ? "God eftermiddag" : h < 23 ? "God kväll" : "God natt";
  $("hero-date").textContent = fmt.dateLong(now);
  $("hero-week").textContent = `Vecka ${isoWeek(now)}`;

  const nd = data.namedays?.[fmt.dayKey(now)];
  if (nd) {
    $("nameday-names").textContent = nd.names.join(" & ") || "–";
    const extra = [nd.flag && `🇸🇪 ${nd.flag}`, nd.holiday].filter(Boolean);
    const tomorrow = data.namedays[fmt.dayKey(new Date(now.getTime() + 864e5))];
    if (tomorrow) extra.push(`imorgon: ${tomorrow.names.join(" & ")}`);
    $("nameday-extra").textContent = extra.join(" · ");
  }
  const todayKey = fmt.dayKey(now);
  $("name-list").innerHTML = Object.entries(data.namedays || {}).filter(([k]) => k >= todayKey).slice(0, 7)
    .map(([k, v]) => `<li class="${k === todayKey ? "today" : ""}"><span>${relDay(k) === "idag" || relDay(k) === "imorgon" ? relDay(k) : fmt.wdShort(dateFromKey(k)) + " " + dateFromKey(k).getUTCDate()}</span><span>${esc(v.names.join(", ") || "–")}</span></li>`).join("");
}

// ------------------------------------------------------------------ väder
const SYM_SV = {
  clearsky: "Klart", fair: "Mest klart", partlycloudy: "Halvklart", cloudy: "Mulet", fog: "Dimma",
  lightrain: "Lätt regn", rain: "Regn", heavyrain: "Kraftigt regn",
  lightrainshowers: "Lätta regnskurar", rainshowers: "Regnskurar", heavyrainshowers: "Kraftiga regnskurar",
  lightsleet: "Lätt snöblandat regn", sleet: "Snöblandat regn", heavysleet: "Kraftigt snöblandat regn",
  lightsleetshowers: "Lätta byar av snöblandat regn", sleetshowers: "Byar av snöblandat regn", heavysleetshowers: "Kraftiga byar av snöblandat regn",
  lightsnow: "Lätt snöfall", snow: "Snöfall", heavysnow: "Kraftigt snöfall",
  lightsnowshowers: "Lätta snöbyar", snowshowers: "Snöbyar", heavysnowshowers: "Kraftiga snöbyar",
};
function symText(sym) {
  if (!sym) return "";
  let base = sym.replace(/_(day|night|polartwilight)$/, "");
  const thunder = base.endsWith("andthunder");
  base = base.replace(/andthunder$/, "");
  return (SYM_SV[base] || base) + (thunder ? " och åska" : "");
}
const windDir = (deg) => ["N", "NO", "O", "SO", "S", "SV", "V", "NV"][Math.round(((deg ?? 0) % 360) / 45) % 8];
const tempColor = (t) => t <= -10 ? "#7db7ff" : t <= 0 ? "#a8d4ff" : t <= 10 ? "#8ee3c8" : t <= 20 ? "#ffd166" : "#ff8a5c";

function dailySummary(series) {
  const days = new Map();
  for (const p of series) {
    const t = new Date(p.t);
    const k = fmt.dayKey(t);
    if (!days.has(k)) days.set(k, { key: k, pts: [] });
    days.get(k).pts.push({ ...p, date: t, hour: fmt.hourNum(t) });
  }
  return [...days.values()].map((d) => {
    const temps = d.pts.map((p) => p.temp).filter((x) => x != null);
    const mid = d.pts.reduce((best, p) => (Math.abs(p.hour - 13) < Math.abs(best.hour - 13) ? p : best), d.pts[0]);
    const snowPts = d.pts.filter((p) => p.sym && /snow|sleet/.test(p.sym) && (p.temp ?? 9) <= 1);
    return {
      key: d.key,
      min: Math.min(...temps), max: Math.max(...temps),
      precip: d.pts.reduce((s, p) => s + (p.precip || 0), 0),
      snow: snowPts.reduce((s, p) => s + (p.precip || 0), 0),
      wind: Math.max(...d.pts.map((p) => p.wind || 0)),
      gust: Math.max(...d.pts.map((p) => p.gust || 0)),
      thunder: Math.max(...d.pts.map((p) => p.thunder || 0)),
      thunderSym: d.pts.some((p) => p.sym && p.sym.includes("thunder")),
      sym: mid.sym || d.pts.find((p) => p.sym)?.sym,
      dir: mid.dir,
      hours: d.pts.length,
      complete: d.pts.length >= 4 || d.pts[0].h === 6,
    };
  });
}

function weatherAlerts(days) {
  const out = [];
  const add = (day, lvl, ico, title, text) => out.push({ day, lvl, ico, title, text });
  const today = fmt.dayKey(new Date());
  const future = days.filter((d) => d.key >= today && d.complete).slice(0, 8);
  future.forEach((d, i) => {
    const prev = future[i - 1];
    const when = relDay(d.key);
    if (prev) {
      const delta = (d.max + d.min) / 2 - (prev.max + prev.min) / 2;
      if (Math.abs(delta) >= 6)
        add(d.key, Math.abs(delta) >= 9 ? 3 : 2, delta > 0 ? "🌡️" : "🥶",
          delta > 0 ? `Kraftigt mildare ${when}` : `Temperaturen rasar ${when}`,
          `Dygnsmedel ${delta > 0 ? "+" : "−"}${fmt.num(Math.abs(delta), 0)} °C jämfört med dagen innan (${fmt.num(d.min)}…${fmt.num(d.max)} °C).`);
      if (prev.max < 0 && d.max > 2) add(d.key, 1, "💧", `Töväder ${when}`, `Plusgrader efter minusdygn – risk för slask.`);
    }
    if (d.max >= 27) add(d.key, 2, "🔥", `Värme ${when}`, `Upp mot ${fmt.num(d.max)} °C.`);
    if (d.min <= -12) add(d.key, 2, "❄️", `Sträng kyla ${when}`, `Ner mot ${fmt.num(d.min)} °C.`);
    if (d.snow >= 0.5) {
      const cm = d.snow; // ~1 mm nederbörd ≈ 1 cm snö
      add(d.key, cm >= 10 ? 3 : cm >= 3 ? 2 : 1, "🌨️", `${cm >= 10 ? "Rejält med snö" : cm >= 3 ? "Snö på väg" : "Lite snö"} ${when}`, `Omkring ${fmt.num(cm, 0) === "0" ? "<1" : fmt.num(cm, 0)} cm snö väntas.`);
    } else if (d.precip >= 15) {
      add(d.key, d.precip >= 30 ? 3 : 2, "🌧️", `Mycket nederbörd ${when}`, `${fmt.num(d.precip, 0)} mm under dygnet.`);
    }
    if (d.gust >= 21 || d.wind >= 14)
      add(d.key, d.gust >= 25 || d.wind >= 18 ? 3 : 2, "🌬️", `${d.wind >= 21 ? "Storm" : "Hård vind"} ${when}`, `Medelvind upp till ${fmt.num(d.wind)} m/s${d.gust ? `, byar ${fmt.num(d.gust)} m/s` : ""}.`);
    else if (d.gust >= 15)
      add(d.key, 1, "💨", `Byig vind ${when}`, `Byar upp mot ${fmt.num(d.gust)} m/s.`);
    if (d.thunder >= 25 || d.thunderSym)
      add(d.key, 2, "⛈️", `Åska ${when}`, d.thunder ? `Upp till ${fmt.num(d.thunder)} % risk för åska.` : "Åskskurar i prognosen.");
    if (d.min < 0 && d.max > 0 && d.precip >= 0.5 && d.snow < 0.5)
      add(d.key, 1, "⚠️", `Halkrisk ${when}`, `Nederbörd runt nollan (${fmt.num(d.min)}…${fmt.num(d.max)} °C).`);
  });
  return out.sort((a, b) => a.day.localeCompare(b.day) || b.lvl - a.lvl);
}

function renderWeather(data, cfg) {
  const w = data.weather;
  if (!w) return;
  $("yr-link").href = cfg.yr_url; $("hero-weather").href = cfg.yr_url;
  const now = Date.now();
  const upcoming = w.series.filter((p) => new Date(p.t).getTime() > now - 3600e3);
  const cur = upcoming[0];
  if (cur) {
    $("hero-temp").textContent = `${fmt.num(cur.temp)}°`;
    $("hero-wicon").src = ICON(cur.sym);
    $("hero-wdesc").textContent = `${symText(cur.sym)} · ${fmt.num(cur.wind)} m/s ${windDir(cur.dir)} · Nol`;
  }

  // timme för timme, närmaste 24 h
  $("hourly").innerHTML = upcoming.filter((p) => p.h === 1).slice(0, 24).map((p, i) => {
    const t = new Date(p.t);
    return `<div class="hour ${i === 0 ? "now" : ""}" title="${esc(symText(p.sym))}">
      <div class="t">${i === 0 ? "Nu" : fmt.hour(t)}</div>
      <img src="${ICON(p.sym)}" alt="${esc(symText(p.sym))}" loading="lazy">
      <div class="temp" style="color:${tempColor(p.temp)}">${fmt.num(p.temp)}°</div>
      <div class="pr">${p.precip ? fmt.num(p.precip, 1) : ""}</div>
    </div>`;
  }).join("");

  // dag för dag
  const days = dailySummary(w.series).filter((d) => d.key >= fmt.dayKey(new Date()) && d.complete);
  const alerts = weatherAlerts(dailySummary(w.series));
  const flagged = new Set(alerts.filter((a) => a.lvl >= 2).map((a) => a.day));
  const lo = Math.min(...days.map((d) => d.min)), hi = Math.max(...days.map((d) => d.max)), span = hi - lo || 1;
  $("daily").innerHTML = days.slice(0, 9).map((d) => {
    const l = (d.min - lo) / span * 100, r = (d.max - lo) / span * 100;
    return `<div class="day ${flagged.has(d.key) ? "flagged" : ""}" title="${esc(symText(d.sym))}">
      <span class="name">${relDay(d.key) === "idag" || relDay(d.key) === "imorgon" ? relDay(d.key) : fmt.wdShort(dateFromKey(d.key)) + " " + dateFromKey(d.key).getUTCDate()}</span>
      <img src="${ICON(d.sym)}" alt="${esc(symText(d.sym))}" loading="lazy">
      <div class="trange-wrap"><span class="lo">${fmt.num(d.min)}°</span>
        <div class="trange"><span style="left:${l}%;right:${100 - r}%;background:linear-gradient(90deg,${tempColor(d.min)},${tempColor(d.max)})"></span></div>
        <span class="hi">${fmt.num(d.max)}°</span></div>
      <span class="pr">${d.precip >= 0.1 ? fmt.num(d.precip, 1) + " mm" : ""}</span>
      <span class="wd">${fmt.num(d.wind)} m/s</span>
    </div>`;
  }).join("");
  $("weather-updated").textContent = `Prognos från MET Norway, uppdaterad ${fmt.time(new Date(w.updated))}. Gul markering = avvikande väder.`;

  // avvikande väder
  $("alerts").innerHTML = alerts.length
    ? alerts.map((a) => `<li class="alert lvl${a.lvl}"><span class="ico">${a.ico}</span><div><b>${esc(a.title)}</b><span>${esc(a.text)}</span></div></li>`).join("")
    : `<li class="alert calm"><span class="ico">😌</span><div><b>Inget ovanligt i sikte</b><span>Inga stora temperaturskiften, kraftig nederbörd, snö, hårda vindar eller åska de kommande dagarna.</span></div></li>`;
  $("hero-alerts").innerHTML = alerts.filter((a) => a.lvl >= 2).slice(0, 3)
    .map((a) => `<a href="#storm">${a.ico} ${esc(a.title)}</a>`).join("");
}

// ------------------------------------------------------------------ valuta
function renderFx(data) {
  const fx = data.fx;
  if (!fx) return;
  const h = fx.history;
  const last = h[h.length - 1], prev = h[h.length - 2];
  const monthAgoKey = fmt.dayKey(new Date(dateFromKey(last.d).getTime() - 30 * 864e5));
  const monthAgo = h.find((x) => x.d >= monthAgoKey) || h[0];
  $("fx-date").textContent = fmt.dateMed(dateFromKey(last.d));
  const NAMES = { EUR: ["€", "Euro"], USD: ["$", "US-dollar"], NOK: ["kr", "Norsk krona"] };
  const chg = (a, b) => {
    const p = (a - b) / b * 100;
    const cls = Math.abs(p) < 0.05 ? "flat" : p > 0 ? "up" : "down";
    return `<span class="${cls}">${p > 0 ? "▲" : p < 0 ? "▼" : "•"} ${fmt.num(Math.abs(p), 2)} %</span>`;
  };
  $("fx-rows").innerHTML = ["EUR", "USD", "NOK"].map((c) => {
    const dec = c === "NOK" ? 4 : 3;
    const vals = h.map((x) => x[c]).filter((v) => v != null);
    const up = last[c] >= vals[0];
    return `<div class="fx-row">
      <div class="fx-cur">${NAMES[c][0]} ${c}<small>${NAMES[c][1]}</small></div>
      <div>
        <div class="fx-val">${fmt.num(last[c], dec)}</div>
        <div class="fx-chg"><span class="nw">${chg(last[c], prev[c])} <span class="muted">dag</span></span> <span class="nw">${chg(last[c], monthAgo[c])} <span class="muted">30 d</span></span></div>
      </div>
      <svg class="spark" viewBox="0 0 120 40" preserveAspectRatio="none" aria-label="Senaste 45 dagarna">
        <path d="${sparkPath(vals, 120, 40)}" fill="none" stroke="${up ? "#5ee6a0" : "#ff7a7a"}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>
      </svg>
    </div>`;
  }).join("");
}

// ------------------------------------------------------------------ ukraina
const UA_LABELS = {
  personnel_units: "Personal", tanks: "Stridsvagnar", armoured_fighting_vehicles: "Pansarfordon",
  artillery_systems: "Artillerisystem", mlrs: "Raketartilleri (MLRS)", aa_warfare_systems: "Luftvärnssystem",
  planes: "Flygplan", helicopters: "Helikoptrar", uav_systems: "Drönare (operativa)",
  cruise_missiles: "Kryssningsrobotar", warships_cutters: "Fartyg och båtar", submarines: "Ubåtar",
  vehicles_fuel_tanks: "Fordon och tankbilar", special_military_equip: "Specialutrustning", atgm_srbm_systems: "Robotsystem (ATGM/SRBM)",
};
function renderUkraine(data) {
  const u = data.ukraine;
  if (!u) return;
  $("ua-personnel").textContent = "+" + fmt.num(u.increase.personnel_units);
  $("ua-day").textContent = `Krigets dag ${fmt.num(u.day)}`;
  $("ua-date").textContent = `Rapport ${fmt.dateMed(dateFromKey(u.date))}`;
  $("ua-source").href = u.resource;
  const tiles = ["artillery_systems", "tanks", "armoured_fighting_vehicles", "uav_systems"];
  $("ua-tiles").innerHTML = tiles.map((k) => `<div class="ua-tile"><b>+${fmt.num(u.increase[k])}</b><span>${UA_LABELS[k]}</span></div>`).join("");
  $("ua-table").innerHTML = `<tr><th>Kategori</th><th>Senaste dygnet</th><th>Totalt</th></tr>` +
    Object.keys(UA_LABELS).filter((k) => k in u.stats).map((k) =>
      `<tr><td>${UA_LABELS[k]}</td><td class="inc">${u.increase[k] ? "+" + fmt.num(u.increase[k]) : "–"}</td><td>${fmt.num(u.stats[k])}</td></tr>`).join("");
}

// ------------------------------------------------------------------ motorsport
function eventList(items) {
  return `<ul>${items.map((i) => `<li><span>${i.label}</span><span>${i.when}</span></li>`).join("")}</ul>`;
}
function renderF1(data) {
  const el = $("f1-content");
  const races = data.f1?.races || [];
  const now = Date.now();
  const idx = races.findIndex((r) => new Date(r.sessions[r.sessions.length - 1].t).getTime() + 2.5 * 3600e3 > now);
  if (idx < 0) {
    el.innerHTML = `<div class="race-name">Säsongen är slut</div><p class="race-place">Nästa års kalender dyker upp här så snart den publiceras.</p>`;
    return;
  }
  const r = races[idx];
  const raceStart = new Date(r.sessions.find((s) => s.main).t);
  const nextSession = r.sessions.find((s) => new Date(s.t).getTime() > now) || r.sessions[r.sessions.length - 1];
  const sessions = r.sessions.map((s) => {
    const t = new Date(s.t), len = (s.main ? 2.2 : s.name.startsWith("Träning") ? 1 : 1.1) * 3600e3;
    const state = t.getTime() + len < now ? "past" : t.getTime() <= now ? "live" : "";
    return `<li class="${s.main ? "main" : ""} ${state}"><span>${s.name}${state === "live" ? " · PÅGÅR" : ""}</span><time>${fmt.dateMed(t)} ${fmt.time(t)}</time></li>`;
  }).join("");
  const rest = races.slice(idx + 1);
  el.innerHTML = `
    <div><div class="race-name">${esc(r.name.replace(" Grand Prix", " GP"))}</div>
    <div class="race-place">Runda ${r.round} · ${esc(r.circuit)}, ${esc(r.locality)}</div></div>
    <div class="note">Nedräkning till ${nextSession.main ? "loppet" : esc(nextSession.name.toLowerCase())}</div>
    ${countdownHTML(new Date(nextSession.t))}
    <ul class="sessions">${sessions}</ul>
    <div class="note">Svensk tid. Loppstart ${fmt.dateLong(raceStart)} kl ${fmt.time(raceStart)}.</div>
    ${rest.length ? `<details class="dd"><summary>Resten av säsongen (${rest.length})</summary>${eventList(rest.map((x) => {
      const t = new Date(x.sessions.find((s) => s.main).t);
      return { label: `${x.round}. ${esc(x.name.replace(" Grand Prix", " GP"))}`, when: fmt.dayMonth(t) };
    }))}</details>` : ""}`;
}

function rangeText(a, b) {
  const s = dateFromKey(a), e = dateFromKey(b);
  return s.getUTCMonth() === e.getUTCMonth()
    ? `${s.getUTCDate()}–${fmt.dayMonth(e)}`
    : `${fmt.dayMonth(s)} – ${fmt.dayMonth(e)}`;
}
function renderWec(stat) {
  const el = $("wec-content");
  const today = fmt.dayKey(new Date());
  const ev = (stat?.wec?.events || []).filter((e) => e.end >= today);
  const races = ev.filter((e) => !e.test);
  if (!races.length) { el.innerHTML = `<div class="race-name">Ingen kalender</div><p class="race-place">Uppdatera site/static.json med nästa säsong.</p>`; return; }
  const r = races[0];
  const prologue = ev.find((e) => e.test && e.start < r.start);
  const start = new Date(r.start + "T00:00:00+01:00");
  el.innerHTML = `
    <div><div class="race-name">${esc(r.name)}</div>
    <div class="race-place">Runda ${r.round} · ${esc(r.place)} · ${rangeText(r.start, r.end)} ${r.start.slice(0, 4)}</div></div>
    <div class="note">Nedräkning till tävlingshelgen</div>
    ${countdownHTML(start)}
    ${r.sessions ? `<ul class="sessions">${r.sessions.map((s) => { const t = new Date(s.t); return `<li class="${s.main ? "main" : ""}"><span>${esc(s.name)}</span><time>${fmt.dateMed(t)} ${fmt.time(t)}</time></li>`; }).join("")}</ul>`
      : `<p class="note">Tidsschemat (träning, kval, start) publiceras av FIA WEC några veckor före loppet. ${prologue ? `Säsongen inleds med testet <b>Prologue</b> ${rangeText(prologue.start, prologue.end)}.` : ""}</p>`}
    <details class="dd"><summary>Hela säsongen (${races.length})</summary>${eventList(races.map((x) => ({ label: `${x.round}. ${esc(x.name)}`, when: rangeText(x.start, x.end) })))}</details>
    <a class="note" href="https://www.fiawec.com/en/calendar" target="_blank" rel="noopener">fiawec.com ↗</a>`;
}

const COUNTRY = / (France|Italy|Belgium|Germany|Spain|Great Britain|Netherlands|Hungary|Portugal|Austria)$/;
const stripCountry = (n) => n.replace(COUNTRY, "");
function renderGtwc(data) {
  const el = $("gtwc-content");
  const today = fmt.dayKey(new Date());
  const ev = (data.gtwc?.events || []).filter((e) => e.end >= today && e.cup !== "Test");
  if (!ev.length) { el.innerHTML = `<div class="race-name">Ingen kalender än</div>`; return; }
  const r = ev[0];
  const nextOf = (cup) => ev.find((e) => e.cup === cup);
  const endu = nextOf("Endurance Cup"), sprint = nextOf("Sprint Cup");
  const tag = (cup) => `<span class="cup ${cup === "Sprint Cup" ? "sprint" : ""}">${cup.replace(" Cup", "")}</span>`;
  el.innerHTML = `
    <div>${tag(r.cup)}<div class="race-name" style="margin-top:8px">${esc(stripCountry(r.name))}</div>
    <div class="race-place">Runda ${r.round} · ${esc((r.name.match(COUNTRY) || ["", ""])[1])} · ${rangeText(r.start, r.end)} ${r.start.slice(0, 4)}</div></div>
    <div class="note">Nedräkning till tävlingshelgen</div>
    ${countdownHTML(new Date(r.start + "T00:00:00+01:00"))}
    <ul class="sessions">
      ${endu ? `<li><span>Nästa Endurance Cup</span><time>${esc(stripCountry(endu.name))} · ${rangeText(endu.start, endu.end)}</time></li>` : ""}
      ${sprint ? `<li><span>Nästa Sprint Cup</span><time>${esc(stripCountry(sprint.name))} · ${rangeText(sprint.start, sprint.end)}</time></li>` : ""}
    </ul>
    <p class="note">Tidsschema för träning, kval och race publiceras inför varje helg.</p>
    <details class="dd"><summary>Hela säsongen (${ev.length})</summary>${eventList(ev.map((x) => ({ label: `${x.round}. ${esc(stripCountry(x.name))} <span class="muted">· ${x.cup.replace(" Cup", "")}</span>`, when: rangeText(x.start, x.end) })))}</details>
    <a class="note" href="${data.gtwc.source}" target="_blank" rel="noopener">gt-world-challenge-europe.com ↗</a>`;
}

// ------------------------------------------------------------------ månen
function moonName(p) {
  if (p < 7 || p > 353) return "Nymåne";
  if (p < 83) return "Tilltagande månskära";
  if (p < 97) return "Första kvarteret";
  if (p < 173) return "Tilltagande måne";
  if (p < 187) return "Fullmåne";
  if (p < 263) return "Avtagande måne";
  if (p < 277) return "Sista kvarteret";
  return "Avtagande månskära";
}
function moonSVG(p) {
  const r = 100, rx = Math.abs(Math.cos(p * Math.PI / 180)) * r;
  const waxing = p < 180;
  const outer = waxing ? 1 : 0;
  const term = waxing ? (p < 90 ? 0 : 1) : (p > 270 ? 1 : 0);
  const lit = `M0,${-r} A${r},${r} 0 0 ${outer} 0,${r} A${rx.toFixed(2)},${r} 0 0 ${term} 0,${-r}Z`;
  return `
    <defs>
      <radialGradient id="mg" cx="40%" cy="35%" r="75%"><stop offset="0" stop-color="#fffbea"/><stop offset=".7" stop-color="#e8e2cc"/><stop offset="1" stop-color="#bdb69e"/></radialGradient>
      <clipPath id="mc"><path d="${lit}"/></clipPath>
    </defs>
    <circle r="${r}" fill="#22252e"/>
    <circle r="${r}" fill="url(#mg)" clip-path="url(#mc)"/>
    <g clip-path="url(#mc)" fill="#a39d86" opacity=".35">
      <circle cx="-30" cy="-30" r="22"/><circle cx="20" cy="-45" r="14"/><circle cx="35" cy="10" r="26"/>
      <circle cx="-20" cy="35" r="16"/><circle cx="-55" cy="15" r="10"/><circle cx="10" cy="60" r="8"/>
    </g>
    <circle r="${r}" fill="none" stroke="rgba(255,255,255,.12)"/>`;
}
const LUNAR_KIND = { penumbral: "Halvskuggeförmörkelse", partial: "Partiell månförmörkelse", total: "Total månförmörkelse" };
const SOLAR_KIND = { partial: "Partiell solförmörkelse", annular: "Ringformig solförmörkelse", total: "Total solförmörkelse", hybrid: "Hybrid solförmörkelse" };

function renderMoon(cfg) {
  if (!window.Astronomy) { $("moon-phase").textContent = "Kunde inte ladda astronomibiblioteket"; return; }
  const A = window.Astronomy;
  const now = new Date();
  const obs = new A.Observer(cfg.lat, cfg.lon, 20);
  const p = A.MoonPhase(now);
  const illum = A.Illumination(A.Body.Moon, now).phase_fraction;
  $("moon-svg").innerHTML = moonSVG(p);
  $("moon-phase").textContent = moonName(p);
  $("moon-illum").textContent = `${fmt.num(illum * 100)} % belyst · ${fmt.num(p / 360 * 29.53, 1)} dagar sedan nymåne`;

  const full = A.SearchMoonPhase(180, now, 40).date;
  const nw = A.SearchMoonPhase(0, now, 40).date;
  const rise = A.SearchRiseSet(A.Body.Moon, obs, +1, now, 2);
  const set = A.SearchRiseSet(A.Body.Moon, obs, -1, now, 2);
  const daysTo = (d) => { const n = Math.round((d - now) / 864e5); return n === 0 ? "idag" : n === 1 ? "imorgon" : `om ${n} dagar`; };
  $("moon-kv").innerHTML = `
    <dt>Nästa fullmåne</dt><dd><b>${fmt.dateLong(full)}</b> kl ${fmt.time(full)} · ${daysTo(full)}</dd>
    <dt>Nästa nymåne</dt><dd>${fmt.dateLong(nw)} · ${daysTo(nw)}</dd>
    ${rise ? `<dt>Månen går upp</dt><dd>${fmt.dateMed(rise.date)} ${fmt.time(rise.date)}</dd>` : ""}
    ${set ? `<dt>Månen går ned</dt><dd>${fmt.dateMed(set.date)} ${fmt.time(set.date)}</dd>` : ""}`;

  // månförmörkelser
  const moonAlt = (t) => { const eq = A.Equator(A.Body.Moon, t, obs, true, true); return A.Horizon(t, obs, eq.ra, eq.dec, "normal").altitude; };
  let lunar = A.SearchLunarEclipse(now);
  const firstLunar = lunar;
  let visLunar = null;
  for (let i = 0; i < 30 && !visLunar; i++) {
    if (lunar.kind !== "penumbral" && moonAlt(lunar.peak) > 0) visLunar = lunar;
    else lunar = A.NextLunarEclipse(lunar.peak);
  }
  // solförmörkelser
  const solar = A.SearchGlobalSolarEclipse(now);
  let local = A.SearchLocalSolarEclipse(now, obs);
  for (let i = 0; i < 30 && local.peak.altitude <= 0; i++) local = A.NextLocalSolarEclipse(local.peak.time, obs);

  const box = (title, ev, kindName, visible, extra) => `
    <div class="eclipse">
      <h3>${title}</h3>
      <div class="cd" data-days="${ev.toISOString()}"></div>
      <p><b>${kindName}</b></p>
      <p class="muted">${fmt.dateYear(ev)} kl ${fmt.time(ev)}</p>
      ${extra || ""}
      <span class="vis ${visible ? "yes" : "no"}">${visible ? "Synlig från Nol" : "Inte synlig från Nol"}</span>
    </div>`;
  const lunarVisible = firstLunar.kind !== "penumbral" && moonAlt(firstLunar.peak) > 0;
  const localIsFirst = Math.abs(local.peak.time.date - solar.peak.date) < 864e5;
  let html = box("Nästa månförmörkelse", firstLunar.peak.date, LUNAR_KIND[firstLunar.kind] || firstLunar.kind, lunarVisible,
    !lunarVisible && visLunar ? `<p class="small">Nästa synliga från Nol: ${LUNAR_KIND[visLunar.kind]} ${fmt.dateYear(visLunar.peak.date)}</p>` : "");
  html += box("Nästa solförmörkelse", solar.peak.date, SOLAR_KIND[solar.kind] || solar.kind, localIsFirst,
    localIsFirst ? `<p class="small">Täckning i Nol: ${fmt.num(local.obscuration * 100)} %</p>`
      : `<p class="small">Nästa synliga från Nol: ${fmt.dateYear(local.peak.time.date)} (${fmt.num(local.obscuration * 100)} % täckning)</p>`);
  $("eclipses").innerHTML = html;
}

// ------------------------------------------------------------------ musik
function renderMusic(data) {
  const m = data.music;
  if (!m) return;
  $("music-name").textContent = m.name;
  if (m.spotify) {
    $("spotify-link").href = m.spotify.url;
    $("music-listeners").textContent = fmt.num(m.spotify.monthly_listeners);
  }
  const hist = (m.history || []).filter((h) => h.spotify != null);
  if (hist.length >= 2) {
    const last = hist[hist.length - 1];
    const cmp = (n) => {
      const ref = [...hist].reverse().find((h) => daysBetween(h.d, last.d) >= n);
      if (!ref) return "";
      const d = last.spotify - ref.spotify;
      return `<span class="${d > 0 ? "up" : d < 0 ? "down" : "flat"}">${d > 0 ? "▲ +" : d < 0 ? "▼ " : "± "}${fmt.num(d)}</span> <span class="muted">sedan ${n === 1 ? "igår" : n + " dagar"}</span>`;
    };
    $("music-trend").innerHTML = [cmp(1), cmp(7), cmp(30)].filter(Boolean).join(" &nbsp; ");
    const vals = hist.map((h) => h.spotify);
    $("music-spark").innerHTML = `<path d="${sparkPath(vals, 300, 50)}" fill="none" stroke="#1ed760" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
  } else {
    $("music-trend").innerHTML = `<span class="muted">Trenden byggs upp dag för dag.</span>`;
    $("music-spark").style.display = "none";
  }
  const parts = [];
  const stats = [];
  if (m.deezer) stats.push(`<div><b>${fmt.num(m.deezer.fans)}</b><span class="muted">Deezer-fans</span></div>`, `<div><b>${fmt.num(m.deezer.albums)}</b><span class="muted">släpp</span></div>`);
  if (m.lastfm) stats.push(`<div><b>${fmt.num(m.lastfm.listeners)}</b><span class="muted">Last.fm-lyssnare</span></div>`, `<div><b>${fmt.num(m.lastfm.playcount)}</b><span class="muted">scrobblingar</span></div>`);
  if (stats.length) parts.push(`<div class="stat-row">${stats.join("")}</div>`);
  if (m.deezer?.top?.length) parts.push(`<ul class="tracks">${m.deezer.top.map((t) => `<li><span>${esc(t.title)}</span><span class="muted">rank ${fmt.num(t.rank)}</span></li>`).join("")}</ul>`);
  if (hist.length) parts.push(`<p class="small muted">Historik: ${hist.slice(-7).map((h) => `${fmt.dayMonth(dateFromKey(h.d))}: ${fmt.num(h.spotify)}`).join(" · ")}</p>`);
  if (m.deezer?.url) parts.push(`<p class="small"><a href="${m.deezer.url}" target="_blank" rel="noopener">Deezer ↗</a></p>`);
  $("music-extra").innerHTML = parts.join("");
}

// ------------------------------------------------------------------ main
async function load() {
  const [data, stat] = await Promise.all([
    fetch(`data.json?v=${Date.now()}`).then((r) => r.json()),
    fetch(`static.json?v=${Date.now()}`).then((r) => r.json()).catch(() => ({})),
  ]);
  const cfg = data.location;
  const steps = [
    ["hero", () => renderHero(data)], ["weather", () => renderWeather(data, cfg)], ["fx", () => renderFx(data)],
    ["ukraine", () => renderUkraine(data)], ["f1", () => renderF1(data)], ["wec", () => renderWec(stat)],
    ["gtwc", () => renderGtwc(data)], ["moon", () => renderMoon(cfg)], ["music", () => renderMusic(data)],
  ];
  for (const [id, fn] of steps) {
    try { fn(); } catch (e) {
      console.error(id, e);
      const body = document.querySelector(`#${id} .card-body`);
      if (body && !body.querySelector(".err")) body.insertAdjacentHTML("beforeend", `<p class="err">Kunde inte visa: ${esc(e.message)}</p>`);
    }
  }
  const gen = new Date(data.generated);
  const errs = Object.keys(data.errors || {});
  $("generated").textContent = `Data hämtad ${fmt.dateMed(gen)} ${fmt.time(gen)}` + (errs.length ? ` · problem med: ${errs.join(", ")} (visar senaste lyckade)` : "");
  tick();
}

load().catch((e) => { console.error(e); $("generated").textContent = "Kunde inte ladda data.json: " + e.message; });
setInterval(tick, 1000);
setInterval(() => load().catch(console.error), 15 * 60 * 1000);
