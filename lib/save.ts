// Project autosave in this browser (IndexedDB). Nothing is uploaded.
let database: Promise<IDBDatabase> | null = null;
const open = () => {
  if (!database) {
    database = new Promise<IDBDatabase>((ok, no) => {
      const r = indexedDB.open("textreels", 1);
      r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains("kv")) r.result.createObjectStore("kv"); };
      r.onsuccess = () => {
        const db = r.result;
        db.onversionchange = () => { db.close(); database = null; };
        ok(db);
      };
      r.onerror = () => { database = null; no(r.error); };
    });
  }
  return database;
};
async function run<T>(mode: IDBTransactionMode, job: (s: IDBObjectStore) => IDBRequest<T>) {
  const db = await open();
  return new Promise<T>((ok, no) => {
    try {
      const transaction = db.transaction("kv", mode);
      const request = job(transaction.objectStore("kv"));
      transaction.oncomplete = () => ok(request.result);
      transaction.onerror = transaction.onabort = () => no(transaction.error);
    } catch (error) {
      no(error);
    }
  });
}
export const put = (key: string, value: unknown) => run("readwrite", (s) => s.put(value, key));
export const get = (key: string) => run("readonly", (s) => s.get(key));
export const keys = () => run("readonly", (s) => s.getAllKeys());

// ImageBitmaps cannot be stored directly, so they are kept as PNG blobs
const blobs = new WeakMap<ImageBitmap, Promise<Blob>>();
function png(image: ImageBitmap) {
  let b = blobs.get(image);
  if (!b) {
    const c = new OffscreenCanvas(image.width, image.height);
    c.getContext("2d")!.drawImage(image, 0, 0);
    blobs.set(image, (b = c.convertToBlob()));
  }
  return b;
}
export async function pack(v: any): Promise<any> {
  if (v instanceof ImageBitmap) return { __img: await png(v) };
  if (Array.isArray(v)) return Promise.all(v.map(pack));
  if (v && Object.getPrototypeOf(v) === Object.prototype) return Object.fromEntries(await Promise.all(Object.entries(v).map(async ([k, x]) => [k, await pack(x)])));
  return v;
}
export async function unpack(v: any): Promise<any> {
  if (v?.__img) return createImageBitmap(v.__img);
  if (Array.isArray(v)) return Promise.all(v.map(unpack));
  if (v && Object.getPrototypeOf(v) === Object.prototype) return Object.fromEntries(await Promise.all(Object.entries(v).map(async ([k, x]) => [k, await unpack(x)])));
  return v;
}
