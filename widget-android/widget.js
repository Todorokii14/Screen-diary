// Schermo oggi: today's screen time against the goal of the plan (5 h 30 down to 3 h), the week as bars under a goal line.
// The person types today's time ("2h05"); the widget keeps 1 log by day.
const M = Modifier, P = ColorProvider, { Normal, Medium, SemiBold, Bold } = FontWeight, middle = Alignment.CenterVertically;
const K = { ground: P("#9E0117", "#69040D"), ink: P("#FFFFFF", "#FFFFFF"), soft: P("#EAC7CC", "#D5B9BC"), muted: P("#E7BFC5", "#C6A0A3"), box: P("#810010", "#4F0107"), line: P("#C3626F", "#A26369"), accent: P("#FFD57B", "#FFD57B"), onAccent: P("#69040D", "#69040D"), track: P("#AE2C3E", "#90454C") };
const BASE = 330, DAYMS = 86400000;

// SYSTEM, as it is
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const label = (K, text, icon, m = M) => Row(m, { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(6) }, icon ? Icon(icon, M.size(20), { tint: K.ink }) : null, say(text, 15, FontWeight.Normal, K.soft));
const heroSize = (value, room, most = 34) => [48, 34, 28].find(s => s <= most && [...String(value)].reduce((w, c) => w + (/[a-z .,:]/.test(c) ? 0.52 : c > '\u2E7F' ? 1 : 0.6), 0) * s <= room * 0.92) ?? 20;
const hero = (K, value, room, m = M, most = 34) => say(value, heroSize(value, room, most), FontWeight.Bold, K.ink, m, { maxLines: 2 });
const disc = (icon, says, onClick, fill, ink, m = M, size = 40, enabled = true) => FilledIconButton(m.size(size), { onClick, enabled, colors: IconButtonDefaults.filledIconButtonColors({ containerColor: fill, contentColor: ink }) }, Icon(icon, M.size(20), { bold: true, contentDescription: says }));
const pair = (K, title, meta, size = 15, m = M, lines = 1) => Column(m, { verticalArrangement: Arrangement.spacedBy(size > 13 ? 6 : 4) }, say(title, size, FontWeight.SemiBold, K.ink, M, { maxLines: lines }), meta ? say(meta, size, FontWeight.Normal, K.soft) : null);
const well = (K, m, ...kids) => Column(m.background(K.box, RoundedCornerShape(16)).padding({ horizontal: 14, vertical: 12 }), ...kids);
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

// Days and the plan
const dayKey = (ms, tz) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(ms));
const keyNum = k => Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)) / DAYMS;
const pad2 = n => String(n).padStart(2, "0");
const fmt = m => { m = Math.round(m); return m < 60 ? m + " min" : Math.floor(m / 60) + " h " + pad2(m % 60); };
function targetOn(first, k) {   // the diary's plan: 5 h 30 to 4 h in 14 days, to 3 h by day 30, then 3 h
  const d = first ? Math.max(0, keyNum(k) - keyNum(first)) : 0;
  const t = d <= 14 ? BASE - 90 * d / 14 : d <= 30 ? 240 - 60 * (d - 14) / 16 : 180;
  return Math.round(t / 5) * 5;
}
function parseTime(text) {
  const t = text.toLowerCase().replace(",", ".").trim();
  let m = null, x;
  if ((x = t.match(/^(\d{1,2})\s*[:.]\s*(\d{1,2})$/))) m = +x[1] * 60 + +x[2];
  else if ((x = t.match(/^(?:(\d{1,2})\s*(?:h|ore|ora))?\s*(?:(\d{1,3})\s*(?:m|min|minuti)?)?$/)) && (x[1] || x[2])) m = (+x[1] || 0) * 60 + (+x[2] || 0);
  if (m == null || m > 1440) throw new Error("Scrivi il tempo come 2h05 o 125");
  return m;
}
const week = ctx => Array.from({ length: 7 }, (_, i) => { const k = dayKey(ctx.now - (6 - i) * DAYMS, ctx.timeZone); return { k, v: ctx.state.log[k] }; });
function avg(ctx, from, n) {
  let s = 0, c = 0;
  for (let i = from; i < from + n; i++) { const v = ctx.state.log[dayKey(ctx.now - i * DAYMS, ctx.timeZone)]; if (v != null) { s += v; c++; } }
  return c ? s / c : null;
}
function verdict(m, goal, short) {
  const tail = short ? "" : " l'obiettivo";
  if (m == null) return "Segna stasera";
  if (m <= goal) return m === goal ? "In pari" : fmt(goal - m) + " sotto" + tail;
  return fmt(m - goal) + " oltre" + tail;
}

// The week: 7 bars on 1 base line, today in the accent, the goal as a dashed line
function bars(ctx, goal, m) {
  const days = week(ctx), data = days.map(({ k, v }, i) => ({ x: i === 6 ? "oggi" : String(+k.slice(8, 10)), y: v ?? 0, color: i === 6 ? K.accent : K.soft }));
  return Chart(M.fillMaxWidth().weight(1).semantics({ contentDescription: "Ultimi 7 giorni: " + days.map(d => d.v == null ? "nessun dato" : fmt(d.v)).join(", ") + ". Obiettivo " + fmt(goal) }),
    { type: "bar", data, goal, yAxis: false, axisColor: K.muted, barRadius: 6, barWidth: 0.6, domain: [0, Math.max(BASE, ...days.map(d => d.v ?? 0))] });
}
function plan(ctx) {   // day 1: the plan as 3 bars, today lit
  const data = [{ x: "oggi", y: BASE, color: K.accent }, { x: "2 sett", y: 240, color: K.soft }, { x: "1 mese", y: 180, color: K.soft }];
  return Chart(M.fillMaxWidth().weight(1).semantics({ contentDescription: "Il piano: oggi 5 h 30, fra 2 settimane 4 h, fra un mese 3 h" }), { type: "bar", data, yAxis: false, axisColor: K.muted, barRadius: 6, barWidth: 0.5, domain: [0, BASE] });
}

