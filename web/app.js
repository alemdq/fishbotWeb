'use strict';
/* Escollera Norte — lee datos.json (lo arma GitHub cada hora) y cuenta si conviene pescar. */

const TZ = 'America/Argentina/Buenos_Aires';
const CLAVE = 'fishbotweb:datos:v1';
const DIA_CORTO = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const DIA_LARGO = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const PIQUE = ['Pique bajo', 'Pique medio', 'Pique alto', 'Pique muy alto'];
const C = {
  ok: '#1E9E62', no: '#D9574A', ola: '#E0A526', mar: '#1D6FA8', marClaro: '#CFE6F5',
  muted: '#5B6F84', texto: '#173047', off: '#C9D8E4', blanco: '#FFFFFF',
};
const COLOR_OLA = { verde: C.ok, amarilla: C.ola, roja: C.no };
const PEZ = 'M1 6C3 2.6 7.5 1.6 10.5 4.2L14 1.5V10.5L10.5 7.8C7.5 10.4 3 9.4 1 6Z';
const P = {
  check: 'M5 12.5l4.5 4.5L19 7.5',
  cross: 'M7 7l10 10M17 7L7 17',
  guion: 'M7 12h10',
  flecha: 'M12 19V5M6 11l6-6 6 6',
  atras: 'M15 6l-6 6 6 6',
  adelante: 'M9 6l6 6-6 6',
};
const NUBE = 'M7 18.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.1 11.6 3.5 3.5 0 0 0 7 18.5z';
const NUBE_ALTA = 'M7 15h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.1 8.1 3.5 3.5 0 0 0 7 15z';
const CIELO = {
  sol: 'M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7z M12 2.5v2 M12 19.5v2 M2.5 12h2 M19.5 12h2 M5.3 5.3l1.4 1.4 M17.3 17.3l1.4 1.4 M5.3 18.7l1.4-1.4 M17.3 6.7l1.4-1.4',
  luna: 'M20 14.2A8 8 0 1 1 9.8 4a6.4 6.4 0 0 0 10.2 10.2z',
  algo_dia: 'M9 3.5v1.5 M3.5 9h1.5 M5.1 5.1l1 1 M12.9 5.1l-1 1 M6.3 11.2A3.5 3.5 0 1 1 12.4 7.8 M9.5 20h8a3.5 3.5 0 0 0 .5-6.96A4.8 4.8 0 0 0 9.3 14.1 3 3 0 0 0 9.5 20z',
  algo_noche: 'M15.5 3.5a4.2 4.2 0 1 0 5 5.2 3.4 3.4 0 0 1-5-5.2z M5 20h8.5a3.5 3.5 0 0 0 .5-6.96A4.8 4.8 0 0 0 4.8 14.1 3 3 0 0 0 5 20z',
  nublado: NUBE,
  niebla: 'M4 9h16 M3 13h18 M5 17h14',
  llovizna: NUBE_ALTA + ' M9 18.5v1 M13 18.5v1 M17 18.5v1',
  lluvia: NUBE_ALTA + ' M8.5 18l-1 2.5 M12.5 18l-1 2.5 M16.5 18l-1 2.5',
  tormenta: NUBE_ALTA + ' M12.5 16l-2 3.5h3l-2 3.5',
  nieve: NUBE_ALTA + ' M9 18.5h.01 M13 18.5h.01 M17 18.5h.01 M11 21h.01 M15 21h.01',
};
const CIELO_TXT = {
  despejado: 'Despejado', algo_nublado: 'Algo nublado', nublado: 'Nublado', niebla: 'Niebla',
  llovizna: 'Llovizna', lluvia: 'Lluvia', tormenta: 'Tormenta', nieve: 'Nieve',
};
const NOMBRE_REGLA = { lluvia: 'la lluvia', prob: 'la chance de lluvia', ola: 'las olas', viento: 'el viento' };

let datos = null;
let diaSel = 0;
let sinRed = false;

/* ─── utilidades ─── */
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const coma = (x, d = 1) => (x == null ? '–' : Number(x).toFixed(d).replace('.', ','));
const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// Todas las horas se manejan como minutos en un mismo marco, sin depender de la zona del celu.
const aMin = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), +s.slice(11, 13) || 0, +s.slice(14, 16) || 0) / 60000;
const hhmm = (s) => s.slice(11, 16);
const diaSemana = (fecha) => new Date(Date.UTC(+fecha.slice(0, 4), +fecha.slice(5, 7) - 1, +fecha.slice(8, 10))).getUTCDay();
const numDia = (fecha) => +fecha.slice(8, 10);
const flechaViento = (grados) => (grados == null ? 0 : (grados + 180) % 360);

