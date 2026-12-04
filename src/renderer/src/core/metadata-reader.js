/**
 * Vuno Vision - Metadata & EXIF Reader
 * Step 7: Fast, local-only image technical metadata extraction with GPS privacy guards.
 */

import exifr from 'exifr';
import { detectContentCredentials } from './content-credentials.js';

export class MetadataReader {
  constructor() {
    // Fast cache for already parsed metadata by file path + modification time
    this.cache = new Map();
  }

  /**
   * Format bytes into human-readable string (KB / MB)
   * @param {number} bytes 
   * @returns {string}
   */
  formatBytes(bytes) {
    if (!bytes || bytes <= 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(i > 1 ? 2 : 1)} ${sizes[i]}`;
  }

  /**
   * Format shutter speed / exposure time
   * @param {number} exp 
   * @returns {string}
   */
  formatExposureTime(exp) {
    if (!exp) return '-';
    if (exp >= 1) return `${exp} s`;
    const denominator = Math.round(1 / exp);
    return `1/${denominator} s`;
  }

  /**
   * Format date into readable string (DD.MM.YYYY HH:mm)
   * @param {Date|string} dateVal 
   * @returns {string}
   */
  formatDate(dateVal) {
    if (!dateVal) return '-';
    try {
      const d = dateVal instanceof Date ? dateVal : new Date(dateVal);
      if (isNaN(d.getTime())) return String(dateVal);
      const pad = (n) => String(n).padStart(2, '0');
      const day = pad(d.getDate());
      const month = pad(d.getMonth() + 1);
      const year = d.getFullYear();
      const hours = pad(d.getHours());
      const minutes = pad(d.getMinutes());
      return `${day}.${month}.${year} ${hours}:${minutes}`;
    } catch (_) {
      return String(dateVal);
    }
  }

  /**
   * Extract file extension from path
   * @param {string} filePath 
   * @returns {string}
   */
  getExtension(filePath) {
    if (!filePath) return '';
    const parts = filePath.split(/[\\/]/);
    const name = parts[parts.length - 1];
    const dotIdx = name.lastIndexOf('.');
    return dotIdx > 0 ? name.slice(dotIdx + 1).toLowerCase() : '';
  }

  /**
   * Extract base file name from path
   * @param {string} filePath 
   * @returns {string}
   */
  getFileName(filePath) {
    if (!filePath) return '';
    const parts = filePath.split(/[\\/]/);
    return parts[parts.length - 1];
  }

  /**
   * Asynchronously read metadata for a file
   * @param {string} filePath Absolute file path
   * @param {{ name?: string, size?: number, ext?: string }} [fileInfo]
   * @param {{ width?: number, height?: number }} [dimensions]
   * @returns {Promise<object>}
   */
  async readMetadata(filePath, fileInfo = null, dimensions = null) {
    if (!filePath) return null;

    if (this.cache.has(filePath)) {
      const cached = this.cache.get(filePath);
      // Update dimensions if they became available later
      if (dimensions && dimensions.width && !cached.basic.width) {
        cached.basic.width = dimensions.width;
        cached.basic.height = dimensions.height;
        cached.basic.megapixels = ((dimensions.width * dimensions.height) / 1e6).toFixed(1) + ' MP';
      }
      return cached;
    }

    const ext = (fileInfo?.ext || this.getExtension(filePath)).replace('.', '').toLowerCase();
    const fileName = fileInfo?.name || this.getFileName(filePath);
    const fileSizeBytes = fileInfo?.size || 0;
    const width = dimensions?.width || 0;
    const height = dimensions?.height || 0;
    const megapixels = width && height ? ((width * height) / 1e6).toFixed(1) + ' MP' : '-';

    const result = {
      filePath,
      basic: {
        fileName,
        format: ext.toUpperCase(),
        fileSize: this.formatBytes(fileSizeBytes),
        fileSizeBytes,
        width,
        height,
        megapixels
      },
      hasExif: false,
      exif: null,
      gps: null
    };

    // Vector and simple legacy bitmap formats without standard EXIF headers
    const skipExifFormats = ['svg', 'ico', 'bmp'];
    if (skipExifFormats.includes(ext)) {
      this.cache.set(filePath, result);
      return result;
    }

    try {
      // Fetch stream URL for local file via vuno:// protocol
      const streamUrl = window.vunoAPI?.getStreamUrl ? window.vunoAPI.getStreamUrl(filePath) : filePath;
      const response = await fetch(streamUrl);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const blob = await response.blob();

      // exifr parses efficiently from Blob or ArrayBuffer
      const raw = await exifr.parse(blob, {
        tiff: true,
        exif: true,
        gps: true,
        pick: [
          'Make',
          'Model',
          'Software',
          'DateTimeOriginal',
          'CreateDate',
          'Orientation',
          'ISO',
          'ExposureTime',
          'FNumber',
          'FocalLength',
          'LensModel',
          'LensMake',
          'GPSLatitude',
          'GPSLongitude',
          'GPSLatitudeRef',
          'GPSLongitudeRef',
          'GPSAltitude',
          'latitude',
          'longitude'
        ]
      });

      if (raw && !raw.errors) {
        const hasAnyExif = Boolean(
          raw.Make || raw.Model || raw.DateTimeOriginal || raw.ISO ||
          raw.ExposureTime || raw.FNumber || raw.FocalLength || raw.LensModel || raw.Orientation
        );

        if (hasAnyExif) {
          result.hasExif = true;
          result.exif = {
            make: raw.Make ? String(raw.Make).trim() : null,
            model: raw.Model ? String(raw.Model).trim() : null,
            camera: [raw.Make, raw.Model].filter(Boolean).join(' ').trim() || null,
            dateTimeOriginal: this.formatDate(raw.DateTimeOriginal || raw.CreateDate),
            orientation: raw.Orientation ? String(raw.Orientation) : null,
            iso: raw.ISO ? `ISO ${raw.ISO}` : null,
            exposureTime: raw.ExposureTime ? this.formatExposureTime(raw.ExposureTime) : null,
            fNumber: raw.FNumber ? `f/${raw.FNumber}` : null,
            focalLength: raw.FocalLength ? `${raw.FocalLength} mm` : null,
            lensModel: raw.LensModel ? String(raw.LensModel).trim() : null
          };
        }

        // GPS privacy: strictly local, default hidden, coordinates rounded
        if (raw.latitude != null && raw.longitude != null) {
          result.gps = {
            hasGps: true,
            summary: 'Konum bilgisi mevcut',
            latitude: Number(raw.latitude.toFixed(5)),
            longitude: Number(raw.longitude.toFixed(5)),
            altitude: raw.GPSAltitude ? `${Math.round(raw.GPSAltitude)} m` : null
          };
        }
      }

      result.provenance = await detectContentCredentials(blob, raw);
    } catch (_) {
      // Corrupt EXIF or unsupported chunk: fail safely without crashing
      result.hasExif = false;
      result.exif = null;
    }

    this.cache.set(filePath, result);
    return result;
  }

  /**
   * Clear cache if needed (e.g. folder change)
   */
  clearCache() {
    this.cache.clear();
  }
}
