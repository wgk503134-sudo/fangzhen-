const DB_NAME = 'sec-sim-custom-models';
const STORE = 'files';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB 打开失败'));
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
  });
}

export async function saveCustomModelFile(objectId: string, file: File): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put({
      id: objectId,
      name: file.name,
      type: file.type,
      blob: file,
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function loadCustomModelFile(objectId: string): Promise<File | null> {
  const db = await openDb();
  const record = await new Promise<{ blob: Blob; name: string; type?: string } | undefined>(
    (resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(objectId);
      req.onsuccess = () => resolve(req.result as { blob: Blob; name: string; type?: string } | undefined);
      req.onerror = () => reject(req.error);
    },
  );
  db.close();
  if (!record?.blob) return null;
  return new File([record.blob], record.name, {
    type: record.type || 'model/gltf-binary',
  });
}

export async function createCustomModelBlobUrl(objectId: string): Promise<string | null> {
  const file = await loadCustomModelFile(objectId);
  if (!file) return null;
  return URL.createObjectURL(file);
}

export async function removeCustomModelFile(objectId: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(objectId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}
