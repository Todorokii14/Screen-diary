// Schermo oggi, in frosted glass: today's screen time against the goal of the plan (5 h 30 down to 3 h),
// split by app ("Instagram 45, TikTok 30"), with the week as bars in larger sizes. 1 log by day, today too.
const M = Modifier, { Normal, SemiBold, Bold } = FontWeight, middle = Alignment.CenterVertically;
const INK = Color("#FFFFFF"), SOFT = Color("#FFFFFF"), DEEP = "#1A1747";
const GLASS = Brush.linearGradient([Color(0x38FFFFFF), Color(0x1AFFFFFF)]), RIM = Color(0x66FFFFFF), TRACK = Color(0x2EFFFFFF), HAIR = Color(0x33FFFFFF);
const APP_TONES = ["#FFB86B", "#7FE3FF", "#FF8AD8", "#B6F27A", "#FFE27A", "#C9B8FF"], OTHER = Color(0x99FFFFFF);
const BASE = 330, DAYMS = 86400000;

// SYSTEM
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const fits = (room, pitch, ctx) => Math.max(1, Math.floor(room / (pitch * Math.min(ctx.fontScale, 1.2)) + (ctx.fontScale > 1 ? 0.15 : 0)));
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

// Days, the plan, the apps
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
  if (m == null || m > 1440) throw new Error("Scrivi per esempio: Instagram 45, TikTok 30 oppure 2h05");
  return m;
}
function parseEntry(text) {   // "Instagram 45, TikTok 1h10" and/or a total "2h05"
  const apps = {}; let total = null;
  for (const part of text.split(/[,;\n]+/).map(p => p.trim()).filter(Boolean)) {
    const x = part.match(/^([^\d:]*[^\d\s:][^\d:]*?)\s*[:=-]?\s*(\d.*)$/);
    if (x && !/^(h|ore|ora|min|minuti|totale|tot)$/i.test(x[1].trim())) {
      const name = x[1].trim().replace(/\s+/g, " ").slice(0, 24);
      apps[name.charAt(0).toUpperCase() + name.slice(1)] = parseTime(x[2]);
    } else total = parseTime(x ? x[2] : part);
  }
  return { apps, total };
}
const today = ctx => dayKey(ctx.now, ctx.timeZone);
function appsOf(ctx, k, total) {   // the day's apps, largest first, the rest of the total as "Altro"
  const map = (ctx.state.apps ?? {})[k] ?? {}, list = Object.entries(map).sort((a, b) => b[1] - a[1]).map(([name, min], i) => ({ name, min, color: Color(APP_TONES[i % APP_TONES.length]) }));
  const sum = list.reduce((s, a) => s + a.min, 0);
  if (list.length && total > sum) list.push({ name: "Altro", min: total - sum, color: OTHER });
  return list;
}
const week = ctx => Array.from({ length: 7 }, (_, i) => { const k = dayKey(ctx.now - (6 - i) * DAYMS, ctx.timeZone); return { k, v: ctx.state.log[k] }; });
function verdict(m, goal, short) {
  if (m == null) return "Segna stasera";
  if (m === goal) return "In pari con l'obiettivo";
  return fmt(Math.abs(goal - m)) + (m < goal ? " sotto" : " oltre") + (short ? "" : " l'obiettivo");
}

