export function libraryImageSrc(imageUrl: string | null | undefined) {
  const value = imageUrl?.trim();
  if (!value) return null;
  if (value.startsWith("/library/")) return null;
  if (value.startsWith("/") || value.startsWith("http://") || value.startsWith("https://")) {
    return value;
  }
  return null;
}

export function isRemoteLibraryImage(src: string) {
  return src.startsWith("http://") || src.startsWith("https://");
}
