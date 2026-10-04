const { execSync, exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { isPathAuthorized } = require('./protocol.cjs');

// In-memory LRU OCR cache (max 50 recent images)
const ocrCache = new Map();
const MAX_CACHE_SIZE = 50;

/**
 * Executes Windows Native OCR via WinRT Windows.Media.Ocr.OcrEngine
 * @param {string} imagePath Absolute path to image
 * @returns {Promise<{ success: boolean, text: string, lineCount: number, lines: Array }>}
 */
function runWindowsOcr(imagePath) {
  return new Promise((resolve, reject) => {
    const psScript = `
param($ImagePath)
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | ? { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]

function Await($WinRtTask, $ResultType) {
    $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
    $netTask = $asTask.Invoke($null, @($WinRtTask))
    $netTask.Wait(-1) | Out-Null
    $netTask.Result
}

[Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime] | Out-Null
[Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging, ContentType = WindowsRuntime] | Out-Null
[Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime] | Out-Null

$file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($ImagePath)) ([Windows.Storage.StorageFile])
$stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
$decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
$bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])

$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
if ($engine -eq $null) {
    try {
        $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new("tr-TR"))
    } catch {}
}
if ($engine -eq $null) {
    try {
        $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new("en-US"))
    } catch {}
}
if ($engine -eq $null) {
    $avail = [Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages
    if ($avail -and $avail.Count -gt 0) {
        $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($avail[0])
    }
}

$result = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])

$lines = @()
foreach ($line in $result.Lines) {
    $words = @()
    foreach ($w in $line.Words) {
        $words += @{
            text = $w.Text
            box = @{ x = [math]::Round($w.BoundingRect.X); y = [math]::Round($w.BoundingRect.Y); width = [math]::Round($w.BoundingRect.Width); height = [math]::Round($w.BoundingRect.Height) }
        }
    }
    $lines += @{
        text = $line.Text
        words = $words
    }
}

$outObj = @{
    success = $true
    text = $result.Text
    lineCount = $lines.Count
    lines = $lines
}

$json = $outObj | ConvertTo-Json -Depth 5 -Compress
$bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
[System.Convert]::ToBase64String($bytes)
`;

    const tempPs = path.join(os.tmpdir(), `vuno_ocr_${Date.now()}_${Math.random().toString(36).slice(2)}.ps1`);
    fs.writeFileSync(tempPs, '\uFEFF' + psScript, 'utf8');

    const cmd = `powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "${tempPs}" -ImagePath "${imagePath}"`;
    
    exec(cmd, { encoding: 'utf8', maxBuffer: 15 * 1024 * 1024 }, (err, stdout, stderr) => {
      // Clean up temp script immediately
      try {
        if (fs.existsSync(tempPs)) fs.unlinkSync(tempPs);
      } catch (_) {}

      if (err) {
        return reject(new Error(`OCR Execution failed: ${stderr || err.message}`));
      }

      try {
        const trimmed = stdout.trim();
        let jsonStr = trimmed;
        // Decode Base64 UTF-8
        try {
          const decoded = Buffer.from(trimmed, 'base64').toString('utf8');
          if (decoded.startsWith('{') && decoded.endsWith('}')) {
            jsonStr = decoded;
          }
        } catch (_) {}

        const json = JSON.parse(jsonStr);
        resolve(json);
      } catch (parseErr) {
        reject(new Error(`Failed to parse OCR response: ${parseErr.message} (Output: ${stdout.slice(0, 100)})`));
      }
    });
  });
}

/**
 * Handle OCR recognize request for file or buffer
 * @param {Object} params
 * @param {string} [params.filePath]
 * @param {Buffer|ArrayBuffer|string} [params.buffer]
 * @returns {Promise<{ success: boolean, text: string, lineCount: number, lines: Array, cached?: boolean }>}
 */
async function handleRecognizeText(params = {}) {
  const { filePath, buffer } = params;

  // 1. If filePath is provided:
  if (filePath && typeof filePath === 'string') {
    const resolvedPath = path.resolve(filePath);

    // Guard: Path traversal
    if (filePath.includes('..')) {
      throw new Error('Security Error: Path traversal is not permitted.');
    }

    // Guard: Authorization check
    if (!isPathAuthorized(resolvedPath)) {
      throw new Error('Security Error: Target path is not within authorized directory.');
    }

    if (!fs.existsSync(resolvedPath)) {
      throw new Error(`File does not exist: ${resolvedPath}`);
    }

    const stat = fs.statSync(resolvedPath);
    const cacheKey = `${resolvedPath}:${stat.mtimeMs}:${stat.size}`;

    if (ocrCache.has(cacheKey)) {
      const cached = ocrCache.get(cacheKey);
      return { ...cached, cached: true };
    }

    const ext = path.extname(resolvedPath).toLowerCase();
    // Windows BitmapDecoder supports: .jpg, .jpeg, .png, .bmp, .gif, .tiff, .ico
    const nativeSupported = ['.jpg', '.jpeg', '.png', '.bmp', '.gif', '.tif', '.tiff', '.ico'].includes(ext);

    let targetScanPath = resolvedPath;
    let tempCleanPath = null;

    if (!nativeSupported && buffer) {
      // Non-native (e.g. HEIC / SVG / WebP on older decoders), use supplied rendered PNG buffer
      tempCleanPath = path.join(os.tmpdir(), `vuno_scan_${Date.now()}_${Math.random().toString(36).slice(2)}.png`);
      const bufData = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
      fs.writeFileSync(tempCleanPath, bufData);
      targetScanPath = tempCleanPath;
    }

    try {
      const result = await runWindowsOcr(targetScanPath);
      
      // Store in LRU cache
      if (ocrCache.size >= MAX_CACHE_SIZE) {
        const oldestKey = ocrCache.keys().next().value;
        ocrCache.delete(oldestKey);
      }
      ocrCache.set(cacheKey, result);

      return { ...result, cached: false };
    } finally {
      if (tempCleanPath && fs.existsSync(tempCleanPath)) {
        try { fs.unlinkSync(tempCleanPath); } catch (_) {}
      }
    }
  }

  // 2. If buffer only is provided (e.g. from canvas):
  if (buffer) {
    const tempScan = path.join(os.tmpdir(), `vuno_scan_${Date.now()}_${Math.random().toString(36).slice(2)}.png`);
    const bufData = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
    fs.writeFileSync(tempScan, bufData);

    try {
      const result = await runWindowsOcr(tempScan);
      return { ...result, cached: false };
    } finally {
      if (fs.existsSync(tempScan)) {
        try { fs.unlinkSync(tempScan); } catch (_) {}
      }
    }
  }

  throw new Error('Either filePath or buffer must be provided for OCR recognition.');
}

module.exports = {
  handleRecognizeText,
  runWindowsOcr,
  ocrCache,
};