// PARTS. colW: the width of the column that a part stands in.
const glassBox = (m, ...kids) => Column(m.background(GLASS, WidgetCornerShape).border(1.5, RIM, WidgetCornerShape).padding(12), kids);
const disc = (m) => FilledIconButton(M.requiredSize(40), { onClick: action("log"), colors: IconButtonDefaults.filledIconButtonColors({ containerColor: INK, contentColor: Color(DEEP) }) }, Icon(m == null ? "add" : "edit", M.size(20), { bold: true, contentDescription: m == null ? "Segna il tempo di oggi" : "Cambia il tempo di oggi" }));
function split(list, m, goal) {   // 1 glass tube as long as the goal (or today, if over), a band for each app
  const whole = Math.max(goal, m ?? 0), parts = list.length ? list : m != null ? [{ name: "Oggi", min: m, color: INK }] : [];
  const used = parts.reduce((s, a) => s + a.min, 0), says = m == null ? "Obiettivo " + fmt(goal) : parts.map(a => a.name + " " + fmt(a.min)).join(", ") + ", obiettivo " + fmt(goal);
  return Row(M.fillMaxWidth().height(12).clip(CircleShape).background(TRACK).semantics({ contentDescription: says }), { horizontalArrangement: Arrangement.spacedBy(2) },
    parts.map(a => Box(M.weight(Math.max(a.min, whole / 60)).fillMaxHeight().background(a.color))), whole - used > 0 ? Box(M.weight(whole - used).fillMaxHeight()) : null);
}
function head(m, goal, heroMax, colW, withLabel = true) {
  const over = m != null && m > goal, narrow = colW < 170;
  return Column(M.fillMaxWidth(), { verticalArrangement: Arrangement.spacedBy(4) },
    withLabel ? Row(M.fillMaxWidth(), { verticalAlignment: middle }, say(m == null ? (narrow ? "Limite" : "Limite di oggi") : narrow ? "Oggi" : "Schermo oggi", 15, Normal, INK, M.weight(1)), disc(m)) : null,
    say(fmt(m ?? goal), heroMax, Bold, INK, M.fillMaxWidth(), { autoSize: TextAutoSize.StepBased({ minFontSize: 24, maxFontSize: heroMax }) }),
    Row({ verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(6) }, narrow ? null : Icon(m == null ? "clock" : over ? "warning" : "checkCircle", M.size(20), { tint: INK }),
      say(m == null && narrow ? "Da segnare" : verdict(m, goal, colW < 260), 13, SemiBold, INK, M.weight(1, false), { maxLines: 1 })));
}
function line(dot, name, value, share, k, colW) {   // 1 row; under 200 wide the value goes under the name
  const d = Box(M.size(10).background(dot, CircleShape));
  if (colW < 140) return Row(M.fillMaxWidth().fillParentMaxHeight(1 / k), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(8) }, d,
    Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(2) }, say(name, 13, SemiBold, INK, M, { maxLines: 2 }), say(value, 13, Normal, SOFT)));
  return Row(M.fillMaxWidth().fillParentMaxHeight(1 / k), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(8) }, d,
    say(name, colW < 200 ? 13 : 15, SemiBold, INK, M.weight(1)), say(value, colW < 200 ? 13 : 15, Normal, INK, M, { fontFeatureSettings: "tnum" }),
    share != null && colW >= 240 ? say(share + "%", 13, Normal, SOFT, M.width(38), { textAlign: TextAlign.End, fontFeatureSettings: "tnum" }) : null);
}
const planRows = [["Oggi", "5 h 30"], ["2 settimane", "4 h"], ["1 mese", "3 h"]];
function rows(ctx, list, m, room, colW) {   // the apps; with none, the plan
  const n = list.length || 3, k = Math.min(fits(room, colW < 140 ? 52 : 40, ctx), Math.max(n, 3));
  if (!list.length) return LazyColumn(M.fillMaxWidth().weight(1), items(planRows, { key: r => r[0] }, ([a, b]) => line(a === "Oggi" ? INK : TRACK, a, b, null, k, colW)));
  return LazyColumn(M.fillMaxWidth().weight(1), items(list, { key: a => a.name }, a => line(a.color, a.name, fmt(a.min), Math.round(a.min / m * 100), k, colW)));
}
function weekBars(ctx) {   // the last 7 days, today bright
  const days = week(ctx), top = Math.max(BASE, ...days.map(d => d.v ?? 0));
  return Column(M.fillMaxWidth().semantics({ contentDescription: "Ultimi 7 giorni: " + days.map(d => d.v == null ? "nessun dato" : fmt(d.v)).join(", ") }), { verticalArrangement: Arrangement.spacedBy(4) },
    Row(M.fillMaxWidth().height(44), { verticalAlignment: Alignment.Bottom, horizontalArrangement: Arrangement.SpaceBetween }, days.map((d, i) =>
      Box(M.size(14, Math.max(14, (d.v ?? 0) / top * 44)).background(i === 6 ? INK : d.v == null ? TRACK : d.v > targetOn(ctx.state.first, d.k) ? Color(0xB3FF8AD8) : Color(0x99FFFFFF), CircleShape)))),
    Row(M.fillMaxWidth(), { horizontalArrangement: Arrangement.SpaceBetween }, days.map((d, i) => say(i === 6 ? "oggi" : String(+d.k.slice(8, 10)), 13, i === 6 ? SemiBold : Normal, INK, M.width(i === 6 ? 34 : 18), { textAlign: TextAlign.Center }))));
}
function stats(ctx, m) {   // what the time means: recovered today, and a year at this pace
  const saved = m != null ? BASE - m : null, a7 = avg(ctx, 0, 7);
  const two = (t, s) => Column({ verticalArrangement: Arrangement.spacedBy(2) }, say(t, 15, SemiBold, INK, M, { maxLines: 2 }), say(s, 13, Normal, SOFT, M, { maxLines: 2 }));
  return Column(M.fillMaxWidth(), { verticalArrangement: Arrangement.spacedBy(10) },
    saved != null && saved > 0 ? two("Ripreso " + fmt(saved), "≈ " + Math.round(saved / 2) + " pagine") : two("A 3 h al giorno", "38 giorni l'anno in più"),
    a7 != null ? two("Anno: " + Math.round(a7 * 365 / 1440) + " giorni", "alla media di " + fmt(a7)) : two("A 5 h 30", "84 giorni l'anno"));
}
function avg(ctx, from, n) {
  let s = 0, c = 0;
  for (let i = from; i < from + n; i++) { const v = ctx.state.log[dayKey(ctx.now - i * DAYMS, ctx.timeZone)]; if (v != null) { s += v; c++; } }
  return c ? s / c : null;
}
const hair = () => Box(M.fillMaxWidth().height(1).background(HAIR));
const GROUND = Brush.meshGradient([Color("#4B36C9"), Color("#1E5FBF"), Color("#8A2BA8"), Color(DEEP)]);
const frame = (...kids) => Surface({ color: GROUND, contentColor: INK }, glassBox(M.fillMaxSize().padding(8), ...kids));

