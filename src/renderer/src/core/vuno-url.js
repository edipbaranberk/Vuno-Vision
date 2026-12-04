/**
 * Safely encode a local filesystem path into a vuno://file/ URL.
 * Encodes each segment with encodeURIComponent (preserving Windows drive letters like C:)
 * so filenames containing '#', '?', or '%' never break URL parsing.
 * @param {string} filePath
 * @returns {string}
 */
export function toVunoFileUrl(filePath) {
  const safePath = String(filePath || '').replace(/\\/g, '/');
  const encoded = safePath
    .split('/')
    .map((seg, idx) => (idx === 0 && /^[a-zA-Z]:$/.test(seg) ? seg : encodeURIComponent(seg)))
    .join('/');
  return `vuno://file/${encoded}`;
}
