import { App } from '@capacitor/app';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { createBackPolicy } from './back-policy.js';

const ElectroPrint = registerPlugin('ElectroPrint');
const MAX_EXPORT_BYTES = 15 * 1024 * 1024;
const PRINT_TIMEOUT_MS = 120_000;
let exportDialog = null;
let exportBusy = false;

const isAndroidNative = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

function safeFilename(name) {
  const clean = String(name || 'electropro-export').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim();
  return (clean || 'electropro-export').slice(0, 180);
}

function toastStatus(toast, message) {
  if (typeof toast === 'function') toast(message);
}

function browserDownload(filename, content, mimeType) {
  const blob = new Blob(['\ufeff', content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return { saved: false, downloaded: true };
}

function textToBase64(text, mimeType) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result || '');
      const comma = value.indexOf(',');
      if (comma < 0) return reject(new Error('No se pudo codificar el archivo para compartir.'));
      resolve(value.slice(comma + 1));
    };
    reader.onerror = () => reject(reader.error || new Error('No se pudo preparar el archivo para compartir.'));
    reader.readAsDataURL(new Blob([text], { type: mimeType }));
  });
}

function closeExportDialog() {
  const dialog = document.querySelector('#ep-export-dialog[open]');
  if (!dialog) return false;
  dialog.close();
  return true;
}

function ensureExportDialog(toast) {
  if (exportDialog?.isConnected) return exportDialog;
  const dialog = document.createElement('dialog');
  dialog.id = 'ep-export-dialog';
  dialog.className = 'ep-export-dialog';
  dialog.innerHTML = `
    <form method="dialog" class="ep-export-card">
      <h2>Guardar o compartir</h2>
      <p class="note ep-export-filename"></p>
      <p class="note">Elige dónde llevar el archivo. ElectroPro no envía los datos a un servidor.</p>
      <div class="ep-export-actions">
        <button type="button" class="b" data-export-choice="save">Guardar archivo…</button>
        <button type="button" class="b s" data-export-choice="share">Compartir…</button>
        <button type="submit" class="b s">Cancelar</button>
      </div>
    </form>`;
  dialog.addEventListener('click', async (event) => {
    if (event.target === dialog) {
      dialog.close();
      return;
    }
    const button = event.target.closest('[data-export-choice]');
    if (!button || exportBusy || !dialog._exportPayload) return;
    const payload = dialog._exportPayload;
    exportBusy = true;
    for (const item of dialog.querySelectorAll('[data-export-choice]')) item.disabled = true;
    try {
      if (button.dataset.exportChoice === 'save') {
        toastStatus(toast, 'Abriendo el selector de destino…');
        const result = await ElectroPrint.saveFile(payload);
        dialog.close();
        toastStatus(toast, result?.cancelled ? 'Guardado cancelado.' : 'Archivo guardado en la ubicación elegida.');
      } else {
        toastStatus(toast, 'Preparando archivo para compartir…');
        const path = `${Date.now()}-${payload.filename}`;
        const data = await textToBase64(payload.content, payload.mimeType);
        const { uri } = await Filesystem.writeFile({ path, data, directory: Directory.Cache });
        await Share.share({
          title: payload.filename,
          text: 'Archivo exportado desde ElectroPro.',
          files: [uri],
          dialogTitle: 'Compartir archivo',
        });
        dialog.close();
        toastStatus(toast, 'Se abrió la hoja de compartir de Android.');
        setTimeout(() => Filesystem.deleteFile({ path, directory: Directory.Cache }).catch(() => {}), 15 * 60_000);
      }
    } catch (error) {
      const message = String(error?.message || error || 'Error desconocido');
      if (/cancel|canceled|cancelled/i.test(message)) toastStatus(toast, 'Acción cancelada; el proyecto sigue abierto.');
      else toastStatus(toast, `No se pudo exportar: ${message.slice(0, 180)}`);
    } finally {
      exportBusy = false;
      for (const item of dialog.querySelectorAll('[data-export-choice]')) item.disabled = false;
      if (dialog.open) dialog.querySelector('[data-export-choice="save"]')?.focus();
      dialog._exportPayload = null;
    }
  });
  dialog.addEventListener('close', () => {
    dialog._exportPayload = null;
    exportBusy = false;
  });
  document.body.append(dialog);
  exportDialog = dialog;
  return dialog;
}

function browserPrint(html) {
  return new Promise((resolve, reject) => {
    const frame = document.createElement('iframe');
    frame.setAttribute('title', 'Vista de impresión de ElectroPro');
    frame.setAttribute('aria-hidden', 'true');
    Object.assign(frame.style, {
      position: 'fixed',
      left: '0',
      top: '0',
      width: '2px',
      height: '2px',
      border: '0',
      opacity: '0.01',
      zIndex: '-1',
    });
    let finished = false;
    const cleanup = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      frame.remove();
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('La impresión no respondió dentro del tiempo esperado.'));
    }, PRINT_TIMEOUT_MS);
    frame.addEventListener('error', () => {
      cleanup();
      reject(new Error('No se pudo preparar la vista de impresión.'));
    }, { once: true });
    frame.addEventListener('load', () => {
      try {
        const target = frame.contentWindow;
        if (!target || typeof target.print !== 'function') throw new Error('Este navegador no ofrece impresión.');
        target.addEventListener('afterprint', () => {
          cleanup();
          resolve({ printed: true });
        }, { once: true });
        target.focus();
        setTimeout(() => {
          try {
            target.print();
            resolve({ printed: true });
          } catch (error) {
            cleanup();
            reject(error);
          }
        }, 150);
      } catch (error) {
        cleanup();
        reject(error);
      }
    }, { once: true });
    document.body.append(frame);
    frame.srcdoc = html;
  });
}

export async function printReport(html, jobName = 'ElectroPro') {
  if (typeof html !== 'string' || !html.trim()) throw new TypeError('El informe está vacío.');
  if (isAndroidNative()) return ElectroPrint.printDocument({ html, jobName: safeFilename(jobName) });
  return browserPrint(html);
}

export async function exportTextFile({ filename, content, mimeType, toast }) {
  const safeName = safeFilename(filename);
  if (typeof content !== 'string') throw new TypeError('El contenido del archivo debe ser texto.');
  const byteLength = new TextEncoder().encode(content).byteLength;
  if (byteLength > MAX_EXPORT_BYTES) throw new RangeError('El archivo supera el límite de 15 MiB.');
  if (!/^(text\/(html|plain|css)|image\/svg\+xml|application\/(json|pdf))$/.test(mimeType)) {
    throw new TypeError('Tipo de archivo no permitido para exportar.');
  }
  if (!isAndroidNative()) return browserDownload(safeName, content, mimeType);
  const dialog = ensureExportDialog(toast);
  dialog._exportPayload = { filename: safeName, content, mimeType };
  dialog.querySelector('.ep-export-filename').textContent = safeName;
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('[data-export-choice="save"]')?.focus();
  return { pending: true };
}

export function closeTopDialog() {
  return closeExportDialog();
}

export async function installAndroidBackButton({ routeBack, toast }) {
  if (!isAndroidNative()) return false;
  const handleBack = createBackPolicy({
    routeBack,
    closeDialog: closeTopDialog,
    exitApp: async () => {
      try {
        await App.exitApp();
      } catch (error) {
        toastStatus(toast, `No se pudo cerrar ElectroPro: ${String(error?.message || error).slice(0, 140)}`);
      }
    },
    toast,
  });
  await App.addListener('backButton', handleBack);
  return true;
}
