/**
 * Vuno Vision - Pure-JS High Performance Animated GIF Encoder (GIF89a)
 * Zero dependencies, works in browser, web worker, and Electron renderer.
 */

export class GifEncoder {
  constructor(width, height, options = {}) {
    this.width = Math.round(width);
    this.height = Math.round(height);
    this.delay = options.delay || 100; // ms per frame (100ms = 10 fps)
    this.quality = options.quality || 10; // 1-30, lower is better quality
    this.repeat = options.repeat !== undefined ? options.repeat : 0; // 0 = loop forever
    this.frames = [];
    this.out = [];
  }

  start() {
    this.out = [];
    this.writeString('GIF89a');
    this.writeWord(this.width);
    this.writeWord(this.height);
    // Packed fields: Global color table flag = 0 (we use local color tables per frame for better quality)
    this.writeByte(0x70); // 8-bit color resolution, no global color table
    this.writeByte(0);    // Background color index
    this.writeByte(0);    // Pixel aspect ratio

    // Netscape 2.0 loop extension (infinite loop)
    if (this.repeat >= 0) {
      this.writeByte(0x21); // Extension Introducer
      this.writeByte(0xFF); // Application Extension Label
      this.writeByte(11);   // Block Size
      this.writeString('NETSCAPE2.0');
      this.writeByte(3);    // Sub-block data size
      this.writeByte(1);    // Loop sub-block ID
      this.writeWord(this.repeat);
      this.writeByte(0);    // Block Terminator
    }
  }

  /**
   * Add a frame from Canvas Context or ImageData
   * @param {CanvasRenderingContext2D | ImageData} frame
   * @param {number} [frameDelay] - Duration for this frame in ms
   */
  addFrame(frame, frameDelay) {
    let imgData;
    if (typeof ImageData !== 'undefined' && frame instanceof ImageData) {
      imgData = frame.data;
    } else if (frame && frame.data) {
      imgData = frame.data;
    } else if (frame && typeof frame.getImageData === 'function') {
      imgData = frame.getImageData(0, 0, this.width, this.height).data;
    } else {
      throw new Error('Unsupported frame format');
    }

    const delayMs = frameDelay !== undefined ? frameDelay : this.delay;
    const delayCenti = Math.max(2, Math.round(delayMs / 10)); // GIF delay is in 1/100s

    // Quantize 24-bit RGB to 256 colors
    const { palette, indexedPixels } = this.quantize(imgData);

    // Graphic Control Extension
    this.writeByte(0x21); // Extension Introducer
    this.writeByte(0xF9); // Graphic Control Label
    this.writeByte(4);    // Byte size
    this.writeByte(0);    // Packed fields (no transparency, disposal = none)
    this.writeWord(delayCenti); // Delay time
    this.writeByte(0);    // Transparent color index
    this.writeByte(0);    // Block Terminator

    // Image Descriptor
    this.writeByte(0x2C); // Image Separator
    this.writeWord(0);    // Left
    this.writeWord(0);    // Top
    this.writeWord(this.width);
    this.writeWord(this.height);
    // Local Color Table Flag (1), Interlace (0), Sort (0), Size = 7 (2^(7+1) = 256)
    this.writeByte(0x87);

    // Write Local Color Table (256 * 3 bytes)
    for (let i = 0; i < 256; i++) {
      if (i < palette.length) {
        this.writeByte(palette[i][0]);
        this.writeByte(palette[i][1]);
        this.writeByte(palette[i][2]);
      } else {
        this.writeByte(0);
        this.writeByte(0);
        this.writeByte(0);
      }
    }

    // LZW Compression
    this.lzwCompress(indexedPixels, 8);
  }

  finish() {
    this.writeByte(0x3B); // GIF Trailer
    const buf = new Uint8Array(this.out);
    if (typeof Blob !== 'undefined') {
      return new Blob([buf], { type: 'image/gif' });
    }
    const nodeBuf = Buffer.from(buf);
    nodeBuf.size = nodeBuf.length;
    return nodeBuf;
  }

  writeByte(val) {
    this.out.push(val & 0xFF);
  }

  writeWord(val) {
    this.out.push(val & 0xFF);
    this.out.push((val >> 8) & 0xFF);
  }

  writeString(str) {
    for (let i = 0; i < str.length; i++) {
      this.out.push(str.charCodeAt(i));
    }
  }

