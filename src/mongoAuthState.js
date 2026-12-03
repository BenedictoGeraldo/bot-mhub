import { BufferJSON, initAuthCreds, proto } from '@whiskeysockets/baileys';

/**
 * Adapter auth state Baileys menggunakan MongoDB
 * agar sesi login WhatsApp tetap tersimpan walau server Render restart / sleep.
 */
export async function useMongoAuthState(collection, sessionId = 'default') {
  const docId = (key) => `${sessionId}:${key}`;

  const writeData = async (key, data) => {
    const serialized = JSON.stringify(data, BufferJSON.replacer);
    await collection.updateOne(
      { _id: docId(key) },
      { $set: { value: serialized, updatedAt: new Date() } },
      { upsert: true }
    );
  };

  const readData = async (key) => {
    const doc = await collection.findOne({ _id: docId(key) });
    if (!doc?.value) return null;
    return JSON.parse(doc.value, BufferJSON.reviver);
  };

  const removeData = async (key) => {
    await collection.deleteOne({ _id: docId(key) });
  };

  const creds = (await readData('creds')) || initAuthCreds();

  return {
    state: {
      creds,
      keys: {
        get: async (type, ids) => {
          const data = {};
          await Promise.all(
            ids.map(async (id) => {
              let value = await readData(`${type}-${id}`);
              if (type === 'app-state-sync-key' && value) {
                value = proto.Message.AppStateSyncKeyData.fromObject(value);
              }
              data[id] = value;
            })
          );
          return data;
        },
        set: async (data) => {
          const tasks = [];
          for (const category in data) {
            for (const id in data[category]) {
              const value = data[category][id];
              const key = `${category}-${id}`;
              tasks.push(value ? writeData(key, value) : removeData(key));
            }
          }
          await Promise.all(tasks);
        },
      },
    },
    saveCreds: async () => {
      await writeData('creds', creds);
    },
    clearSession: async () => {
      await collection.deleteMany({ _id: { $regex: `^${sessionId}:` } });
    },
  };
}
