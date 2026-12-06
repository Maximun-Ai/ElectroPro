import { escapeHTML as e } from '../ui/dom.js';
import { formatMoney } from './money.js';
import { isSafeLogo } from '../data/schema.js';

// CSS constante de respaldo para HTML descargable; solo ese bloque lleva un hash CSP.
const STANDALONE_CSS = '@page{size:A4;margin:1.8cm}body{font-family:system-ui,sans-serif;font-size:12px;color:#111}table{width:100%;border-collapse:collapse;margin:8px 0}td,th{border:1px solid #bbb;padding:4px 6px;text-align:left}th{background:#eee}.r{text-align:right}h1{margin:0}small{color:#555}.report-logo{max-height:60px;float:right}';
const STANDALONE_CSS_HASH = 'sha256-zt4thpL03h8Jik/c5qd9R4KFE8vE2hugALKv/+sXML8=';

function trustedOrigin(value) {
  if (typeof value !== 'string' || !value || value.length > 2048) return '';
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return '';
    return url.origin;
  } catch {
    return '';
  }
}

function legacyQuoteSnapshot(version, project) {
  if (!version || typeof version !== 'object') return null;
  const totals = version.totals && typeof version.totals === 'object' ? version.totals : {};
  const currency = totals.currency || version.currency || project.currency || 'ARS';
  const rows = Array.isArray(totals.items) ? totals.items : (Array.isArray(version.items) ? version.items : []);
  const lines = rows.filter(row => row && typeof row === 'object').map((row, index) => ({
    id: String(row.id || `legacy-${index + 1}`), code: String(row.id || ''), description: row.description || 'Ítem histórico',
    unit: row.unit || 'u', quantity: Number(row.quantity) || 0, unitPriceCents: Number(row.unitPriceCents) || 0,
    totalCents: Number(row.lineCents ?? row.totalCents) || 0, currency, origin: 'Snapshot histórico'
  }));
  const sum = lines.reduce((value, line) => value + line.totalCents, 0);
  const validity = Number.parseInt(String(version.validity || '').match(/\d{1,3}/)?.[0] || '15', 10);
  return {
    version: version.id || '1', issuedAt: version.issuedAt || '', validityDays: Number.isInteger(validity) ? validity : 15,
    priceListId: 'snapshot-histórico', priceDate: version.issuedAt || '', conditions: version.terms || '',
    professional: version.profile || {}, project: version.project || null,
    quote: {
      currency, lines,
      subtotalCents: Number(totals.materialsCents ?? totals.subtotalCents) || sum,
      discountCents: Number(totals.discountCents) || 0, marginCents: Number(totals.marginCents) || 0,
      extraCents: Number(totals.additionalCents ?? totals.extraCents) || 0, taxCents: Number(totals.taxCents) || 0,
      totalCents: Number(totals.totalCents) || sum
    },
    rubros: [{ name: 'Detalle histórico', lines, subtotalCents: sum }], missing: []
  };
}

const numberES = value => Number(value).toLocaleString('es-AR', { maximumFractionDigits: 2 });

