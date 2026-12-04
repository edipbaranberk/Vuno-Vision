/**
 * Vuno Vision - Content Credentials & AI Origin Detector
 * Inspects EXIF/XMP/PNG/JUMBF header bytes locally (first 128 KB) to identify
 * C2PA Content Credentials, AI generation signatures, or authentic camera capture.
 */

const AI_KEYWORDS = [
  { pattern: /midjourney/i, tool: 'Midjourney' },
  { pattern: /dall[\s\-_]?e|openai/i, tool: 'DALL·E / OpenAI' },
  { pattern: /stable[\s\-_]?diffusion|automatic1111|a1111|civitai|novelai/i, tool: 'Stable Diffusion' },
  { pattern: /comfyui/i, tool: 'ComfyUI' },
  { pattern: /firefly/i, tool: 'Adobe Firefly' },
  { pattern: /google[\s\-_]?ai|imagen|gemini/i, tool: 'Google AI / Imagen' },
  { pattern: /flux[\s\.\-_]?(1|pro|dev|schnell)/i, tool: 'FLUX' },
  { pattern: /ideogram/i, tool: 'Ideogram' },
  { pattern: /leonardo\.ai/i, tool: 'Leonardo AI' },
  { pattern: /trainedalgorithmicmedia|compositewithtrainedalgorithmicmedia/i, tool: 'AI (IPTC DigitalSourceType)' },
];

/**
 * Inspect blob header & parsed EXIF for C2PA / AI provenance.
 * @param {Blob} blob
 * @param {object|null} rawExif
 * @returns {Promise<{ status: 'ai'|'c2pa'|'camera'|'unknown', label: string, detail: string }>}
 */
export async function detectContentCredentials(blob, rawExif) {
  let hasC2pa = false;
  let aiTool = null;

  try {
    if (blob && blob.size > 0) {
      // Read up to 160 KB from header (contains PNG chunks, JPEG APP1/APP11/XMP, WebP XMP)
      const headSlice = blob.slice(0, Math.min(blob.size, 163840));
      const buf = await headSlice.arrayBuffer();
      const text = new TextDecoder('latin1').decode(new Uint8Array(buf));

      if (/jumb|c2pa|c2ma|c2cl/i.test(text)) {
        hasC2pa = true;
      }

      // PNG text chunks used by SD / ComfyUI / NovelAI
      if (/\x00(parameters|prompt|workflow)\x00/i.test(text) || /"class_type"\s*:\s*"KSampler"/i.test(text)) {
        aiTool = /"class_type"/i.test(text) ? 'ComfyUI' : 'Stable Diffusion';
      }

      if (!aiTool) {
        for (const entry of AI_KEYWORDS) {
          if (entry.pattern.test(text)) {
            aiTool = entry.tool;
            break;
          }
        }
      }
    }
  } catch (_) {}

  // Also check parsed EXIF Software/Make/Model fields if available
  if (!aiTool && rawExif) {
    const metaStr = [rawExif.Software, rawExif.CreatorTool, rawExif.Make, rawExif.Model]
      .filter(Boolean)
      .join(' ');
    for (const entry of AI_KEYWORDS) {
      if (entry.pattern.test(metaStr)) {
        aiTool = entry.tool;
        break;
      }
    }
  }

  if (aiTool) {
    return {
      status: 'ai',
      tool: aiTool,
      hasC2pa,
    };
  }

  if (hasC2pa) {
    return {
      status: 'c2pa',
      tool: 'C2PA Content Credentials',
      hasC2pa: true,
    };
  }

  if (rawExif && (rawExif.Make || rawExif.Model) && (rawExif.ExposureTime || rawExif.FNumber || rawExif.ISO)) {
    return {
      status: 'camera',
      tool: [rawExif.Make, rawExif.Model].filter(Boolean).join(' '),
      hasC2pa: false,
    };
  }

  return {
    status: 'unknown',
    tool: '',
    hasC2pa: false,
  };
}
