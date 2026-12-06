// Esquema unifilar ilustrativo. El render responsive solo cambia la presentación, no los cálculos del proyecto.
import { escapeHTML as E } from '../ui/dom.js';
import { circuitColor } from './planModel.js';

const SVG_WIDTH = 420;
const CENTER_X = 210;
const COL_X = [110, 310];
const MAX_LABEL_LINES = 5;
const MAX_LABEL_CHARS = 24;

function wrapSvgText(value, maxChars = MAX_LABEL_CHARS) {
  const text = String(value ?? '—').replace(/\s+/g, ' ').trim() || '—';
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (let word of words) {
    while (word.length > maxChars) {
      if (line) { lines.push(line); line = ''; }
      lines.push(word.slice(0, maxChars));
      word = word.slice(maxChars);
    }
    if (!word) continue;
    if (!line) line = word;
    else if (line.length + word.length + 1 <= maxChars) line += ` ${word}`;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  if (lines.length <= MAX_LABEL_LINES) return lines;
  const visible = lines.slice(0, MAX_LABEL_LINES);
  visible[MAX_LABEL_LINES - 1] = `${visible[MAX_LABEL_LINES - 1].slice(0, maxChars - 1)}…`;
  return visible;
}

function svgTextLines(lines, x, y, { size = 9, bold = false, color = '#111' } = {}) {
  return `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}"${bold ? ' font-weight="bold"' : ''} fill="${color}">${lines
    .map((line, index) => `<tspan x="${x}" dy="${index === 0 ? 0 : 12}">${E(line)}</tspan>`)
    .join('')}</text>`;
}

function numericProtection(circuit, intermediate) {
  if (intermediate.protectionCandidate != null && Number.isFinite(Number(intermediate.protectionCandidate))) {
    return String(intermediate.protectionCandidate);
  }
  const declared = String(circuit.protections || '').split(/[\s,;]+/).map(Number).find(value => Number.isFinite(value) && value > 0);
  return declared == null ? '?' : String(declared);
}

function labelCircuit(circuit) {
  const intermediate = circuit.result?.intermediate || {};
  const section = circuit.section || intermediate.IzSection || '?';
  const conductorCount = (Array.isArray(circuit.conductors) && circuit.conductors.length)
    || (circuit.system === 'three' ? 4 : 2);
  const hasPE = circuit.includePE !== false;
  const conductors = `${Math.max(1, conductorCount - (hasPE ? 1 : 0))}x${String(section).replace('.', ',')}${hasPE ? '+T' : ''} mm²`;
  return {
    name: wrapSvgText(circuit.name || 'Circuito'),
    spec: wrapSvgText(conductors),
    power: wrapSvgText(`${circuit.activePowerW ?? '—'} W`),
    intermediate,
  };
}

export function svgUnifilar(project = {}) {
  const circuits = Array.isArray(project.circuits) ? project.circuits : [];
  const labels = circuits.map(labelCircuit);
  const rows = [];
  for (let index = 0; index < circuits.length; index += 2) {
    const rowLabels = labels.slice(index, index + 2);
    const maxNames = Math.max(1, ...rowLabels.map(item => item.name.length));
    const maxSpecs = Math.max(1, ...rowLabels.map(item => item.spec.length));
    const maxPowers = Math.max(1, ...rowLabels.map(item => item.power.length));
    rows.push({ start: index, labels: rowLabels, maxNames, maxSpecs, maxPowers,
      height: 112 + maxNames * 12 + 5 + maxSpecs * 12 + 5 + maxPowers * 12 + 12 });
  }
  const busStartY = 142;
  const totalRowsHeight = rows.reduce((sum, row) => sum + row.height, 0);
  const height = Math.max(420, busStartY + totalRowsHeight + 38);
  const projectName = String(project.name || 'Proyecto').trim() || 'Proyecto';
  const title = projectName.length > 44 ? `${projectName.slice(0, 43)}…` : projectName;
  const out = [];

  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SVG_WIDTH} ${height}" width="${SVG_WIDTH}" height="${height}" role="img" aria-label="Esquema unifilar de ${E(projectName)}" font-family="Arial,sans-serif" font-size="10">`);
  out.push(`<title>Esquema unifilar básico — ${E(projectName)}</title>`);
  out.push(`<rect width="${SVG_WIDTH}" height="${height}" fill="#fff"/>`);
  out.push(`<text x="12" y="20" font-size="11" font-weight="bold">Esquema unifilar — ${E(title)}</text>`);
  out.push(`<rect x="${CENTER_X - 82}" y="32" width="164" height="26" fill="none" stroke="#000"/>`);
  out.push(`<text x="${CENTER_X}" y="49" text-anchor="middle" font-size="9">Acometida / medidor</text>`);
  out.push(`<line x1="${CENTER_X}" y1="58" x2="${CENTER_X}" y2="75" stroke="#000"/>`);
  out.push(`<rect x="${CENTER_X - 96}" y="75" width="192" height="38" fill="none" stroke="#000"/>`);
  out.push(`<text x="${CENTER_X}" y="90" text-anchor="middle" font-size="9">Protección general / diferencial</text>`);
  out.push(`<text x="${CENTER_X}" y="104" text-anchor="middle" font-size="8" fill="#555">Calibres a definir por el profesional</text>`);
  out.push(`<line x1="${CENTER_X}" y1="113" x2="${CENTER_X}" y2="${busStartY}" stroke="#000" stroke-width="2"/>`);

  let rowY = busStartY;
  for (const row of rows) {
    const rowPositions = row.labels.map((_label, localIndex) => COL_X[localIndex]);
    const left = Math.min(CENTER_X, ...rowPositions);
    const right = Math.max(CENTER_X, ...rowPositions);
    out.push(`<line x1="${left}" y1="${rowY}" x2="${right}" y2="${rowY}" stroke="#000" stroke-width="2"/>`);
    row.labels.forEach((label, localIndex) => {
      const index = row.start + localIndex;
      const circuit = circuits[index];
      const x = COL_X[localIndex];
      const color = circuitColor(index);
      const boxY = rowY + 16;
      const circleY = rowY + 72;
      const nameY = rowY + 98;
      const specY = nameY + row.maxNames * 12 + 5;
      const powerY = specY + row.maxSpecs * 12 + 5;
      const poles = circuit.poles || (circuit.system === 'three' ? 3 : 1);
      out.push(`<line x1="${x}" y1="${rowY}" x2="${x}" y2="${boxY}" stroke="${color}" stroke-width="2"/>`);
      out.push(`<rect x="${x - 40}" y="${boxY}" width="80" height="38" fill="none" stroke="#000"/>`);
      out.push(`<text x="${x}" y="${boxY + 15}" text-anchor="middle" font-size="9">${E(poles)}P</text>`);
      out.push(`<text x="${x}" y="${boxY + 30}" text-anchor="middle" font-size="8" font-weight="bold">${E(numericProtection(circuit, label.intermediate))} A ${E(circuit.curve || 'C')}</text>`);
      out.push(`<line x1="${x}" y1="${boxY + 38}" x2="${x}" y2="${circleY - 12}" stroke="${color}" stroke-width="2"/>`);
      out.push(`<circle cx="${x}" cy="${circleY}" r="11" fill="${color}"/>`);
      out.push(`<text x="${x}" y="${circleY + 3}" text-anchor="middle" fill="#fff" font-size="8" font-weight="bold">C${index + 1}</text>`);
      out.push(svgTextLines(label.name, x, nameY, { bold: true, size: 9 }));
      out.push(svgTextLines(label.spec, x, specY, { size: 8 }));
      out.push(svgTextLines(label.power, x, powerY, { size: 8, color: '#555' }));
    });
    rowY += row.height;
  }

  out.push(`<text x="12" y="${height - 12}" font-size="7.5" fill="#555">Esquema ilustrativo generado por ElectroPro. No es certificado ni plano oficial; verificar con el profesional matriculado.</text>`);
  out.push('</svg>');
  return out.join('');
}