export function buildReportDocument(project, kind = 'memory', profile = {}, ctx = {}, assetOrigin = '', standalone = false) {
  // Compatibility with the earlier helper, where argument four was an origin URL.
  if (typeof ctx === 'string') {
    if (!assetOrigin) assetOrigin = ctx;
    ctx = {};
  }
  if (!ctx || typeof ctx !== 'object' || Array.isArray(ctx)) ctx = {};
  const origin = trustedOrigin(assetOrigin);
  const originPath = path => origin ? `${origin}${path}` : path;
  const p = project && typeof project === 'object' ? project : {};
  const oldVersion = !Array.isArray(p.quotes) && Array.isArray(p.quote?.versions) ? p.quote.versions.slice(-1)[0] : null;
  const currentVersion = Array.isArray(p.quotes) ? p.quotes.slice(-1)[0] : null;
  const quoteSnapshot = kind === 'quote' ? (currentVersion || legacyQuoteSnapshot(oldVersion, p)) : null;
  const displayProject = quoteSnapshot?.project && typeof quoteSnapshot.project === 'object' ? { ...p, ...quoteSnapshot.project } : p;
  const pr = profile || {};
  const professional = kind === 'quote' && quoteSnapshot?.professional
    ? quoteSnapshot.professional
    : (kind === 'quote' && oldVersion?.profile ? oldVersion.profile : (ctx.professional || currentVersion?.professional || {}));
  const logo = isSafeLogo(professional.logo) ? `<img src="${e(professional.logo)}" alt="" class="report-logo">` : '';
  const professionalText = [
    professional.name,
    professional.license ? `Mat. ${professional.license}` : '',
    professional.company && professional.company !== professional.name ? professional.company : '',
    professional.phone,
    professional.email
  ].filter(Boolean).map(e).join(' · ');
  const head = `${logo}<h1>${e(displayProject.name)}</h1><p>Cliente: ${e(displayProject.client)} · Dirección: ${e(displayProject.siteAddress)} · Zona: ${e(displayProject.zone)}</p>${professionalText ? `<p>Profesional: ${professionalText}</p>` : ''}<p><small>Perfil normativo: ${e(pr.name || pr.id || 'sin perfil verificado')} ${pr.version ? `v${e(pr.version)}` : ''}</small></p>`;
  const foot = '<p><em>No es certificado profesional. Este documento no es un certificado de conformidad y no sustituye la reglamentación vigente ni la inspección en obra. Herramienta de asistencia técnica y estimación.</em></p>';
  let body;
  let title;

  if (kind === 'quote') {
    title = 'Presupuesto';
    const q = quoteSnapshot;
    if (!q) {
      const oldMaterials = Array.isArray(p.materials) ? p.materials : [];
      if (!oldMaterials.length) body = '<p>Sin versión emitida.</p>';
      else {
        const currency = p.quote?.currency || p.currency || 'ARS';
        body = `<p>Detalle actual, sin snapshot emitido · Moneda: ${e(currency)}</p><table><thead><tr><th>Descripción</th><th class="r">Cantidad</th><th>Unidad</th><th class="r">Precio</th></tr></thead><tbody>${oldMaterials.map(line => `<tr><td>${e(line.description)}</td><td class="r">${e(line.quantity)}</td><td>${e(line.unit || 'u')}</td><td class="r">${formatMoney(Number(line.unitPriceCents) || 0, currency)}</td></tr>`).join('')}</tbody></table>`;
      }
    } else {
      const z = q.quote || {};
      const currency = z.currency || p.currency || 'ARS';
      const money = value => formatMoney(Number(value) || 0, currency);
      const rubros = Array.isArray(q.rubros) && q.rubros.length ? q.rubros : [{ name: 'Detalle', lines: z.lines || [], subtotalCents: z.subtotalCents || 0 }];
      body = `<p>Presupuesto N° ${e(q.version ?? '1')} · emitido ${e(q.issuedAt)} · vigencia ${e(q.validityDays || 15)} días</p>` +
        rubros.map(r => `<h3>${e(r.name)}</h3><table><thead><tr><th>Cód.</th><th>Descripción</th><th class="r">Cant.</th><th>Un.</th><th class="r">P. unit.</th><th class="r">Importe</th><th>Origen</th></tr></thead><tbody>${(r.lines || []).map(line => `<tr><td>${e(line.code || '')}</td><td>${e(line.description)}</td><td class="r">${e(line.quantity)}</td><td>${e(line.unit)}</td><td class="r">${money(line.unitPriceCents)}</td><td class="r">${money(line.totalCents)}</td><td>${e(line.origin || '')}</td></tr>`).join('')}<tr><th colspan="5">Subtotal ${e(r.name)}</th><th class="r">${money(r.subtotalCents)}</th><th></th></tr></tbody></table>`).join('') +
        `<table><tr><td>Subtotal</td><td class="r">${money(z.subtotalCents)}</td></tr><tr><td>Descuento</td><td class="r">−${money(z.discountCents)}</td></tr><tr><td>Margen</td><td class="r">${money(z.marginCents)}</td></tr><tr><td>Adicionales</td><td class="r">${money(z.extraCents)}</td></tr><tr><td>Impuesto</td><td class="r">${money(z.taxCents)}</td></tr><tr><th>TOTAL ${e(currency)}</th><th class="r">${money(z.totalCents)}</th></tr></table>` +
        `<p><small>Precios según lista ${e(q.priceListId || '')} del ${e(q.priceDate || '')}. Cantidades estimadas desde plano y reglas configurables.${q.missing?.length ? ` Ítems sin precio al emitir: ${q.missing.map(e).join(', ')}.` : ''}</small></p>${q.conditions ? `<h3>Condiciones</h3><p>${e(q.conditions)}</p>` : ''}`;
    }
  } else if (kind === 'unifilar') {
    title = 'Esquema unifilar';
    body = ctx.svg || '<p>Sin esquema.</p>';
  } else {
    title = 'Memoria técnica';
    const lengths = Object.entries(ctx.lengths || {});
    const protections = ctx.protections || [];
    body = (protections.length ? `<h3>Cortocircuito y selectividad (verificación preliminar)</h3><ul>${protections.map(x => `<li>${e(x.name)}: ${e(x.sc.status)}${x.sc.checks.map(k => ` | ${e(k.rule)}: ${k.ok ? 'cumple' : 'NO cumple'} (${e(k.got)} vs ${e(k.expected)})`).join('')}${x.sc.missing.length ? ` | falta: ${x.sc.missing.map(e).join('; ')}` : ''} | selectividad: ${e(x.sel.status)}</li>`).join('')}</ul>` : '') +
      (lengths.length ? `<h3>Recorridos medidos en el plano</h3><ul>${lengths.map(([key, value]) => `<li>${e(key)}: ${e(value)} m (longitud geométrica)</li>`).join('')}</ul>` : '') +
      ((p.circuits || []).map(circuit => {
        const result = circuit.result;
        const intermediate = result?.intermediate || {};
        if (!result && circuit.calculationSnapshot) {
          const snapshot = circuit.calculationSnapshot;
          const drop = snapshot.voltageDrop || {};
          const section = snapshot.sectionCandidate?.sectionMm2;
          const protection = snapshot.protectionCandidateA;
          return `<h3>${e(circuit.name)} <small>(registro heredado)</small></h3><p>P=${e(circuit.activePowerW)} W · V=${e(circuit.voltageV)} V · cosφ=${e(circuit.powerFactor)} · L=${e(circuit.lengthM)} m · R=${circuit.resistanceOhmPerKm != null ? `${numberES(circuit.resistanceOhmPerKm)} Ω/km` : '—'}</p><p>Estado: ${e(snapshot.status || 'INCOMPLETO')} · ${snapshot.currentA != null ? `${numberES(snapshot.currentA)} A` : 'corriente —'} · ${section != null ? `${numberES(section)} mm² · candidata` : 'sección —'} · ${protection != null ? `${numberES(protection)} A · candidata` : 'protección —'} · ΔV=${drop.volts != null ? `${numberES(drop.volts)} V` : '—'}</p>${Array.isArray(snapshot.missing) && snapshot.missing.length ? `<p>Faltantes: ${snapshot.missing.map(e).join(', ')}</p>` : ''}`;
        }
        return `<h3>${e(circuit.name)} <small>(${circuit.system === 'three' ? 'trifásico' : 'monofásico'})</small></h3><p>P=${e(circuit.activePowerW)} W · V=${e(circuit.voltageV)} V · cosφ=${e(circuit.powerFactor)} · L=${e(circuit.lengthM)} m</p>` +
          (result ? `<p>Estado: ${e(result.status)} · Ib=${intermediate.Ib != null ? intermediate.Ib.toFixed(2) : '—'} A · Sección: ${e(intermediate.IzSection ?? '—')} mm² · In: ${e(intermediate.protectionCandidate ?? '—')} A · ΔV: ${intermediate.dropPct != null ? `${intermediate.dropPct.toFixed(2)}%` : '—'}</p><p><small>Fórmulas: ${result.formulas.map(e).join(' · ')}</small></p>${result.warnings.length ? `<ul>${result.warnings.map(warning => `<li>${e(warning)}</li>`).join('')}</ul>` : ''}${result.missing.length ? `<p>Faltantes: ${result.missing.map(e).join(', ')}</p>` : ''}` : '<p>Sin cálculo.</p>');
      }).join('') || '<p>Sin circuitos.</p>');
  }

  const csp = standalone
    ? `default-src 'none'; img-src data:; style-src '${STANDALONE_CSS_HASH}'; script-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'`
    : "default-src 'none'; img-src data:; style-src 'self'; script-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'";
  const styles = standalone ? `<style>${STANDALONE_CSS}</style>` : `<link rel="stylesheet" href="${e(originPath('/src/ui/report.css'))}">`;
  const printScript = standalone ? '' : `<script src="${e(originPath('/src/ui/report-print.js'))}" defer></script>`;
  const printPrompt = standalone ? '<p class="no-print">Para imprimir o guardar como PDF, usa la opción Imprimir del navegador.</p>' : '<div class="no-print"><button type="button" data-print>Imprimir / Guardar PDF</button></div>';
  return `<!doctype html><html lang="es-AR"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(displayProject.name)} · ${title}</title>${styles}${printScript}</head><body><header>${head}</header><main><h2>${title}</h2>${body}</main><footer>${foot}</footer>${printPrompt}</body></html>`;
}