widget = {
  initialState: { log: {}, first: null, apps: {} }, refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    log(ctx, a) {
      const { apps, total } = parseEntry(a.text), k = today(ctx);
      ctx.state.apps ??= {};
      const map = Object.assign({}, ctx.state.apps[k] ?? {}, apps), sum = Object.values(map).reduce((s, v) => s + v, 0);
      if (sum > 1440) throw new Error("Più di 24 ore: controlla i minuti");
      ctx.state.apps[k] = map;
      ctx.state.log[k] = Math.max(total ?? sum, sum);
      if (!ctx.state.first) ctx.state.first = k;
      for (const old of Object.keys(ctx.state.log)) if (keyNum(k) - keyNum(old) > 60) delete ctx.state.log[old];
      for (const old of Object.keys(ctx.state.apps)) if (keyNum(k) - keyNum(old) > 60) delete ctx.state.apps[old];
    },
  },
  render(ctx) {
    const W = ctx.width, H = ctx.height, k = today(ctx), m = ctx.state.log[k], goal = targetOn(ctx.state.first, k), list = m == null ? [] : appsOf(ctx, k, m);
    const inner = W - 40, title = say(list.length ? "Per app" : "Il piano", 13, SemiBold, SOFT, M.padding({ bottom: 2 }));
    if (ctx.size === "wide" && H < 160) {   // on its side: 1 row
      const mid = W >= 340;
      return frame(Row(M.fillMaxSize(), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(12) },
        Column(M.weight(1), head(m, goal, 28, 160, false)),
        mid ? Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(8) }, say(list[0] ? list[0].name + " " + fmt(list[0].min) : "Per app", 13, SemiBold, SOFT), split(list, m, goal)) : null, disc(m)));
    }
    if (ctx.size === "small") {
      const roomy = H >= 190;
      return frame(head(m, goal, roomy ? 48 : 34, inner), Spacer(M.weight(1)), split(list, m, goal),
        roomy && list[0] ? Row(M.fillMaxWidth().padding({ top: 6 }), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(6) }, Box(M.size(8).background(list[0].color, CircleShape)), say(list[0].name + " " + fmt(list[0].min), 13, SemiBold, INK, M.weight(1))) : null);
    }
    if (ctx.size === "wide") {
      const col = (inner - 16) / 2;
      return frame(Row(M.fillMaxSize(), { horizontalArrangement: Arrangement.spacedBy(16) },
        Column(M.weight(1).fillMaxHeight(), head(m, goal, 44, col), Spacer(M.weight(1)), split(list, m, goal)),
        Column(M.weight(1).fillMaxHeight(), rows(ctx, list, m, H - 40, col))));
    }
    if (ctx.size === "tall") {
      return frame(head(m, goal, 48, inner), Spacer(M.height(10)), split(list, m, goal), Spacer(M.height(12)), hair(), Spacer(M.height(8)), title, rows(ctx, list, m, H - 40 - 150, inner));
    }
    const high = H >= 340, hist = high && week(ctx).some(d => d.v != null), col = (inner - 16) / 2;
    const top = high ? Row(M.fillMaxWidth(), { horizontalArrangement: Arrangement.spacedBy(16) }, Column(M.weight(1), head(m, goal, 48, col)), Column(M.weight(1), stats(ctx, m))) : head(m, goal, 34, inner);
    return frame(top, Spacer(M.height(10)), split(list, m, goal), Spacer(M.height(12)), hist ? weekBars(ctx) : null, hist ? Spacer(M.height(12)) : null,
      hair(), Spacer(M.height(8)), title, rows(ctx, list, m, H - 40 - (high ? 150 : 110) - (hist ? 76 : 0), inner));
  },
};
