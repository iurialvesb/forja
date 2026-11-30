// Generado por scripts/build-web-engine.mjs desde engine/src/workoutText.ts. No editar.
// Intérprete determinista de entrenamientos de CrossFit escritos en texto (descripción del entreno, notas, WhatsApp del box).
// Entiende bloques (calentamiento, fuerza, WOD…), formatos (EMOM/E2MOM, AMRAP, For Time, rondas, Tabata, series),
// esquemas de repeticiones, cargas (kg, lb, %, "43/29"), calorías, distancias, descansos y erratas habituales.
// No usa IA: funciona sin conexión y sin consentimiento. Lo que no entiende lo convierte en preguntas.

                                                                           
                                                         
import { resolveExercise, normalizeName, getExercise } from './exercises.js';

function lev(a        , b        )         {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

const KIND_LABEL                            = { warmup: 'Calentamiento', strength: 'Fuerza', skill: 'Técnica', wod: 'WOD', accessory: 'Accesorios', cooldown: 'Vuelta a la calma', run: 'Carrera', station: 'Estación' };

const HEADERS                        = [
  ['warm up', 'warmup'], ['warmup', 'warmup'], ['calentamiento', 'warmup'], ['activacion', 'warmup'], ['movilidad', 'warmup'],
  ['fuerza', 'strength'], ['strength', 'strength'], ['halterofilia', 'strength'], ['weightlifting', 'strength'], ['heavy', 'strength'],
  ['skill', 'skill'], ['tecnica', 'skill'], ['gimnasticos', 'skill'], ['gymnastics', 'skill'],
  ['wod', 'wod'], ['metcon', 'wod'], ['conditioning', 'wod'], ['workout', 'wod'], ['partner wod', 'wod'], ['team wod', 'wod'],
  ['accesorios', 'accessory'], ['accessory', 'accessory'], ['core', 'accessory'], ['finisher', 'accessory'], ['cash out', 'accessory'], ['buy in', 'wod'],
  ['cool down', 'cooldown'], ['vuelta a la calma', 'cooldown'], ['estiramientos', 'cooldown'],
];

function headerKind(line        )                   {
  const n = normalizeName(line).replace(/[:\-–]+$/, '').replace(/^(parte|part|bloque)\s+[a-z0-9]+\s*/, '').trim();
  if (!n || n.length > 24) return null;
  for (const [h, k] of HEADERS) if (n === h || n.startsWith(h + ' ')) return k;
  for (const [h, k] of HEADERS) if (h.length >= 4 && Math.abs(n.length - h.length) <= 2 && lev(n, h) <= (h.length >= 6 ? 2 : 1)) return k;   // "FERZA" → fuerza
  if (/^[a-z]\)?$/.test(n)) return null;
  return null;
}

                                                                                                                                                                                                                                  

