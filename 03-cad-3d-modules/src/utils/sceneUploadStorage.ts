/** 上传场景持久化（IndexedDB），供实训页 /training/:id 加载 */

export interface UploadedSceneRecord {
  id: string;
  fileName: string;
  sceneJson: string;
  sceneJsonFileName: string;
  glbBlob: Blob;
  objectCount: number;
  uploadedAt: string;
  completenessPercent: number;
  loadTimeMs: number;
}

const DB_NAME = 'sec-sim-scene-uploads';
const STORE = 'uploads';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
  });
}

export function genUploadId(): string {
  return `train-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function saveUploadedScene(record: UploadedSceneRecord): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('IndexedDB write failed'));
    };
    tx.objectStore(STORE).put(record);
  });
}

export async function getUploadedScene(id: string): Promise<UploadedSceneRecord | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(id);
    req.onsuccess = () => {
      db.close();
      resolve((req.result as UploadedSceneRecord | undefined) ?? null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('IndexedDB read failed'));
    };
  });
}
