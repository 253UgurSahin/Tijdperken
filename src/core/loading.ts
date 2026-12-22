// Het laadscherm: zichtbaar tot het eerste beeld van de wereld klaar is. Kan deze browser geen 3D tekenen, dan staat
// dat hier in gewone taal. (Dit bestand laadt als eerste: gaat het daarna mis, dan staat de uitleg er al.)
const cover = document.getElementById('loading'),
  words = document.getElementById('loadingWords'),
  bar = document.getElementById('loadingBar');

function canDraw3D(): boolean {
  try {
    const canvas = document.createElement('canvas'),
      gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    gl?.getExtension('WEBGL_lose_context')?.loseContext(); // (meteen weer vrijgeven)
    return !!gl;
  } catch {
    return false;
  }
}
if (!canDraw3D() && words) {
  cover?.classList.add('stuck');
  words.textContent =
    'Deze browser kan de 3D-wereld niet tekenen. Zet hardwareversnelling (WebGL) aan bij de instellingen van je ' +
    'browser, of probeer het in een nieuwe Chrome, Edge, Firefox of Safari.';
}

/** Hoe ver het laden is (0..1). */
export function setLoading(share: number): void {
  if (bar) bar.style.width = `${Math.round(share * 100)}%`;
}
/** De wereld is er: het laadscherm verdwijnt zacht. */
export function loadingDone(): void {
  if (!cover || cover.classList.contains('gone')) return;
  setLoading(1);
  cover.classList.add('gone');
  setTimeout(() => (cover.hidden = true), 600);
}