// small: today as 1 bar in a track as long as the goal; day 1 the whole track, faint
const level = (m, goal) => Column(M.fillMaxWidth().weight(1), { verticalArrangement: Arrangement.Bottom },
  Box(M.fillMaxWidth().height(12).clip(CircleShape).background(K.track).semantics({ contentDescription: m == null ? "Ancora da segnare" : Math.round(m / goal * 100) + "% dell'obiettivo" }),
    Box(M.fillMaxHeight().fillMaxWidth(m == null ? 1 : Math.max(0.04, Math.min(1, m / goal))).background(K.accent, CircleShape).alpha(m == null ? 0.3 : 1))));

widget = {
  initialState: { log: {}, first: null }, refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  leftOut: {},
  actions: {
    log(ctx, a) {
      const min = parseTime(a.text), k = dayKey(ctx.now, ctx.timeZone);
      ctx.state.log[k] = min;
      if (!ctx.state.first) ctx.state.first = k;
      for (const old of Object.keys(ctx.state.log)) if (keyNum(k) - keyNum(old) > 60) delete ctx.state.log[old];
    },
  },
  render(ctx) {
    const W = ctx.width, H = ctx.height, E = edge(ctx), k = dayKey(ctx.now, ctx.timeZone), m = ctx.state.log[k], goal = targetOn(ctx.state.first, k);
    const over = m != null && m > goal, hasWeek = week(ctx).some(d => d.v != null);
    const value = fmt(m ?? goal), narrow = W - 2 * E < 170;
    const add = disc(m == null ? "add" : "edit", m == null ? "Segna il tempo di oggi" : "Cambia il tempo di oggi", action("log"), K.accent, K.onAccent, M.requiredSize(40));
    const tight = H < 190, vs = narrow || tight ? 13 : 15, verd = say(verdict(m, goal, narrow || tight), vs, SemiBold, over ? K.ink : K.accent, M.weight(1, false), { maxLines: tight ? 1 : 2 });
    const mark = Row({ verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(6) }, over ? Icon("warning", M.size(20), { tint: K.accent }) : null, verd);
    if (ctx.size === "wide" && H < 160) {   // a phone on its side: 1 row
      return Surface({ color: K.ground, contentColor: K.ink }, Row(M.fillMaxSize().padding({ horizontal: E }), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(12) },
        Column(M.weight(1), say(m == null ? "Limite di oggi" : "Schermo oggi", 13, Normal, K.soft), hero(K, value, (W - 2 * E - 52) / 2, M, 28)),
        Column(M.weight(1), say(verdict(m, goal), 13, SemiBold, over ? K.ink : K.accent, M, { maxLines: 2 })), add));
    }
    const headRoom = ctx.size === "wide" ? (W - 2 * E - 16) / 2.1 : W - 2 * E;
    const head = Column(M.fillMaxWidth(), { verticalArrangement: Arrangement.spacedBy(4) },
      Row(M.fillMaxWidth(), { verticalAlignment: middle }, label(K, m == null ? (headRoom < 160 ? "Limite" : "Limite di oggi") : headRoom < 160 ? "Oggi" : "Schermo oggi", null, M.weight(1)), add),
      hero(K, value, headRoom, M, tight ? 28 : 34), mark);
    const side = ctx.size === "small" ? level(m, goal) : hasWeek ? bars(ctx, goal, m) : plan(ctx);
    if (ctx.size === "wide") {
      return Surface({ color: K.ground, contentColor: K.ink },
        Row(M.fillMaxSize().padding(E), { horizontalArrangement: Arrangement.spacedBy(16) }, Column(M.weight(1.1), head), Column(M.weight(1).fillMaxHeight(), side)));
    }
    const saved = m != null ? BASE - m : null, a7 = avg(ctx, 0, 7);
    let extra = null;
    if (ctx.size === "large") {   // a new layer: what the time means over a year
      extra = pair(K, saved != null && saved > 0 ? "Ripreso " + fmt(saved) + " · ≈ " + Math.round(saved / 2) + " pagine" : "A 5 h 30: 84 giorni l'anno",
        a7 != null ? "Anno: " + Math.round(a7 * 365 / 1440) + " giorni di schermo" : "A 3 h: 46. Ne ritrovi 38", 13, M.fillMaxWidth(), 2);
    } else if (ctx.size === "tall" && H >= 300) {
      extra = saved != null && saved > 0 ? pair(K, "Ripreso " + fmt(saved), "≈ " + Math.round(saved / 2) + " pagine", 13) : pair(K, "Obiettivo", "3 h al giorno", 13);
    }
    return Surface({ color: K.ground, contentColor: K.ink }, Column(M.fillMaxSize().padding(E), { verticalArrangement: Arrangement.spacedBy(tight ? 6 : 12) },
      head, side, extra));
  },
};