  // Fast Median-Cut Color Quantization (converts RGBA to 256-color palette + indexed pixels)
  quantize(rgba) {
    const len = rgba.length;
    const pixelCount = len / 4;
    const pixels = new Uint32Array(pixelCount);

    // Pack into RGB integers for quick histogram
    for (let i = 0, j = 0; i < len; i += 4, j++) {
      const r = rgba[i];
      const g = rgba[i + 1];
      const b = rgba[i + 2];
      pixels[j] = (r << 16) | (g << 8) | b;
    }

    // Sample distinct colors
    const colorMap = new Map();
    const sampleStep = Math.max(1, Math.floor(pixelCount / 40000));
    for (let i = 0; i < pixelCount; i += sampleStep) {
      const c = pixels[i];
      colorMap.set(c, (colorMap.get(c) || 0) + 1);
    }

    const uniqueColors = Array.from(colorMap.keys()).map(c => [
      (c >> 16) & 0xFF,
      (c >> 8) & 0xFF,
      c & 0xFF
    ]);

    // Build 256-color palette
    let palette;
    if (uniqueColors.length <= 256) {
      palette = uniqueColors;
      while (palette.length < 256) palette.push([0, 0, 0]);
    } else {
      palette = this.medianCut(uniqueColors, 256);
    }

    // Map each pixel to nearest palette color index
    const indexedPixels = new Uint8Array(pixelCount);
    const lookupCache = new Map();

    for (let i = 0; i < pixelCount; i++) {
      const color = pixels[i];
      let bestIndex = lookupCache.get(color);
      if (bestIndex === undefined) {
        const r = (color >> 16) & 0xFF;
        const g = (color >> 8) & 0xFF;
        const b = color & 0xFF;

        let minDist = Infinity;
        bestIndex = 0;
        for (let p = 0; p < 256; p++) {
          const pr = palette[p][0];
          const pg = palette[p][1];
          const pb = palette[p][2];
          const dist = (r - pr) * (r - pr) + (g - pg) * (g - pg) + (b - pb) * (b - pb);
          if (dist < minDist) {
            minDist = dist;
            bestIndex = p;
            if (dist === 0) break;
          }
        }
        lookupCache.set(color, bestIndex);
      }
      indexedPixels[i] = bestIndex;
    }

    return { palette, indexedPixels };
  }

  medianCut(colors, maxColors) {
    let boxes = [colors];

    while (boxes.length < maxColors) {
      let maxRangeBoxIndex = -1;
      let maxRange = -1;
      let splitChannel = 0;

      for (let i = 0; i < boxes.length; i++) {
        const box = boxes[i];
        if (box.length <= 1) continue;

        let minR = 255, maxR = 0, minG = 255, maxG = 0, minB = 255, maxB = 0;
        for (let j = 0; j < box.length; j++) {
          const [r, g, b] = box[j];
          if (r < minR) minR = r; if (r > maxR) maxR = r;
          if (g < minG) minG = g; if (g > maxG) maxG = g;
          if (b < minB) minB = b; if (b > maxB) maxB = b;
        }

        const rangeR = maxR - minR;
        const rangeG = maxG - minG;
        const rangeB = maxB - minB;
        const range = Math.max(rangeR, rangeG, rangeB);

        if (range > maxRange) {
          maxRange = range;
          maxRangeBoxIndex = i;
          splitChannel = range === rangeR ? 0 : (range === rangeG ? 1 : 2);
        }
      }

      if (maxRangeBoxIndex === -1) break;

      const targetBox = boxes[maxRangeBoxIndex];
      targetBox.sort((a, b) => a[splitChannel] - b[splitChannel]);
      const mid = Math.floor(targetBox.length / 2);
      boxes.splice(maxRangeBoxIndex, 1, targetBox.slice(0, mid), targetBox.slice(mid));
    }

    // Average colors in each box
    return boxes.map(box => {
      let sumR = 0, sumG = 0, sumB = 0;
      for (const [r, g, b] of box) {
        sumR += r; sumG += g; sumB += b;
      }
      const count = box.length || 1;
      return [Math.round(sumR / count), Math.round(sumG / count), Math.round(sumB / count)];
    });
  }

  // Standard GIF LZW compression
  lzwCompress(pixels, minCodeSize) {
    this.writeByte(minCodeSize);

    const clearCode = 1 << minCodeSize;
    const eoiCode = clearCode + 1;
    let codeSize = minCodeSize + 1;
    let maxCode = (1 << codeSize) - 1;

    let dict = new Map();
    let nextCode = eoiCode + 1;

    const resetDict = () => {
      dict.clear();
      codeSize = minCodeSize + 1;
      maxCode = (1 << codeSize) - 1;
      nextCode = eoiCode + 1;
    };

    let curAccum = 0;
    let curBits = 0;
    const subBlock = [];

    const flushSubBlock = () => {
      if (subBlock.length > 0) {
        this.writeByte(subBlock.length);
        for (let i = 0; i < subBlock.length; i++) {
          this.writeByte(subBlock[i]);
        }
        subBlock.length = 0;
      }
    };

    const outputCode = (code) => {
      curAccum |= (code << curBits);
      curBits += codeSize;

      while (curBits >= 8) {
        subBlock.push(curAccum & 0xFF);
        curAccum >>= 8;
        curBits -= 8;
        if (subBlock.length === 254) {
          flushSubBlock();
        }
      }

      if (code === eoiCode) {
        while (curBits > 0) {
          subBlock.push(curAccum & 0xFF);
          curAccum >>= 8;
          curBits -= 8;
          if (subBlock.length === 254) {
            flushSubBlock();
          }
        }
        flushSubBlock();
      }
    };

    outputCode(clearCode);
    resetDict();

    let prefix = pixels[0];

    for (let i = 1; i < pixels.length; i++) {
      const k = pixels[i];
      const key = (prefix << 8) | k;

      if (dict.has(key)) {
        prefix = dict.get(key);
      } else {
        outputCode(prefix);

        if (nextCode <= 4095) {
          dict.set(key, nextCode++);
          if (nextCode > maxCode && codeSize < 12) {
            codeSize++;
            maxCode = (1 << codeSize) - 1;
          }
        } else {
          outputCode(clearCode);
          resetDict();
        }
        prefix = k;
      }
    }

    outputCode(prefix);
    outputCode(eoiCode);
    this.writeByte(0); // Zero length block terminator
  }
}

if (typeof window !== 'undefined') {
  window.GifEncoder = GifEncoder;
}

