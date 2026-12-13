const PUBLIC_STORAGE_KEY = /^run-courier-[a-z0-9]+_[a-f0-9]{8}\.(jpg|jpeg|png|webp)$/;

export function isPublicStorageKey(key: string) {
  if (!key || key.length > 180) return false;
  if (/[\\/\0%]|\.\./.test(key)) return false;
  return PUBLIC_STORAGE_KEY.test(key);
}
