export const LIBRARY_PLACEHOLDER_IMAGE = "/library/placeholder.jpg";

export function libraryImageSrc(imageUrl: string | null | undefined) {
  const value = imageUrl?.trim();
  if (!value) return LIBRARY_PLACEHOLDER_IMAGE;
  if (value.startsWith("/") || value.startsWith("http://") || value.startsWith("https://")) {
    return value;
  }
  return LIBRARY_PLACEHOLDER_IMAGE;
}

export function isRemoteLibraryImage(src: string) {
  return src.startsWith("http://") || src.startsWith("https://");
}
