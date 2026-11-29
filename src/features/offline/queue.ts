"use client";

/**
 * Cola de operaciones hechas sin internet (IndexedDB del navegador).
 * Cada operación lleva un id propio: al sincronizar, el servidor la aplica una sola vez aunque se reenvíe.
 */
export type QueuedOp =
  | { id: string; type: "charge"; at: number; payload: { bookingId: string; method: "yape" | "cash"; paidOn: string } }
  | { id: string; type: "walkin"; at: number; payload: { amountCents: number; method: "yape" | "cash"; paidOn: string } };

const DB = "jarry-offline";
const STORE = "queue";
export const QUEUE_EVENT = "jarry-queue-change";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const r = fn(db.transaction(STORE, mode).objectStore(STORE));
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

const changed = () => window.dispatchEvent(new Event(QUEUE_EVENT));

export async function enqueue(op: Omit<QueuedOp, "id" | "at">) {
  await tx("readwrite", (s) => s.put({ ...op, id: crypto.randomUUID(), at: Date.now() }));
  changed();
}
export const listQueue = () => tx<QueuedOp[]>("readonly", (s) => s.getAll() as IDBRequest<QueuedOp[]>);
export async function removeFromQueue(ids: string[]) {
  for (const id of ids) await tx("readwrite", (s) => s.delete(id));
  changed();
}

/** Fecha de hoy en Lima: el cobro hecho sin internet cuenta para el día en que se hizo, no el de la sincronización. */
export const limaToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(new Date());

/** ¿El error es por falta de conexión (y no un rechazo del servidor)? */
export const isNetworkError = (e: unknown) => !navigator.onLine || (e instanceof TypeError && /fetch|network|load/i.test(e.message));
