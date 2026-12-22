// Bewaart spellen op de schijf van de server, zodat jullie een andere dag verder kunnen (of na een herstart).
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { RoomOptions, Seat } from '../src/net/messages';

/** Een plek zoals we hem bewaren: met het geheime briefje waarmee een speler zijn plek terugkrijgt. */
export type SavedSeat = Omit<Seat, 'online' | 'ready'> & { token: string };

/** Een bewaard spel. */
export interface SavedRoom {
  code: string;
  options: RoomOptions;
  seats: SavedSeat[];
  host: number;
  /** De wereld zelf (zie serialize in src/game/save.ts). */
  world: string;
  /** Voor wie in de map kijkt: hoe ver jullie waren. */
  day: number;
  savedAt: string;
}

/** Alleen echte codes worden een bestandsnaam. */
export const isCode = (code: unknown): code is string =>
  typeof code === 'string' && /^[A-Z0-9]{5}$/.test(code);

// Een spel dat zo lang niet gespeeld is, ruimen we op
const KEEP_DAYS = 60;

export class Saves {
  /** Wat er nu weggeschreven wordt, per spel: nooit twee keer tegelijk hetzelfde bestand. */
  private busy = new Map<string, Promise<void>>();

  constructor(private folder: string) {}

  /** Maak de map klaar en ruim heel oude spellen op. */
  async open(): Promise<void> {
    await mkdir(this.folder, { recursive: true });
    const oldest = Date.now() - KEEP_DAYS * 24 * 3600 * 1000;
    for (const name of await readdir(this.folder)) {
      if (!/^[A-Z0-9]{5}\.json$/.test(name)) continue;
      const file = join(this.folder, name),
        info = await stat(file).catch(() => null);
      if (info && info.mtimeMs < oldest) await rm(file, { force: true });
    }
  }

  private file = (code: string): string => join(this.folder, `${code}.json`);

  async load(code: string): Promise<SavedRoom | null> {
    if (!isCode(code)) return null;
    await this.busy.get(code);
    try {
      return JSON.parse(await readFile(this.file(code), 'utf8')) as SavedRoom;
    } catch {
      return null; // er is geen bewaard spel met deze code
    }
  }

  /** Eerst helemaal naar een nieuw bestand, dan pas eroverheen: zo is er nooit een half bewaard spel. */
  save(room: SavedRoom): Promise<void> {
    const write = async (): Promise<void> => {
      const file = this.file(room.code),
        next = file + '.nieuw';
      await writeFile(next, JSON.stringify(room));
      await rename(next, file);
    };
    const after = (this.busy.get(room.code) ?? Promise.resolve()).then(write, write);
    this.busy.set(room.code, after);
    return after.finally(() => {
      if (this.busy.get(room.code) === after) this.busy.delete(room.code);
    });
  }

  remove(code: string): Promise<void> {
    return rm(this.file(code), { force: true });
  }
}
