import {
  cloudBindingSchema,
  same,
  type CloudBinding,
  type VaultFile,
} from "@tutango/core";
const DB_NAME = "tutango-private-workspace";
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("vault");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function readVault(): Promise<VaultFile | null> {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const request = db
        .transaction("vault")
        .objectStore("vault")
        .get("workspace");
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}
export async function writeVault(
  file: VaultFile,
  expectedCiphertext: string | null,
  cloud?: { expected: CloudBinding | null; next: CloudBinding | null },
): Promise<void> {
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("vault", "readwrite");
      const store = tx.objectStore("vault");
      const read = store.get("workspace");
      read.onsuccess = () => {
        if ((read.result?.payload?.ciphertext ?? null) !== expectedCiphertext) {
          reject(
            new Error(
              "Another tab changed this vault. Export your current work before reloading.",
            ),
          );
          tx.abort();
          return;
        }
        if (cloud) {
          const binding = store.get("cloud-binding");
          binding.onsuccess = () => {
            if (!same(binding.result ?? null, cloud.expected)) {
              reject(
                new Error(
                  "Another tab changed cloud sync. Reload before continuing.",
                ),
              );
              tx.abort();
              return;
            }
            store.put(file, "workspace");
            if (cloud.next) store.put(cloud.next, "cloud-binding");
            else store.delete("cloud-binding");
          };
        } else store.put(file, "workspace");
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export async function deleteVault(
  expectedCiphertext: string | null,
): Promise<void> {
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("vault", "readwrite");
      const store = tx.objectStore("vault");
      const read = store.get("workspace");
      read.onsuccess = () => {
        if ((read.result?.payload?.ciphertext ?? null) !== expectedCiphertext) {
          reject(
            new Error(
              "Another tab changed this vault. Reload before deleting it.",
            ),
          );
          tx.abort();
          return;
        }
        store.delete("workspace");
        store.delete("cloud-binding");
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export async function readCloudBinding(): Promise<CloudBinding | null> {
  const db = await database();
  try {
    const raw = await new Promise<unknown>((resolve, reject) => {
      const request = db
        .transaction("vault")
        .objectStore("vault")
        .get("cloud-binding");
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error);
    });
    return raw === null ? null : cloudBindingSchema.parse(raw);
  } finally {
    db.close();
  }
}
export function downloadFile(
  content: string,
  name: string,
  type = "application/json",
) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
