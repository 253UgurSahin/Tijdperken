// Geeft de bestanden van het spel aan de browser: de pagina, de code en de plaatjes.
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';
import { SERVER_MARK } from '../src/online/server';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.bin': 'application/octet-stream',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
};
// Tekst wordt ingepakt een stuk kleiner; plaatjes en geluiden zijn al ingepakt
const PACKED = new Set(['.html', '.js', '.css', '.json', '.svg', '.glb', '.bin']);
/** Bestanden met een code in hun naam (js/index-B4f2.js) veranderen nooit: die mag een browser altijd bewaren. */
const NEVER_CHANGES = /^\/(js|css|fonts|assets)\/.+-[\w-]{8}\.\w+$/;

/** Een ingepakt bestand in het geheugen, zodat we het maar één keer hoeven in te pakken. */
interface Packed {
  tag: string;
  plain: Buffer;
  br: Buffer;
  gzip: Buffer;
}
const packed = new Map<string, Packed>();
const makeBrotli = promisify(brotliCompress),
  makeGzip = promisify(gzip);

async function pack(path: string, tag: string): Promise<Packed> {
  const before = packed.get(path);
  if (before?.tag === tag) return before;
  let plain = await readFile(path);
  // Een merkje in de pagina: zo weet het spel dat je hier samen kunt spelen (zie src/online/server.ts)
  if (path.endsWith('.html'))
    plain = Buffer.from(
      plain.toString().replace('</title>', `</title>\n    <meta name="${SERVER_MARK}" content="1" />`),
    );
  const [br, zipped] = await Promise.all([
    // (kwaliteit 9: bijna zo klein als het kan, en veel sneller dan de zwaarste stand)
    makeBrotli(plain, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }),
    makeGzip(plain),
  ]);
  const made = { tag, plain, br, gzip: zipped };
  packed.set(path, made);
  return made;
}

/** Het bestand bij een adres, of null als het buiten de map van het spel ligt. */
export function pathFor(root: string, url: string): string | null {
  let path: string;
  try {
    path = decodeURIComponent(url.split(/[?#]/)[0]);
  } catch {
    return null; // een kapot adres
  }
  if (path.includes('\0')) return null;
  const base = resolve(root),
    file = resolve(join(base, path.endsWith('/') ? path + 'index.html' : path));
  return file.startsWith(base + sep) ? file : null;
}

/** Stuur het gevraagde bestand uit de map `root`. */
export async function sendFile(root: string, req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = req.url ?? '/',
    path = pathFor(root, url),
    info = path ? await stat(path).catch(() => null) : null;
  if (!path || !info?.isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Dit bestand is er niet.');
    return;
  }
  const kind = extname(path),
    tag = `"${info.size.toString(36)}-${Math.round(info.mtimeMs).toString(36)}"`;
  res.setHeader('Content-Type', TYPES[kind] ?? 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('ETag', tag);
  const [page] = url.split('?');
  const keep = NEVER_CHANGES.test(page)
    ? 'public, max-age=31536000, immutable'
    : kind === '.html'
      ? 'no-cache'
      : 'public, max-age=86400';
  res.setHeader('Cache-Control', keep);
  if (req.headers['if-none-match'] === tag) {
    res.writeHead(304).end();
    return;
  }
  if (PACKED.has(kind)) {
    const accepts = String(req.headers['accept-encoding'] ?? ''),
      way = accepts.includes('br') ? 'br' : accepts.includes('gzip') ? 'gzip' : 'plain',
      body = (await pack(path, tag))[way];
    res.setHeader('Vary', 'Accept-Encoding');
    if (way !== 'plain') res.setHeader('Content-Encoding', way);
    res.writeHead(200, { 'Content-Length': body.length });
    res.end(req.method === 'HEAD' ? undefined : body);
    return;
  }
  res.writeHead(200, { 'Content-Length': info.size });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  createReadStream(path)
    .on('error', () => res.destroy())
    .pipe(res);
}
