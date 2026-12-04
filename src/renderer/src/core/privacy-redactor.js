/**
 * Vuno Vision - Auto-Privacy Redactor
 * Scans open image with Windows Native OCR to detect sensitive PII
 * (IBAN, Email, Phone, TC ID, Card Numbers, API Keys) and blurs them locally.
 */

const SENSITIVE_WORD_PATTERNS = [
  /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i,           // Email
  /^TR\d{2}[0-9A-Z]{10,}$/i,                          // IBAN chunk
  /^[1-9]\d{10}$/,                                    // 11-digit ID (TCKN)
  /^(?:sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z\-_]{20,})$/, // API Tokens
  /^(?:\+?90|0)?5\d{9}$/,                             // Compact TR mobile
  /^\d{4}[\-\s]?\d{4}[\-\s]?\d{4}[\-\s]?\d{4}$/,      // Card number
];

const SENSITIVE_LINE_PATTERNS = [
  /\bTR\d{2}(?:\s?\d{4}){4,6}\b/i,                                         // Spaced IBAN
  /(?:\+?\d{1,3}[\s\-()]*)?(?:0?\s?5\d{2}|[2-4]\d{2})[\s\-)]*\d{3}[\s\-]*\d{2}[\s\-]*\d{2}/, // Phone
  /\b(?:\d[ \-]?){15,19}\b/,                                               // Spaced Card
];

function isSensitiveWord(text) {
  const clean = String(text || '').trim();
  if (!clean) return false;
  return SENSITIVE_WORD_PATTERNS.some((re) => re.test(clean));
}

function findSensitiveBoxes(lines) {
  const boxes = [];
  if (!Array.isArray(lines)) return boxes;

  for (const line of lines) {
    const words = Array.isArray(line.words) ? line.words : [];
    const lineText = String(line.text || '');

    // Check individual words
    for (const w of words) {
      if (isSensitiveWord(w.text)) {
        boxes.push({ x: w.x, y: w.y, width: w.width, height: w.height });
      }
    }

    // Check multi-word sensitive spans (spaced IBAN / Phone / Card)
    for (const re of SENSITIVE_LINE_PATTERNS) {
      let match;
      const globalRe = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
      while ((match = globalRe.exec(lineText)) !== null) {
        const matchedTokens = match[0].trim().split(/\s+/).filter(Boolean);
        for (const w of words) {
          if (matchedTokens.some((tok) => w.text.includes(tok) || tok.includes(w.text))) {
            boxes.push({ x: w.x, y: w.y, width: w.width, height: w.height });
          }
        }
      }
    }
  }

  return boxes;
}

/**
 * Redact sensitive PII in the currently loaded bitmap and return a clean PNG dataUrl.
 * @param {{ filePath: string, bitmap: ImageBitmap|HTMLImageElement, width: number, height: number, api: object }} opts
 */
export async function redactSensitiveInfo({ filePath, bitmap, width, height, api }) {
  if (!bitmap || !api?.recognizeText) {
    throw new Error('Görsel veya OCR servisi hazır değil.');
  }

  // Create offscreen canvas copy (strips EXIF automatically)
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0, width, height);

  let buffer = null;
  const lower = (filePath || '').toLowerCase();
  if (lower.endsWith('.heic') || lower.endsWith('.heif') || lower.endsWith('.svg') || lower.endsWith('.webp')) {
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    if (blob) buffer = await blob.arrayBuffer();
  }

  const res = await api.recognizeText({ filePath, buffer });
  if (!res || !res.success) {
    throw new Error(res?.error || 'OCR taraması başarısız oldu.');
  }

  const boxes = findSensitiveBoxes(res.lines);
  if (boxes.length === 0) {
    return { count: 0, dataUrl: null };
  }

  // Apply pixelated + blurred privacy redaction on each detected bounding box
  for (const box of boxes) {
    const padX = Math.max(4, Math.round(box.width * 0.08));
    const padY = Math.max(3, Math.round(box.height * 0.15));
    const rx = Math.max(0, Math.floor(box.x - padX));
    const ry = Math.max(0, Math.floor(box.y - padY));
    const rw = Math.min(width - rx, Math.ceil(box.width + padX * 2));
    const rh = Math.min(height - ry, Math.ceil(box.height + padY * 2));
    if (rw <= 0 || rh <= 0) continue;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(rx, ry, rw, rh, 4) : ctx.rect(rx, ry, rw, rh);
    ctx.clip();
    ctx.filter = 'blur(12px)';
    ctx.drawImage(bitmap, rx, ry, rw, rh, rx, ry, rw, rh);
    ctx.filter = 'none';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.restore();
  }

  return {
    count: boxes.length,
    dataUrl: canvas.toDataURL('image/png'),
  };
}
