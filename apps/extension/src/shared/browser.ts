type StorageValue = Record<string, unknown>;

function runtimeApi() {
  return globalThis.browser ?? globalThis.chrome;
}

export const browserApi = {
  async getStorage<T>(key: string): Promise<T | undefined> {
    const api = runtimeApi();
    const result = await api.storage.local.get(key);
    return result[key] as T | undefined;
  },
  async setStorage(values: StorageValue) {
    const api = runtimeApi();
    await api.storage.local.set(values);
  },
  async removeStorage(key: string) {
    const api = runtimeApi();
    await api.storage.local.remove(key);
  },
  async sendMessage<TResponse>(message: unknown): Promise<TResponse> {
    const api = runtimeApi();
    return api.runtime.sendMessage(message) as Promise<TResponse>;
  }
};