/** Detecta una línea de formato: "EMOM 24' (4R)", "E2MOM 12", "AMRAP 15 min", "5 RFT", "FOR TIME (TC 12')", "5x5", "TABATA". */
export function parseFormat(line        )             {
  const t = line.toUpperCase().replace(/[’´`′]/g, "'").replace(/[”“″]/g, '"').replace(/MINUTOS?|MINS?|MIN\b/g, "'");
  let m                         ;
  const cap = t.match(/(?:TC|CAP|TIME ?CAP)\s*:?\s*(\d+)/);
  const rr = t.match(/\(\s*(\d+)\s*(?:R|RONDAS?|ROUNDS?|SETS?|VUELTAS?)\s*\)|[X×]\s*(\d+)\s*(?:R|RONDAS?|ROUNDS?)\b/);
  const roundsParen = rr ? Number(rr[1] ?? rr[2]) : undefined;
  if ((m = t.match(/(\d+)\s*'\s*E(\d+)?\s*MOM\b/))) return { format: 'emom', intervalS: (m[2] ? Number(m[2]) : 1) * 60, durationMin: Number(m[1]), rounds: roundsParen };
  if ((m = t.match(/\bE(\d+)?\s*MOM\s*(?:X\s*|DE\s*)?(\d+)?\s*'?/))) {
    const every = m[1] ? Number(m[1]) : 1;
    return { format: 'emom', intervalS: every * 60, durationMin: m[2] ? Number(m[2]) : undefined, rounds: roundsParen };
  }
  // "CADA 1'45" - 6 RONDAS", "EVERY 2:30 X 5", "CADA 90" X 8", "CADA 3' DURANTE 15'"
  if ((m = t.match(/\b(?:EVERY|CADA)\s+(\d+)\s*(?:(?:'|:)\s*(\d{1,2})?\s*(?:''|")?|(''|"|SEG\b|SECS?\b|S\b))/))) {
    const iv = m[3] ? Number(m[1]) : Number(m[1]) * 60 + (m[2] ? Number(m[2]) : 0);
    const after = t.slice((m.index ?? 0) + m[0].length);
    const r = after.match(/(\d+)\s*(?:RONDAS?|ROUNDS?|R\b|SETS?|SERIES|VECES|VUELTAS?)/) ?? after.match(/^\s*[-–X×]?\s*(\d+)\s*$/);
    const d = after.match(/(?:DURANTE|FOR|X|-)?\s*(\d+)\s*'(?!\s*\d)/);
    const rounds = r ? Number(r[1]) : roundsParen;
    return { format: 'emom', intervalS: iv, every: true, rounds, durationMin: !rounds && d ? Number(d[1]) : undefined };
  }
  if ((m = t.match(/(\d+)\s*'?\s*AMRAP\b/))) return { format: 'amrap', durationMin: Number(m[1]), timeCapMin: Number(m[1]) };
  if ((m = t.match(/\bAMRAP\s*(?:DE\s*)?(\d+)?/))) return { format: 'amrap', durationMin: m[1] ? Number(m[1]) : undefined, timeCapMin: m[1] ? Number(m[1]) : undefined };
  // Intervalos: "4 INTERVALOS (12 MIN)", "2 MINUTOS ON / 1 MINUTO OFF", "40'' ON 20'' OFF", "2' TRABAJO / 1' DESCANSO"
  const onOff = t.match(/(\d+(?:[.,]\d+)?)\s*('{1,2}|")?\s*(?:ON|TRABAJO|WORK)\b\s*[\/,x×-]?\s*(\d+(?:[.,]\d+)?)\s*('{1,2}|")?\s*(?:OFF|DESCANSO|REST)\b/);
  const secs = (v        , u         ) => Math.round(Number(v.replace(',', '.')) * (u === "''" || u === '"' ? 1 : 60));
  const ivN = t.match(/\b(\d+)\s*(?:INTERVALOS?|INTERVALS?|BLOQUES?\s+DE\s+TRABAJO)\b/);
  if (ivN || onOff) {
    const dur = t.match(/\(\s*(\d+)\s*'\s*\)/) ?? (ivN ? t.match(/(\d+)\s*'(?!')/) : null);
    return { format: 'intervals', rounds: ivN ? Number(ivN[1]) : undefined, durationMin: dur ? Number(dur[1]) : undefined,
      workS: onOff ? secs(onOff[1], onOff[2]) : undefined, restS: onOff ? secs(onOff[3], onOff[4]) : undefined };
  }
  if (/\bTABATA\b/.test(t)) return { format: 'tabata', durationMin: 4, rounds: 8 };
  if ((m = t.match(/\b(\d+)\s*(?:RFT|RONDAS?\s+(?:POR|FOR)\s+TIEMPO|ROUNDS?\s+FOR\s+TIME)\b/))) return { format: 'for_time', rounds: Number(m[1]), timeCapMin: cap ? Number(cap[1]) : undefined };
  if ((m = t.match(/^(\d+(?:\s*-\s*\d+){1,})\s*(?:FOR TIME|POR TIEMPO|REPS)?/)) && /FOR TIME|POR TIEMPO/.test(t)) return { format: 'for_time', scheme: m[1].replace(/\s/g, ''), timeCapMin: cap ? Number(cap[1]) : undefined };
  // Escalera sola en una línea: "21-15-9", "10*9*8*…*1*", "10/8/6/4/2", "5, 4, 3, 2, 1" (cada número = reps de cada ejercicio)
  if ((m = t.match(/^\s*(\d+(?:\s*[-*\/·,]\s*\d+){2,})\s*[*]?\s*(?:REPS?|FOR TIME|POR TIEMPO)?\s*\.?$/))) return { format: 'for_time', scheme: m[1].split(/\s*[-*\/·,]\s*/).join('-'), timeCapMin: cap ? Number(cap[1]) : undefined };
  if (/\b(FOR TIME|POR TIEMPO|CHIPPER)\b/.test(t)) return { format: /CHIPPER/.test(t) ? 'chipper' : 'for_time', timeCapMin: cap ? Number(cap[1]) : undefined, rounds: roundsParen };
  if ((m = t.match(/\b(\d+)\s*(?:RONDAS?|ROUNDS?|VUELTAS?)\b/))) return { format: 'rounds', rounds: Number(m[1]) };
  if ((m = t.match(/^\s*(\d+)\s*[X×]\s*(\d+)\s*$/))) return { format: 'sets', setsReps: { sets: Number(m[1]), reps: Number(m[2]) } };
  return null;
}

const REST_RE = /^(rest|descanso|descansa|recupera|recovery|off)\b/i;
/** "RONDA 1:", "Round 2", "Intervalo 3 –", "Vuelta 4: 10 burpees" → número de ronda (y lo que venga detrás). */
const ROUND_RE = /^(?:ronda|round|rd|vuelta|intervalo|interval|bloque|tanda)\s*#?\s*(\d{1,2})\s*(?:[:.)\-–]\s*(.*))?$/i;
/** Frase explicativa ("Cada intervalo comienza con…", "Después, realizar máximas repeticiones…"): va a notas, no es un ejercicio. */
const isProse = (l        ) => !/^[\-–•*·]?\s*\d/.test(l) && (l.split(/\s+/).length >= 9 || /^(nota|notas|note|objetivo|stimulus|estimulo|estímulo|idea|cada (ronda|intervalo|vuelta|minuto)|despues|después|realizar|realiza|el objetivo)\b/i.test(l));

                                                                                                                                          

/** Extrae cargas de cualquier parte de la línea: "@ 50 kg", "50kg", "16KG", "43/29", "@75%", "2x22.5kg", "135 lb". */
function extractLoad(s        )                                                       {
  let rest = s; let loadKg                    ; let loadText                    ;
  const dual = rest.match(/@?\s*(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)\s*(kg|lb|lbs)?\b/i);
  if (dual) { loadText = dual[0].replace('@', '').trim(); rest = rest.replace(dual[0], ' '); return { rest, loadKg, loadText }; }
  const pct = rest.match(/@?\s*(\d+(?:[.,]\d+)?(?:\s*-\s*\d+)?)\s*%/);
  if (pct) { loadText = pct[0].replace('@', '').trim(); rest = rest.replace(pct[0], ' '); return { rest, loadText }; }
  const pair = rest.match(/(\d)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(kg|lb|lbs)\b/i);         // 2x22,5 kg (mancuernas)
  if (pair) { const per = Number(pair[2].replace(',', '.')); loadKg = (pair[3].toLowerCase().startsWith('lb') ? per * 0.4536 : per) * Number(pair[1]); rest = rest.replace(pair[0], ' '); return { rest, loadKg: Math.round(loadKg * 10) / 10, loadText: pair[0] }; }
  const one = rest.match(/@?\s*(\d+(?:[.,]\d+)?)\s*(kg|kgs|kilos?|lb|lbs)\b/i);
  if (one) { const v = Number(one[1].replace(',', '.')); loadKg = one[2].toLowerCase().startsWith('lb') ? Math.round(v * 0.4536 * 10) / 10 : v; rest = rest.replace(one[0], ' '); return { rest, loadKg }; }
  const at = rest.match(/@\s*(\d+(?:[.,]\d+)?)\b/);                                       // "@ 50" sin unidad → kg (box español)
  if (at) { loadKg = Number(at[1].replace(',', '.')); rest = rest.replace(at[0], ' '); return { rest, loadKg, loadText: `${at[1]} (sin unidad)` }; }
  if (/\b(rx|heavy|pesado|moderado|ligero|light)\b/i.test(rest)) loadText = rest.match(/\b(rx|heavy|pesado|moderado|ligero|light)\b/i) [0];
  return { rest, loadKg, loadText };
}

/** Una línea de ejercicio: "16 CAL ROW", "20 DEAD LIFT 50kg", "400m run", "21-15-9 thrusters 43/29", "Max HSPU", "1' plank". */
export function parseItem(raw        )                    {
  const line = raw.replace(/^[\s\-–•*·>]+/, '').replace(/^[a-z]\)\s*/i, '').trim();
  if (!line) return null;
  const l = extractLoad(line);
  let s = l.rest.replace(/\s+/g, ' ').trim();
  const item             = { raw: line, exercise: '' };
  if (l.loadKg != null) item.loadKg = l.loadKg;
  if (l.loadText && l.loadKg == null) item.loadText = l.loadText;
  let m                         ;
  if ((m = s.match(/^(\d+(?:\s*-\s*\d+)+)\s+/))) { item.repScheme = m[1].replace(/\s/g, ''); s = s.slice(m[0].length); }
  if ((m = s.match(/^(\d+(?:[.,]\d+)?)\s*(cal|cals|calorias|kcal)\b\s*/i))) { item.calories = Number(m[1].replace(',', '.')); s = s.slice(m[0].length); }
  else if ((m = s.match(/^(\d+(?:[.,]\d+)?)\s*(km|m|mts|metros|meters)\b\s*/i))) { const v = Number(m[1].replace(',', '.')); item.distanceM = /km/i.test(m[2]) ? v * 1000 : v; s = s.slice(m[0].length); }
  else if ((m = s.match(/^(\d+)\s*(?:''|"|seg\b|sec\b|s\b)\s*/i))) { item.durationS = Number(m[1]); s = s.slice(m[0].length); }
  else if ((m = s.match(/^(\d+)\s*(?:'|’|min)\s*/i))) { item.durationS = Number(m[1]) * 60; s = s.slice(m[0].length); }
  else if ((m = s.match(/^(\d+)\s*(?:"|”|s|seg|sec)\b\s*/i))) { item.durationS = Number(m[1]); s = s.slice(m[0].length); }
  else if ((m = s.match(/^(\d+)\s*(?:x\s*)?(?:reps?)?\s*/i)) && m[1]) { item.reps = Number(m[1]); s = s.slice(m[0].length); }
  else if ((m = s.match(/^(max|maximo|máximo)\s+/i))) { item.notes = 'máximas repeticiones'; s = s.slice(m[0].length); }
  // Calorías o metros escritos al final: "row 500m", "bike 15 cal"
  if (item.calories == null && (m = s.match(/\s(\d+(?:[.,]\d+)?)\s*(cal|cals)\b/i))) { item.calories = Number(m[1].replace(',', '.')); s = s.replace(m[0], ' '); }
  if (item.distanceM == null && (m = s.match(/\s(\d+(?:[.,]\d+)?)\s*(km|m)\b/i))) { const v = Number(m[1].replace(',', '.')); item.distanceM = /km/i.test(m[2]) ? v * 1000 : v; s = s.replace(m[0], ' '); }
  // Esquema o series escritos al final: "back squat 5-5-3-3-1", "deadlift 5x5"
  if (!item.repScheme && (m = s.match(/\s(\d+(?:\s*-\s*\d+)+)\s*$/))) { item.repScheme = m[1].replace(/\s/g, ''); item.reps = undefined; s = s.slice(0, m.index); }
  else if (!item.repScheme && (m = s.match(/\s(\d+)\s*[x×]\s*(\d+)\s*$/i))) { item.repScheme = Array(Number(m[1])).fill(m[2]).join('-'); item.reps = undefined; s = s.slice(0, m.index); }
  s = s.replace(/\(\s*\)/g, ' ').replace(/\s+/g, ' ').replace(/^[\s\-–:.)]+/, '').replace(/[\s\-–.:;,(]+$/, '').trim();
  const variants           = [];
  if (/\b(peso corporal|bodyweight|body weight|bw|sin peso|sin carga)\b/i.test(s)) { variants.push('peso corporal'); s = s.replace(/\b(peso corporal|bodyweight|body weight|bw|sin peso|sin carga)\b/gi, ' ').replace(/\s+/g, ' ').replace(/[\s\-–.:;,(]+$/, '').trim(); }
  if (/heels? (on|elevated)|talones (en|elevados)/i.test(s)) variants.push('talones elevados');
  if (/\bstrict\b|\bestrict[oa]s?\b/i.test(s)) variants.push('estricto');
  if (/\bkipping\b/i.test(s)) variants.push('kipping');
  if (/\b(db|dumbbells?|mancuernas?)\b/i.test(s)) variants.push('mancuerna');
  if (/\b(kb|kettlebells?)\b/i.test(s)) variants.push('kettlebell');
  if (/\bpause|pausa\b/i.test(s)) variants.push('con pausa');
  if (/over (the )?bar|sobre (la )?barra|facing/i.test(s) && !['burpee_over_bar', 'bar_facing_burpee'].includes(resolveExercise(s)?.id ?? '')) variants.push('sobre la barra');
  if (variants.length) item.notes = [item.notes, variants.join(', ')].filter(Boolean).join('; ');
  item.exercise = s;
  return item;
}

// Letras cirílicas o griegas que se cuelan al copiar ("EМОМ" con М y О rusas) → latinas.
const HOMO                         = { 'А': 'A', 'В': 'B', 'Е': 'E', 'К': 'K', 'М': 'M', 'Н': 'H', 'О': 'O', 'Р': 'P', 'С': 'C', 'Т': 'T', 'Х': 'X', 'У': 'Y', 'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'у': 'y', 'х': 'x', 'к': 'k', 'м': 'm', 'т': 't', 'Α': 'A', 'Β': 'B', 'Ε': 'E', 'Κ': 'K', 'Μ': 'M', 'Ν': 'N', 'Ο': 'O', 'Ρ': 'P', 'Τ': 'T', 'Χ': 'X', 'ο': 'o', '×': 'x', '’': "'", '´': "'", '`': "'", '“': '"', '”': '"' };
export const deHomoglyph = (s        ) => s.replace(/[А-яΑ-ωΆ-Ϋ×’´`“”]/g, (c) => HOMO[c] ?? c);

/** "1: 3 FRONT SQUAT", "2. 1' WALL SIT", "Min 3 - REST", "M2) …" → número de estación aparte. */
export function stationPrefix(line        )                                                        {
  const m = line.match(/^\s*(min(?:uto)?\.?\s*|m)?(\d{1,2})\s*[:.)\-–]\s*(?=\S)(.*)$/i);
  if (!m || !m[3] || /^\d*\s*[-*\/·,]\s*\d/.test(m[3]) || /^\d+\s*(kg|lb|%|m\b|km|cal)/i.test(m[3])) return null;
  return { n: Number(m[2]), rest: m[3].trim(), explicit: !!m[1] };
}

const isNoise = (l        ) => /^(afternoon|morning|evening|lunch|night)\s+(workout|run|ride|weight training)$/i.test(l.trim()) || /^(entreno|entrenamiento)\s+de\s+(mañana|tarde|noche)$/i.test(l.trim());

/** Interpreta el texto completo. Devuelve la misma estructura que la lectura de fotos (para reutilizar preguntas y registro). */
export function parseWorkoutText(text        )                                         {
  const lines = deHomoglyph(text).replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
  const out                                         = { sourceKind: 'whiteboard', sections: [], uncertainties: [], unparsed: [] };
  let cur             = null;
  let stationN = 0;
  const close = () => {
    stationN = 0;
    if (!cur) return;
    finalize(cur, out);
    if (cur.items.length || cur.rests) out.sections.push(stripInternal(cur));
    cur = null;
  };
  lines.forEach((line0, idx) => {
    let line = line0.replace(/^(formato|format|esquema)\s*:\s*/i, '');
    if (idx === 0 && (isNoise(line) || (!headerKind(line) && !parseFormat(line) && !/\d/.test(line) && !resolveExercise(line)))) { out.title = line; return; }
    // Rondas escritas una a una: "RONDA 1:" abre un grupo dentro del bloque actual
    const rm = line.replace(/^[\s\-–•*·>]+/, '').match(ROUND_RE);
    if (rm) {
      if (!cur) cur = { kind: 'wod', items: [], rests: 0 };
      (cur.groups ??= []).push({ start: cur.items.length, rests: cur.rests });
      stationN = 0;
      if (!rm[2]?.trim()) return;
      line = rm[2].trim();
    }
    const hk = headerKind(line.split(/[:\-–]/)[0]);
    const fmtLine = parseFormat(line);
    if (hk) {
      close();
      cur = { kind: hk, items: [], rests: 0, title: KIND_LABEL[hk] };
      const tail = line.slice(line.split(/[:\-–]/)[0].length);
      const tf = parseFormat(tail); if (tf) cur.fmt = tf;
      else { const it = parseItem(tail.replace(/^[\s:\-–]+/, '')); if (it?.exercise && /\d/.test(tail)) cur.items.push(it); }   // "Buy in: 1000 m row"
      return;
    }
    // "Press militar" + "4x6 @ 40kg": las series y el peso son del ejercicio anterior
    if (fmtLine?.format === 'sets' && cur && !cur.fmt && cur.items.length) {
      const last = cur.items[cur.items.length - 1];
      const restTxt = line.replace(/^\s*\d+\s*[x×]\s*\d+\s*/i, '').trim();
      if (last.reps == null && !last.repScheme && (!restTxt || !parseItem(restTxt)?.exercise || /^@/.test(restTxt))) {
        const ss = fmtLine.setsReps ?? { sets: 1, reps: 1 };
        last.repScheme = Array(ss.sets).fill(String(ss.reps)).join('-');
        if (restTxt) { const li = parseItem(`x ${restTxt}`); if (li?.loadKg != null) last.loadKg = li.loadKg; else if (li?.loadText) last.loadText = li.loadText; }
        cur.fmt = { format: 'sets' };
        return;
      }
    }
    // "Formato: 2' ON / 1' OFF" completa los intervalos del bloque en curso
    if (fmtLine?.format === 'intervals' && cur && !cur.items.length && (!cur.fmt || cur.fmt.format === 'intervals')) {
      cur.fmt = { ...cur.fmt, ...Object.fromEntries(Object.entries(fmtLine).filter(([, v]) => v != null)) }       ;
      return;
    }
    if (fmtLine && !/^[\-–•*·]/.test(line) && !(fmtLine.format === 'sets' && cur?.fmt)) {
      if (!cur || cur.fmt || cur.items.length) { const metcon = ['amrap', 'for_time', 'rounds', 'chipper', 'intervals', 'tabata'].includes(fmtLine.format);
        const kind            = cur && (cur.fmt || cur.items.length) && metcon && cur.kind !== 'wod' ? 'wod' : cur?.kind ?? (fmtLine.format === 'sets' ? 'strength' : 'wod'); close(); cur = { kind, items: [], rests: 0 }; }
      cur .fmt = fmtLine; cur .title = cur .title ?? KIND_LABEL[cur .kind];
      // Formato y ejercicio en la misma línea: "5x5 back squat @80kg", "21-15-9 thrusters 43/29"
      const sameLine = line.replace(/^\s*\d+\s*[x×]\s*\d+\s*/i, '').trim();
      if (fmtLine.format === 'sets' && sameLine && sameLine !== line.trim()) { const it = parseItem(sameLine); if (it?.exercise) cur .items.push(it); }
      return;
    }
    // "CLEAN COMPLEX": encadenado sin soltar la barra; todos los movimientos van dentro del mismo intervalo
    if (/\bcomplex\b/i.test(line) && !/\d/.test(line)) {
      if (!cur || cur.fmt || cur.items.length) { close(); cur = { kind: 'strength', items: [], rests: 0, title: KIND_LABEL.strength }; }
      cur.complex = true; (cur.prose ??= []).push(`${line.replace(/\s+/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase())}: sin soltar la barra`);
      return;
    }
    if (isProse(line)) { if (cur) (cur.prose ??= []).push(line.replace(/\.$/, '')); else out.title ??= line; return; }
    // Lista numerada "1. 200 m Run", "2) 7 burpees": el número es la posición, no las repeticiones
    let ln = line.match(/^\s*(\d{1,2})[.)]\s+(?=\S)(.*)$/);
    if (ln && !/^\d/.test(ln[2]) && Number(ln[1]) !== stationN + 1) ln = null;     // "10. burpees" sin lista previa = 10 burpees
    if (ln) { stationN = Number(ln[1]); line = ln[2]; }
    const sp = ln ? null : stationPrefix(line);
    if (sp && (sp.explicit || sp.n === stationN + 1)) { stationN = sp.n; line = sp.rest; }
    const setsLine = line.match(/^(\d+)\s*[x×]\s*(\d+)\s+(.+)$/i);
    if (setsLine && !/cal|m\b/i.test(setsLine[2])) {
      if (!cur) cur = { kind: 'strength', items: [], rests: 0 };
      const it = parseItem(setsLine[3]);
      const last = cur.items[cur.items.length - 1];
      if (!it?.exercise && last && last.reps == null && !last.repScheme) {      // "Press militar" + "4x6 @ 40kg"
        last.repScheme = Array(Number(setsLine[1])).fill(setsLine[2]).join('-');
        if (it?.loadKg != null) last.loadKg = it.loadKg; else if (it?.loadText) last.loadText = it.loadText;
        if (!cur.fmt) cur.fmt = { format: 'sets' };
        return;
      }
      if (it?.exercise) { it.reps = Number(setsLine[2]); it.repScheme = Array(Number(setsLine[1])).fill(setsLine[2]).join('-'); cur.items.push(it); if (!cur.fmt) cur.fmt = { format: 'sets' }; }
      return;
    }
    const clean = line.replace(/^[\s\-–•*·>]+/, '').trim();
    if (REST_RE.test(clean)) { if (!cur) cur = { kind: 'wod', items: [], rests: 0 }; cur.rests++; return; }
    // "1 Power Clean + 2 Front Squat": complex dentro del mismo intervalo
    if (/\s\+\s/.test(line)) {
      const parts = line.split(/\s+\+\s+/).map((x) => parseItem(x));
      if (parts.length > 1 && parts.every((x) => x?.exercise)) {
        if (!cur) cur = { kind: 'strength', items: [], rests: 0 };
        parts.forEach((x, k) => { if (k) x .withPrev = true; cur .items.push(x ); });
        return;
      }
    }
    const it = parseItem(line);
    if (!it || !it.exercise) { out.unparsed.push(line); return; }
    if (!cur) cur = { kind: 'wod', items: [], rests: 0 };
    cur.items.push(it);
  });
  close();
  for (const s of out.sections) for (const it of s.items) if (!resolveExercise(it.exercise)) out.uncertainties.push({ field: `ejercicio:${it.raw}`, question: `No reconozco "${it.raw}". ¿Qué ejercicio es?` });
  for (const u of out.unparsed) out.uncertainties.push({ field: `linea:${u}`, question: `No entiendo la línea "${u}". ¿Qué significa?` });
  return out;
}

const sig = (it            ) => [resolveExercise(it.exercise)?.id ?? normalizeName(it.exercise), it.reps, it.repScheme, it.distanceM, it.calories, it.durationS].join('|');

/** Rondas escritas una a una: si son iguales se colapsan en una ronda tipo × N (con el peso de cada ronda); si no, cada ejercicio queda marcado con su ronda. */
function collapseRounds(sec     )                     {
  const g = sec.groups;
  if (!g || g.length < 2) return undefined;
  const prefix = sec.items.slice(0, g[0].start);
  const slices = g.map((x, i) => sec.items.slice(x.start, g[i + 1]?.start ?? sec.items.length));
  const restsPer = g.map((x, i) => (g[i + 1]?.rests ?? sec.rests) - x.rests);
  const same = slices.every((sl) => sl.length === slices[0].length && sl.every((it, k) => sig(it) === sig(slices[0][k]))) && restsPer.every((r) => r === restsPer[0]) && slices[0].length > 0;
  if (same) {
    sec.items = [...prefix, ...slices[0].map((it, k) => {
      const loads = slices.map((sl) => sl[k].loadKg);
      if (loads.some((l) => l != null) && new Set(loads).size > 1) it.loadsByRound = loads.map((l) => l ?? it.loadKg ?? 0);
      return it;
    })];
    sec.rests = restsPer[0];
    return slices.length;
  }
  slices.forEach((sl, i) => sl.forEach((it) => { it.round = i + 1; }));
  return undefined;
}

function finalize(sec     , out               ) {
  const nRounds = collapseRounds(sec);
  const restsNote = (n        ) => `${n} minuto(s) de descanso por ronda`;
  finalizeFmt(sec, out, nRounds, restsNote);
  const extra = [...(sec.prose ?? [])];
  const byRound = sec.items.filter((i) => i.loadsByRound);
  for (const it of byRound) extra.push(`${displayEx(it.exercise)}: ${it.loadsByRound .map((l, r) => `R${r + 1} ${String(l).replace('.', ',')} kg`).join(', ')}`);
  if (extra.length) sec.notes = [sec.notes, ...extra].filter(Boolean).join('. ');
}
const displayEx = (raw        ) => { const r = resolveExercise(raw); return r ? getExercise(r.id) .name : raw; };

function finalizeFmt(sec     , out               , nRounds                    , restsNote                       ) {
  const f = sec.fmt;
  if (!f && nRounds) { sec.rounds = nRounds; if (sec.kind === 'wod') sec.format = 'rounds'; }
  if (!f) {
    // "Deadlift 5-5-5-3-3-3" sin formato ni cabecera: son series de fuerza, no un WOD
    if (!nRounds && sec.items.length && sec.items.length <= 3 && sec.items.every((i) => i.repScheme) && sec.kind === 'wod' && !sec.title) { sec.kind = 'strength'; sec.title = KIND_LABEL.strength; }
    if (sec.kind === 'strength' && sec.items.some((i) => i.repScheme)) sec.format = 'sets';
    return;
  }
  sec.format = f.format;
  if (f.timeCapMin) sec.timeCapMin = f.timeCapMin;
  if (f.format === 'emom') {
    sec.emomIntervalS = f.intervalS ?? 60;
    const slots = (sec.complex || f.every) ? 1 + sec.rests : sec.items.filter((i) => (!i.round || i.round === 1) && !i.withPrev).length + (sec.groups && !nRounds && sec.groups.length > 1 ? Math.round(sec.rests / sec.groups.length) : sec.rests);
    if (!f.rounds && nRounds) f.rounds = nRounds;                       // cada línea (incluidos descansos) ocupa un intervalo
    const totalIntervals = f.durationMin ? Math.round((f.durationMin * 60) / sec.emomIntervalS) : undefined;
    sec.durationMin = f.durationMin ?? (f.rounds && slots ? (f.rounds * slots * sec.emomIntervalS) / 60 : undefined);
    if (f.rounds) sec.rounds = f.rounds;
    else if (totalIntervals && slots) sec.rounds = Math.floor(totalIntervals / slots);
    if (f.rounds && totalIntervals && slots && f.rounds * slots !== totalIntervals) {
      out.uncertainties.push({ field: `emom:${sec.title}`, question: `${sec.title}: ${f.durationMin}' con ${slots} estaciones no da ${f.rounds} rondas exactas. ¿Cuántas rondas hiciste?` });
    }
    if (!sec.rounds) out.uncertainties.push({ field: `emom:${sec.title}`, question: `¿Cuánto duró el EMOM de ${sec.title ?? 'este bloque'} (minutos)?` });
    if (sec.rests) sec.notes = restsNote(sec.rests);
  } else if (f.format === 'intervals') {
    const n = nRounds ?? (sec.groups?.length && sec.groups.length > 1 ? sec.groups.length : f.rounds);
    if (f.workS && f.restS) {
      sec.restS = f.restS;
      sec.durationMin = f.durationMin ?? (n ? (n * (f.workS + f.restS)) / 60 : undefined);
      sec.notes = `${n ? `${n} intervalos de ` : 'Intervalos de '}${f.workS % 60 ? `${f.workS}"` : `${f.workS / 60}'`} de trabajo y ${f.restS % 60 ? `${f.restS}"` : `${f.restS / 60}'`} de descanso`;
    } else sec.durationMin = f.durationMin;
    if (nRounds) sec.rounds = nRounds;                                     // rondas iguales: ronda tipo × N
    else if (!sec.items.some((i) => i.round)) sec.rounds = f.rounds;        // ronda tipo sin desglosar
  } else if (f.format === 'amrap') {
    sec.durationMin = f.durationMin;
  } else if (f.format === 'tabata') {
    sec.rounds = 8; sec.durationMin = 4 * Math.max(1, sec.items.length);
  } else if (f.format === 'for_time' || f.format === 'rounds' || f.format === 'chipper') {
    if (f.rounds) sec.rounds = f.rounds; else if (nRounds) sec.rounds = nRounds;
    if (f.scheme) for (const it of sec.items) if (!it.repScheme && it.reps == null && it.calories == null && it.distanceM == null) it.repScheme = f.scheme;
  } else if (f.format === 'sets' && f.setsReps) {
    for (const it of sec.items) if (!it.repScheme) { it.repScheme = Array(f.setsReps.sets).fill(String(f.setsReps.reps)).join('-'); it.reps = undefined; }
  }
  if (sec.kind === 'wod' && !sec.format) sec.format = 'for_time';
}

function stripInternal(s     )                {
  const { rests: _r, fmt: _f, groups: _g, prose: _p, complex: _c, ...rest } = s;
  void _c;
  void _r; void _f; void _g; void _p;
  if (s.complex || s.fmt?.every) (rest                 ).together = true;
  return rest;
}

const mmss = (sec        ) => `${Math.floor(sec / 60)}'${sec % 60 ? `${String(Math.round(sec % 60)).padStart(2, '0')}"` : ''}`;
/** Volumen resultante (para mostrar al usuario lo que se ha entendido antes de guardar). */
export function describeParsed(p               )           {
  return p.sections.map((s) => {
    const mult = s.rounds ?? 1;
    const fmt = s.format === 'intervals' ? `Intervalos${s.durationMin ? ` ${s.durationMin}'` : ''}${s.rounds ? ` (${s.rounds} rondas)` : ''}` : s.format === 'emom' ? `EMOM ${s.durationMin != null ? mmss(s.durationMin * 60) : '?'} (${mult} rondas${s.emomIntervalS && s.emomIntervalS !== 60 ? `, cada ${mmss(s.emomIntervalS)}` : ''})` : s.format === 'amrap' ? `AMRAP ${s.durationMin ?? '?'}'` : s.format === 'for_time' ? `For Time${s.rounds ? ` ${s.rounds} rondas` : ''}${s.timeCapMin ? ` (cap ${s.timeCapMin}')` : ''}` : s.format ?? '';
    const items = s.items.map((i) => {
      const total = i.repScheme ? i.repScheme.split('-').map(Number).reduce((a, b) => a + b, 0) : (i.reps ?? 0) * (s.format === 'emom' || s.format === 'rounds' || s.rounds ? mult : 1);
      const qty = i.calories != null ? `${i.calories * mult} cal` : i.distanceM != null ? `${i.distanceM * mult} m` : total ? `${total} reps` : i.durationS ? `${(i.durationS * mult) / 60}'` : '';
      const ex = resolveExercise(i.exercise); const nm = ex ? getExercise(ex.id) .name : i.exercise;
      return `${i.round ? `R${i.round} ` : ''}${nm}${i.notes ? ` (${i.notes})` : ''}${qty ? ` · ${qty}` : ''}${i.loadKg != null ? ` @ ${i.loadKg} kg` : i.loadText ? ` (${i.loadText})` : ''}`;
    });
    return `${s.title ?? KIND_LABEL[s.kind]} — ${fmt}: ${items.join('; ')}`;
  });
}