function ahora() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
const esHoy = (d) => d.fecha === ahora().slice(0, 10);
const etiquetaDia = (d) => mayus(`${esHoy(d) ? 'hoy, ' : ''}${DIA_LARGO[diaSemana(d.fecha)]} ${numDia(d.fecha)}`);

const svg = (path, { size = 16, stroke = 'currentColor', width = 2, rot = 0 } = {}) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${rot ? ` style="transform:rotate(${rot}deg)"` : ''}><path d="${path}"/></svg>`;
const pez = (w = 13, fill = C.mar, ojo = null) =>
  `<svg width="${w}" height="${Math.round(w * 0.75)}" viewBox="0 0 16 12" aria-hidden="true"><path d="${PEZ}" fill="${fill}"/>${ojo ? `<circle cx="4.3" cy="5.3" r="0.9" fill="${ojo}"/>` : ''}</svg>`;

function iconoCielo(h) {
  if (!h.cielo) return '';
  if (h.cielo === 'despejado') return h.dia === false ? CIELO.luna : CIELO.sol;
  if (h.cielo === 'algo_nublado') return h.dia === false ? CIELO.algo_noche : CIELO.algo_dia;
  return CIELO[h.cielo] || CIELO.nublado;
}

function estado(h) {
  if (h.ok === true) return { clase: 'si', path: P.check, color: C.ok, txt: 'Buena onda' };
  if (h.ok === false) return { clase: 'no', path: P.cross, color: C.no, txt: 'Mejor no' };
  return { clase: 'nada', path: P.guion, color: C.muted, txt: 'Sin pronóstico' };
}

// Motivo en lenguaje común, con el tope de cada regla entre paréntesis
function motivoFrase(m) {
  const R = datos.reglas;
  if (m.regla === 'lluvia') return `Llueve ${coma(m.valor)} mm (tope ${R.lluvia_mm_max} mm)`;
  if (m.regla === 'prob') return `Chance de lluvia del ${m.valor} % (tope ${R.prob_lluvia_max} %)`;
  if (m.regla === 'ola') return `Olas de ${coma(m.valor)} m (tope ${coma(R.ola_max)} m)`;
  if (m.regla === 'viento') return `Viento ${m.rumbo} de ${Math.round(m.valor)} km/h (tope ${m.limite} km/h)`;
  return '';
}

// Lo que más se repite entre las horas que no convienen
function motivoPrincipal(d) {
  const cuenta = {};
  d.horas.forEach((h) => (h.no || []).forEach((m) => { cuenta[m.regla] = (cuenta[m.regla] || 0) + 1; }));
  const top = Object.entries(cuenta).sort((a, b) => b[1] - a[1])[0];
  return top ? NOMBRE_REGLA[top[0]] : null;
}

/* ─── carga ─── */
function edadMin(d) {
  if (!d || !d.generado) return Infinity;
  return aMin(ahora()) - aMin(d.generado);
}

function elegirDia(fechaPreferida) {
  const hoy = ahora().slice(0, 10);
  const i = datos.dias.findIndex((d) => d.fecha === (fechaPreferida || hoy));
  const j = datos.dias.findIndex((d) => d.fecha === hoy);
  diaSel = i >= 0 ? i : (j >= 0 ? j : 0);
}

async function cargar() {
  if (!datos) {
    try {
      const guardado = JSON.parse(localStorage.getItem(CLAVE) || 'null');
      if (guardado && guardado.dias) { datos = guardado; elegirDia(); render(); }
    } catch (e) { /* sin copia guardada */ }
  }
  try {
    const r = await fetch('datos.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const nuevo = await r.json();
    if (!nuevo || !Array.isArray(nuevo.dias) || !nuevo.dias.length) throw new Error('archivo incompleto');
    const fechaActual = datos && datos.dias[diaSel] ? datos.dias[diaSel].fecha : null;
    datos = nuevo;
    sinRed = false;
    try { localStorage.setItem(CLAVE, JSON.stringify(nuevo)); } catch (e) { /* lleno o bloqueado */ }
    elegirDia(fechaActual);
    render();
  } catch (e) {
    sinRed = true;
    if (datos) render(); else renderError();
  }
}

/* ─── dibujo ─── */
function render() {
  const d = datos.dias[diaSel];
  renderEstado();
  renderDias();
  renderVeredicto(d);
  renderResumen(d);
  renderMarea(d);
  renderHoras(d);
  renderPie();
}

function renderError() {
  $('#veredicto').className = 'tarjeta veredicto nada';
  $('#veredicto').innerHTML = `<p class="v-fecha">Sin conexión</p>
    <h2>No pudimos cargar el pronóstico</h2>
    <p class="v-sub">Revisá tu conexión y probá de nuevo.</p>
    <button type="button" class="btn" id="reintentar">Probar de nuevo</button>`;
  $('#reintentar').addEventListener('click', cargar);
}

function renderEstado() {
  const el = $('#estado');
  const hora = datos.generado ? datos.generado.slice(11, 16) : '–';
  const edad = edadMin(datos);
  let clase = 'ok';
  let txt = `Actualizado a las ${hora}`;
  if (sinRed || navigator.onLine === false) {
    clase = 'sin-red';
    txt = `Sin señal · datos de las ${hora}`;
  } else if (edad > 150) {
    clase = 'viejo';
    txt = edad > 60 * 36 ? `Datos del ${datos.generado.slice(8, 10)}/${datos.generado.slice(5, 7)}` : `Datos de hace ${Math.round(edad / 60)} h`;
  }
  el.className = `estado ${clase}`;
  el.textContent = txt;
}

function resumenDia(d) {
  const m = d.mejor ? `conviene de ${d.mejor.desde} a ${d.mejor.hasta} h` : 'no conviene';
  return `${DIA_LARGO[diaSemana(d.fecha)]} ${numDia(d.fecha)}: ${m}`;
}

function renderDias() {
  const nav = $('#dias');
  nav.innerHTML = datos.dias.map((d, i) => {
    const sel = i === diaSel;
    const hay = d.horas.some((h) => h.ok === true);
    return `<button type="button" class="dia${sel ? ' sel' : ''}" data-i="${i}" aria-pressed="${sel}" aria-label="${esc(resumenDia(d))}">
      <span class="dia-ab">${esHoy(d) ? 'Hoy' : DIA_CORTO[diaSemana(d.fecha)]}</span>
      <span class="dia-num">${numDia(d.fecha)}</span>
      <span class="dia-punto${hay ? ' si' : ''}" aria-hidden="true"></span>
    </button>`;
  }).join('');
  const sel = nav.querySelector('.sel');
  if (sel) nav.scrollLeft = sel.offsetLeft - nav.clientWidth / 2 + sel.clientWidth / 2;
}

function renderVeredicto(d) {
  const sec = $('#veredicto');
  const conDatos = d.horas.some((h) => h.ok != null);
  let clase;
  let titulo;
  let sub;
  if (d.mejor) {
    clase = 'si';
    titulo = '¡Conviene pescar!';
    sub = `De ${d.mejor.desde} a ${d.mejor.hasta} h`;
  } else if (conDatos) {
    clase = 'no';
    titulo = 'Hoy no conviene';
    const m = motivoPrincipal(d);
    sub = m ? `Lo que más molesta: ${m}.` : 'Ninguna franja cumple las reglas.';
  } else {
    clase = 'nada';
    titulo = 'Todavía sin pronóstico';
    sub = 'Probá de nuevo más tarde.';
  }
  const fill = clase === 'nada' ? C.mar : C.blanco;
  const off = clase === 'nada' ? C.off : 'rgba(255,255,255,.35)';
  const pique = d.actividad == null ? '' : `<div class="v-pique">${[0, 1, 2].map((i) => pez(18, i < d.actividad ? fill : off)).join('')}<span>${PIQUE[d.actividad]}</span></div>`;
  sec.className = `tarjeta veredicto ${clase}`;
  sec.innerHTML = `
    <p class="v-fecha">${esc(etiquetaDia(d))}</p>
    <h2>${titulo}</h2>
    <p class="v-sub">${esc(sub)}</p>
    ${pique}`;
}

function renderResumen(d) {
  const probs = d.horas.map((h) => h.prob).filter((x) => x != null);
  const probMax = probs.length ? Math.max(...probs) : null;
  const v = d.viento_max ? `${d.viento_max.rumbo} · ${d.viento_max.kmh} km/h` : '–';
  $('#resumen').innerHTML = `
    <div class="stat"><span class="et">Olas hasta</span><span class="va">${d.ola_max == null ? '–' : `${coma(d.ola_max)} m`}</span></div>
    <div class="stat"><span class="et">Viento fuerte</span><span class="va">${esc(v)}</span></div>
    <div class="stat"><span class="et">Chance de lluvia</span><span class="va">${probMax == null ? '–' : `hasta ${probMax} %`}</span></div>`;
}

/* Marea: curva entre pleamares y bajamares, con las franjas de pique abajo */
function eventosMarea() {
  return (datos.mareas || []).map((e) => ({ t: aMin(e.ts), h: e.altura ?? (e.tipo === 'alta' ? 1.4 : 0.6), tipo: e.tipo, ts: e.ts }));
}

function nivel(ev, t) {
  if (ev.length < 2 || t < ev[0].t || t > ev[ev.length - 1].t) return null;
  let i = 0;
  while (i < ev.length - 2 && t > ev[i + 1].t) i++;
  const a = ev[i];
  const b = ev[i + 1];
  const f = (t - a.t) / (b.t - a.t);
  return a.h + (b.h - a.h) * (1 - Math.cos(Math.PI * f)) / 2;
}

function periodosDelDia(t0, t1) {
  return (datos.pique || [])
    .map((p) => ({ ...p, a: aMin(p.desde), b: aMin(p.hasta) }))
    .filter((p) => p.b > t0 && p.a < t1);
}

function posAhora(d) {
  if (!esHoy(d)) return null;
  const t = aMin(ahora()) - aMin(`${d.fecha}T06:00`);
  return t >= 0 && t <= 19 * 60 ? t / (19 * 60) : null;
}

function renderMarea(d) {
  const cont = $('#marea');
  const W = Math.max(260, Math.round(cont.clientWidth - 36));
  const H = 170;
  const top = 30, bot = 100, base = 110, laneY = 118, laneH = 26;
  const hMin = 0.2, hMax = 2.1;
  const t0 = aMin(`${d.fecha}T06:00`);
  const t1 = t0 + 19 * 60;
  const X = (t) => (t - t0) / (t1 - t0) * W;
  const Y = (h) => top + (hMax - h) / (hMax - hMin) * (bot - top);
  const ev = eventosMarea();
  const cab = '<div class="marea-cab"><h2>Marea y pique</h2></div>';

  const pts = [];
  for (let t = t0; t <= t1; t += 10) {
    const h = nivel(ev, t);
    if (h != null) pts.push(`${X(t).toFixed(1)} ${Y(h).toFixed(1)}`);
  }
  if (pts.length < 2) {
    cont.innerHTML = `${cab}<p class="vacio">No hay datos de marea para este día.</p>`;
    return;
  }

  let g = '';
  // Bajantes: de cada pleamar a la bajamar siguiente
  for (let i = 0; i < ev.length - 1; i++) {
    if (ev[i].tipo !== 'alta' || ev[i + 1].tipo !== 'baja') continue;
    const a = Math.max(t0, ev[i].t);
    const b = Math.min(t1, ev[i + 1].t);
    if (b <= a) continue;
    const x = X(a);
    const w = X(b) - x;
    g += `<rect x="${x.toFixed(1)}" y="12" width="${w.toFixed(1)}" height="${base - 12}" rx="10" fill="rgba(29,111,168,0.07)"/>`;
    if (w > 60) g += `<text x="${(x + 8).toFixed(1)}" y="24" font-size="11" fill="${C.muted}">bajante</text>`;
  }

  const linea = `M ${pts.join(' L ')}`;
  g += `<path d="${linea} L ${W} ${base} L 0 ${base} Z" fill="rgba(29,111,168,0.14)"/>`;
  g += `<path d="${linea}" fill="none" stroke="${C.mar}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;

  const pos = posAhora(d);
  if (pos != null) {
    const xn = pos * W;
    g += `<line x1="${xn.toFixed(1)}" x2="${xn.toFixed(1)}" y1="14" y2="${base}" stroke="${C.texto}" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="1 4"/>`;
    g += `<text x="${xn.toFixed(1)}" y="10" font-size="11" font-weight="700" fill="${C.texto}" text-anchor="middle">ahora</text>`;
  }

  // Pleamares y bajamares del día
  ev.filter((e) => e.t >= t0 && e.t <= t1).forEach((e) => {
    const x = X(e.t);
    const y = Y(e.h);
    const alta = e.tipo === 'alta';
    const anchor = x < 75 ? 'start' : x > W - 75 ? 'end' : 'middle';
    g += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.8" fill="#fff" stroke="${C.mar}" stroke-width="2.5"/>`;
    g += `<text x="${x.toFixed(1)}" y="${(alta ? y - 10 : y + 18).toFixed(1)}" font-size="12" font-weight="700" fill="${C.mar}" stroke="#fff" stroke-width="4" stroke-linejoin="round" paint-order="stroke" text-anchor="${anchor}">${alta ? 'alta' : 'baja'} ${hhmm(e.ts)} · ${coma(e.h)} m</text>`;
  });

  // Pique: pastillas con pececitos
  const per = periodosDelDia(t0, t1);
  per.forEach((p) => {
    let x = X(Math.max(p.a, t0));
    const w = Math.max(24, X(Math.min(p.b, t1)) - x);
    if (x + w > W) x = W - w;
    const fondo = p.tipo === 'mayor' ? C.mar : C.marClaro;
    const ojo = p.tipo === 'mayor' ? C.mar : C.marClaro;
    const pezFill = p.tipo === 'mayor' ? C.blanco : C.mar;
    const n = p.tipo === 'mayor' ? 2 : 1;
    const total = n * 13 + (n - 1) * 2;
    let fx = x + (w - total) / 2;
    g += `<rect x="${x.toFixed(1)}" y="${laneY}" width="${w.toFixed(1)}" height="${laneH}" rx="13" fill="${fondo}"/>`;
    for (let k = 0; k < n; k++) {
      g += `<g transform="translate(${fx.toFixed(1)} ${laneY + 8}) scale(0.8125)"><path d="${PEZ}" fill="${pezFill}"/><circle cx="4.3" cy="5.3" r="0.9" fill="${ojo}"/></g>`;
      fx += 15;
    }
  });

  // Eje de horas
  ['06', '09', '12', '15', '18', '21', '00'].forEach((lab, i) => {
    const x = X(t0 + i * 180);
    const anchor = i === 0 ? 'start' : i === 6 ? 'end' : 'middle';
    g += `<text x="${x.toFixed(1)}" y="${H - 4}" font-size="12" fill="${C.muted}" text-anchor="${anchor}">${lab}</text>`;
  });

  const desc = ev.filter((e) => e.t >= t0 && e.t <= t1).map((e) => `${e.tipo === 'alta' ? 'marea alta' : 'marea baja'} ${hhmm(e.ts)}`).join(', ');
  const fmt = (p) => `${hhmm(p.desde)} a ${hhmm(p.hasta)}`;
  const mayores = per.filter((p) => p.tipo === 'mayor').map(fmt);
  const menores = per.filter((p) => p.tipo === 'menor').map(fmt);
  const unir = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}` : xs[0]);
  let lista = '';
  if (mayores.length) lista += `<span><span class="pill" style="background:${C.mar}">${pez(12, C.blanco)}${pez(12, C.blanco)}</span>Pique fuerte de ${unir(mayores)}</span>`;
  if (menores.length) lista += `<span><span class="pill" style="background:${C.marClaro}">${pez(12, C.mar)}</span>Pique suave de ${unir(menores)}</span>`;
  const sol = d.sol && d.sol.sale ? `<p class="sol">Sol: sale a las ${d.sol.sale} y se pone a las ${d.sol.pone}</p>` : '';

  cont.innerHTML = `${cab}
    <svg class="marea-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Marea de 06 a 00 h: ${esc(desc)}">${g}</svg>
    ${lista ? `<div class="pique-lista">${lista}</div>` : ''}
    ${sol}`;
}

function horaActualIdx(d) {
  if (!esHoy(d)) return -1;
  const h = ahora().slice(11, 13);
  return d.horas.findIndex((x) => x.h === h && x.ts.slice(0, 10) === d.fecha);
}

function renderHoras(d) {
  const actual = horaActualIdx(d);
  const franja = (hh) => (hh === '00' ? 'Noche' : +hh < 12 ? 'Mañana' : +hh < 18 ? 'Tarde' : 'Noche');
  let franjaPrev = '';
  $('#horas').innerHTML = d.horas.map((h, i) => {
    const f = franja(h.h);
    const cab = f !== franjaPrev ? `<h3 class="franja">${f}</h3>` : '';
    franjaPrev = f;
    const st = estado(h);
    const reglas = new Set((h.no || []).map((m) => m.regla));
    const motivos = (h.no || []).map(motivoFrase);
    let detalle;
    if (h.ok === true) detalle = 'Todo tranquilo';
    else if (h.ok === false) detalle = motivos.slice(0, 2).join(' · ') + (motivos.length > 2 ? ` · y ${motivos.length - 2} más` : '');
    else detalle = 'Todavía no hay pronóstico para esta hora';

    const tags = [
      h.temp != null ? `<span class="tag">${Math.round(h.temp)}°</span>` : '',
      h.viento ? `<span class="tag${reglas.has('viento') ? ' malo' : ''}">${svg(P.flecha, { size: 12, width: 2.8, rot: flechaViento(h.viento.grados) })}${esc(h.viento.rumbo || '')} ${h.viento.kmh} km/h</span>` : '',
      h.ola ? `<span class="tag${reglas.has('ola') ? ' malo' : ''}"><i class="punto-ola" style="background:${COLOR_OLA[h.ola.color] || C.muted}"></i>${coma(h.ola.m)} m</span>` : '',
      h.pique ? `<span class="tag">${pez(14, C.mar)}Pique</span>` : '',
    ].join('');

    return `${cab}<button type="button" class="hora ${st.clase}${i === actual ? ' ahora' : ''}" data-k="${i}" aria-label="${esc(`${h.h} h: ${st.txt}. ${detalle}`)}">
      <span class="h-hora"><strong>${h.h}</strong><small>h</small></span>
      <span class="h-cuerpo">
        <span class="h-estado" style="color:${st.color}">${svg(st.path, { size: 15, stroke: st.color, width: 3 })}${st.txt}${i === actual ? ' · ahora' : ''}</span>
        <span class="h-detalle">${esc(detalle)}</span>
        <span class="h-tags">${tags}</span>
      </span>
      <span class="h-flecha">${svg(P.adelante, { size: 18, stroke: C.muted, width: 2.2 })}</span>
    </button>`;
  }).join('');
}

function renderPie() {
  const R = datos.reglas;
  const f = datos.fuentes || {};
  const avisos = [];
  if (f.clima && f.clima.ok === false) avisos.push(`El clima no se pudo actualizar: lo que ves es de ${f.clima.actualizado ? `las ${f.clima.actualizado.slice(11, 16)} del ${f.clima.actualizado.slice(8, 10)}/${f.clima.actualizado.slice(5, 7)}` : 'antes'}.`);
  if (f.olas && f.olas.ok === false) avisos.push('Las olas no se pudieron actualizar: mostramos el último dato guardado.');
  if (f.mareas && f.mareas.ok === false) avisos.push('No pudimos leer las mareas hoy: usamos las guardadas (no cambian de un día para otro).');
  $('#pie').innerHTML = `
    ${avisos.map((a) => `<p class="aviso">${esc(a)}</p>`).join('')}
    <details class="tarjeta como">
      <summary>¿Cómo decidimos si conviene?</summary>
      <ul>
        <li>Si llueve más de ${R.lluvia_mm_max} mm, no conviene.</li>
        <li>Si la chance de lluvia es de ${R.prob_lluvia_max} % o más, no conviene.</li>
        <li>Con olas de ${coma(R.ola_max)} m o más, no conviene.</li>
        <li>Con viento del sur (S, SE, SO) la escollera te cubre, así que no cuenta en contra.</li>
        <li>Con viento del norte (N, NE, NO) de más de ${R.viento_norte_max} km/h, no conviene.</li>
        <li>Con viento del este u oeste de más de ${R.viento_lateral_max} km/h, no conviene.</li>
        <li>El pique es solo una ayuda: no cambia el veredicto.</li>
      </ul>
    </details>
    <p class="pie-txt">Clima y olas: Open-Meteo · Mareas y pique: tablademareas.com · Se actualiza cada hora.</p>`;
}

/* ─── detalle de una hora ─── */
function abrirDetalle(k) {
  const dlg = $('#detalle');
  renderDetalle(k);
  if (!dlg.open) dlg.showModal();
}

function renderDetalle(k) {
  const d = datos.dias[diaSel];
  const h = d.horas[k];
  const R = datos.reglas;
  const fin = h.h === '23' ? '00' : h.h === '00' ? '01' : String(+h.h + 1).padStart(2, '0');
  const reglas = new Set((h.no || []).map((m) => m.regla));
  const st = estado(h);
  const texto = h.ok === true
    ? 'Ninguna regla lo impide: podés ir tranquilo.'
    : h.ok === false ? `${(h.no || []).map(motivoFrase).join('. ')}.`
      : 'Todavía no hay pronóstico para esta hora.';
  const v = h.viento;
  const o = h.ola;

  const icoRegla = (ok) => (ok
    ? `<span class="r-ico si">${svg(P.check, { size: 14, stroke: C.ok, width: 3.2 })}</span>`
    : `<span class="r-ico no">${svg(P.cross, { size: 14, stroke: C.no, width: 3.2 })}</span>`);
  let topeViento = '–';
  if (v && v.rumbo) {
    if (['S', 'SE', 'SO'].includes(v.rumbo)) topeViento = 'viene del sur, la escollera te cubre';
    else if (['N', 'NE', 'NO'].includes(v.rumbo)) topeViento = `tope con viento del norte: ${R.viento_norte_max} km/h`;
    else topeViento = `tope con viento del este u oeste: ${R.viento_lateral_max} km/h`;
  }
  const filasReglas = h.ok == null ? '' : [
    { nom: 'Lluvia', val: `${coma(h.lluvia)} mm`, tope: `hasta ${R.lluvia_mm_max} mm`, ok: !reglas.has('lluvia') },
    { nom: 'Chance de lluvia', val: `${h.prob ?? '–'} %`, tope: `menos de ${R.prob_lluvia_max} %`, ok: !reglas.has('prob') },
    { nom: 'Olas', val: o ? `<span class="punto-ola" style="background:${COLOR_OLA[o.color]}"></span>${coma(o.m)} m` : '–', tope: `menos de ${coma(R.ola_max)} m`, ok: !reglas.has('ola') },
    { nom: 'Viento', val: v ? `${svg(P.flecha, { size: 13, width: 2.8, rot: flechaViento(v.grados) })} ${v.rumbo} ${v.kmh} km/h` : '–', tope: topeViento, ok: !reglas.has('viento') },
  ].map((r) => `<div class="regla${r.ok ? '' : ' falla'}">${icoRegla(r.ok)}<span class="r-nom">${r.nom}</span><span class="r-val">${r.val}</span><span class="r-tope">${esc(r.tope)}</span></div>`).join('');

  // Marea en esta hora
  const ev = eventosMarea();
  const t = aMin(h.ts);
  const sig = ev.find((e) => e.t > t);
  const marea = sig
    ? `<span class="va">${h.bajante ? 'Está bajando' : 'Está subiendo'} · ${sig.tipo === 'alta' ? 'marea alta' : 'marea baja'} a las ${hhmm(sig.ts)} (${coma(sig.h)} m)</span>`
    : '<span class="va">–</span>';
  const prox = ev.find((e) => e.t > t && e.tipo === 'alta');
  const extraMarea = !h.bajante && prox ? `<span class="extra">La bajante arranca a las ${hhmm(prox.ts)}</span>` : '';

  // Pique en esta hora
  const enHora = periodosDelDia(t, t + 60);
  let pique;
  if (enHora.length) {
    const p = enHora[0];
    pique = `<div class="dato ancho pique"><span class="pez-circ">${pez(22, C.mar, C.marClaro)}</span><span class="pique-txt">
      <span class="va">${p.tipo === 'mayor' ? 'Pique fuerte' : 'Pique suave'} de ${hhmm(p.desde)} a ${hhmm(p.hasta)}</span>
      <span class="et">${esc(p.motivo)}</span></span></div>`;
  } else {
    const sigP = (datos.pique || []).find((p) => aMin(p.desde) >= t + 60);
    pique = `<div class="dato ancho"><span class="et">Pique</span><span class="va">Ahora no hay pique</span>${sigP ? `<span class="extra">El próximo arranca a las ${hhmm(sigP.desde)}${sigP.desde.slice(0, 10) !== h.ts.slice(0, 10) ? ` del ${sigP.desde.slice(8, 10)}/${sigP.desde.slice(5, 7)}` : ''}</span>` : ''}</div>`;
  }

  const sol = d.sol && d.sol.sale ? `sale a las ${d.sol.sale} y se pone a las ${d.sol.pone}` : '–';
  const ant = d.horas[k - 1];
  const sig2 = d.horas[k + 1];
  const pasoTxt = (x) => (x ? `${x.h} h <span class="paso-est" style="color:${estado(x).color}">${x.ok === true ? '✓' : x.ok === false ? '✕' : '–'}</span>` : '');

  $('#detalle').innerHTML = `<div class="d-in">
    <div class="d-nav">
      <button type="button" class="d-cerrar" data-cerrar>${svg(P.atras, { size: 18, width: 2.4, stroke: C.mar })}Volver</button>
      <span class="et">${esc(mayus(`${DIA_LARGO[diaSemana(d.fecha)]} ${numDia(d.fecha)}`))}</span>
    </div>
    <section class="d-hero">
      <h2 id="detalle-titulo" class="d-titulo">A las ${h.h} h</h2>
      <p class="d-hasta">hasta las ${fin} h</p>
      <span class="veredicto-chip ${st.clase}">${svg(st.path, { size: 14, width: 3.2, stroke: 'currentColor' })}${st.txt}</span>
      <p class="d-texto">${esc(texto)}</p>
    </section>
    ${filasReglas ? `<section class="reglas" aria-label="Las cuatro reglas"><h3>Las 4 cosas que miramos</h3>${filasReglas}</section>` : ''}
    <section class="datos" aria-label="Más datos">
      <div class="dato"><span class="et">Temperatura</span><span class="va">${h.temp == null ? '–' : `${Math.round(h.temp)}°`}</span></div>
      <div class="dato"><span class="et">Ráfagas</span><span class="va">${v && v.raf != null ? `${v.raf} km/h` : '–'}</span></div>
      <div class="dato"><span class="et">Cielo</span><span class="va">${esc(CIELO_TXT[h.cielo] || '–')}</span></div>
      <div class="dato"><span class="et">Ola viene del</span><span class="va">${o && o.rumbo ? `${o.rumbo}${o.periodo ? ` · cada ${Math.round(o.periodo)} s` : ''}` : '–'}</span></div>
      <div class="dato ancho"><span class="et">Marea</span>${marea}${extraMarea}</div>
      ${pique}
      <div class="dato ancho"><span class="et">Sol</span><span class="va">${esc(sol)}</span></div>
    </section>
    <div class="d-pasos">
      <button type="button" class="paso" data-paso="${k - 1}" ${ant ? '' : 'disabled'} aria-label="Hora anterior">${svg(P.atras, { size: 18, width: 2.4 })}${pasoTxt(ant)}</button>
      <button type="button" class="paso sig" data-paso="${k + 1}" ${sig2 ? '' : 'disabled'} aria-label="Hora siguiente">${pasoTxt(sig2)}${svg(P.adelante, { size: 18, width: 2.4 })}</button>
    </div>
  </div>`;
}

/* ─── eventos ─── */
document.addEventListener('click', (e) => {
  const dia = e.target.closest('.dia');
  if (dia) { diaSel = +dia.dataset.i; render(); return; }
  const hora = e.target.closest('.hora');
  if (hora) { abrirDetalle(+hora.dataset.k); return; }
  const paso = e.target.closest('[data-paso]');
  if (paso && !paso.disabled) { renderDetalle(+paso.dataset.paso); return; }
  if (e.target.closest('[data-cerrar]')) { $('#detalle').close(); return; }
  if (e.target === $('#detalle')) $('#detalle').close(); // tocar fuera de la hoja
});

let tResize;
window.addEventListener('resize', () => {
  clearTimeout(tResize);
  tResize = setTimeout(() => { if (datos) renderMarea(datos.dias[diaSel]); }, 150);
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && (!datos || edadMin(datos) > 30)) cargar();
});
window.addEventListener('online', cargar);
window.addEventListener('offline', () => { if (datos) renderEstado(); });

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

cargar();
