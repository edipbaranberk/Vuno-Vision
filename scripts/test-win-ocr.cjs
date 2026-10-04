const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const testImg = path.resolve(__dirname, '../src/renderer/assets/vuno-welcome-banner.png');
console.log('Testing OCR on:', testImg);

const psScript = `
param($ImagePath)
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
    $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new("en-US"))
}

$result = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])

$lines = @()
foreach ($line in $result.Lines) {
    $words = @()
    foreach ($w in $line.Words) {
        $words += @{
            text = $w.Text
            box = @{ x = $w.BoundingRect.X; y = $w.BoundingRect.Y; width = $w.BoundingRect.Width; height = $w.BoundingRect.Height }
        }
    }
    $lines += @{
        text = $line.Text
        words = $words
    }
}

$outObj = @{
    text = $result.Text
    lineCount = $lines.Count
    lines = $lines
}

$outObj | ConvertTo-Json -Depth 5 -Compress
`;

const psPath = path.resolve(__dirname, 'temp-ocr.ps1');
fs.writeFileSync(psPath, '\uFEFF' + psScript, 'utf8');

try {
  const t0 = Date.now();
  const raw = execSync(`powershell -ExecutionPolicy Bypass -File "${psPath}" -ImagePath "${testImg}"`, { encoding: 'utf8' });
  const elapsed = Date.now() - t0;
  console.log(`OCR executed in ${elapsed}ms!`);
  console.log('Output:\n', raw);
} catch (err) {
  console.error('OCR Error:', err.message);
} finally {
  if (fs.existsSync(psPath)) fs.unlinkSync(psPath);
}
