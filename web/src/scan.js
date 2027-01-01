// Reads the QR code of a match, with the camera or from a photo. Only the game's
// number is taken from the code: whatever address it carries is never opened.
import { gameIn } from './game.js';
import { sheet } from './shell.js';
import { h } from './ui.js';
import { w } from './words.js';

const EVERY_MS = 150;
const SIDE = 800; // longest side to look at: enough to read it, and quick on a phone

/** The text of the QR code in a picture or a video frame, or `null`. */
function read(jsQR, canvas, source, width, height) {
  const k = Math.min(1, SIDE / Math.max(width, height));
  canvas.width = Math.round(width * k); canvas.height = Math.round(height * k);
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(source, 0, 0, canvas.width, canvas.height);
  const { data } = g.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(data, canvas.width, canvas.height)?.data ?? null;
}

/** Opens the scanner and calls `found` with the number of the match. */
export function scanGame(found) {
  const video = h('video', { playsinline: true, muted: true, 'aria-label': w.scan });
  video.muted = true; // the attribute alone does not count when it is set from code
  const view = h('div', { class: 'viewfinder' }, video, h('i'));
  const note = h('p', { class: 'note', role: 'status' }, w.askingCamera);
  const photo = h('input', { type: 'file', accept: 'image/*', onchange: () => fromPhoto() });
  const canvas = document.createElement('canvas');
  const lib = import('jsqr').then((m) => m.default);
  let stream = null; let timer = 0; let open = true;

  const box = sheet(w.scan, view, note, h('label', { class: 'btn ghost photo' }, w.usePhoto, photo));
  box.addEventListener('close', () => { open = false; clearTimeout(timer); stream?.getTracks().forEach((x) => x.stop()); });

  /** True when the text was a match, and the scanner is done. */
  function take(text) {
    if (!text) return false;
    const id = gameIn(text);
    if (!id) { note.textContent = w.otherQr; return false; }
    box.close();
    found(id);
    return true;
  }
  async function fromPhoto() {
    const file = photo.files[0];
    if (!file) return;
    try {
      const picture = await createImageBitmap(file);
      const text = read(await lib, canvas, picture, picture.width, picture.height);
      if (open && !take(text) && !text) note.textContent = w.noQr;
    } catch (e) { console.warn(e); note.textContent = w.noQr; }
    photo.value = ''; // so the same photo can be tried again
  }
  async function start() {
    try {
      // Browsers only lend the camera to pages served over https.
      if (!navigator.mediaDevices) throw new Error('no camera here');
      const got = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment' } });
      if (!open) { got.getTracks().forEach((x) => x.stop()); return; }
      stream = got; video.srcObject = got;
      await video.play();
      const jsQR = await lib;
      note.textContent = w.aim;
      const look = () => {
        if (!open || (video.videoWidth && take(read(jsQR, canvas, video, video.videoWidth, video.videoHeight)))) return;
        timer = setTimeout(look, EVERY_MS);
      };
      look();
    } catch (e) {
      if (!open) return;
      console.warn(e);
      view.hidden = true;
      note.textContent = e.name === 'NotAllowedError' ? w.cameraDenied : w.noCamera;
    }
  }
  start();
}
