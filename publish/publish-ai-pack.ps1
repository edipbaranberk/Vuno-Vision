param(
    [string]$Version = "1.0.0",
    [switch]$SkipUpload
)

try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}
try { [Console]::InputEncoding  = [System.Text.Encoding]::UTF8 } catch {}
try { $OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}

$ErrorActionPreference = "Stop"

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$CacheDir    = Join-Path $PSScriptRoot "ai-pack-cache"
$GhRepo      = "edipbaranberk/vunera-releases"
$GhTag       = "vision-ai-pack"
$GhDownload  = "https://github.com/$GhRepo/releases/download/$GhTag"

function Step($msg) { Write-Host "`n=== $msg ===" -ForegroundColor Cyan }
function Ok($msg)   { Write-Host "  [OK] $msg" -ForegroundColor Green }
function Fail($msg) { Write-Host "  [HATA] $msg" -ForegroundColor Red; exit 1 }

New-Item -ItemType Directory -Force -Path $CacheDir | Out-Null

# ── 1) ONNX Runtime Web WASM/MJS dosyalarını kopyala ─────────────────────────
Step "1/3  ONNX Runtime Web dosyaları hazırlanıyor"
$ortDist = Join-Path $ProjectRoot "node_modules\onnxruntime-web\dist"
if (-not (Test-Path $ortDist)) { Fail "onnxruntime-web bulunamadı. Önce 'npm install' çalıştırın." }

foreach ($ortFile in @("ort.all.min.mjs", "ort-wasm-simd-threaded.jsep.wasm", "ort-wasm-simd-threaded.jsep.mjs")) {
    $src = Join-Path $ortDist $ortFile
    $dst = Join-Path $CacheDir $ortFile
    if (-not (Test-Path $src)) { Fail "Eksik dosya: $src" }
    Copy-Item -Path $src -Destination $dst -Force
    Ok "Kopyalandı: $ortFile"
}

# ── 2) Modelleri Hugging Face'ten indir (önceden indirilmişse atla) ──────────
Step "2/3  AI modelleri indiriliyor / doğrulanıyor"
$models = @(
    @{
        Name = "rmbg-1.4-q8.onnx"
        Url  = "https://huggingface.co/briaai/RMBG-1.4/resolve/main/onnx/model_quantized.onnx"
        Desc = "AI Arka Plan Silme (RMBG-1.4 Quantized)"
    },
    @{
        Name = "swin2sr-x2.onnx"
        Url  = "https://huggingface.co/Xenova/swin2SR-lightweight-x2-64/resolve/main/onnx/model.onnx"
        Desc = "AI 2x Süper Çözünürlük (Swin2SR)"
    },
    @{
        Name = "lama-fp32.onnx"
        Url  = "https://huggingface.co/Carve/LaMa-ONNX/resolve/main/lama_fp32.onnx"
        Desc = "AI Nesne Silme / Inpainting (LaMa)"
    },
    @{
        Name = "gfpgan-1.4.onnx"
        Url  = "https://huggingface.co/sidkonduru/gfpgan-v1.4-onnx/resolve/main/gfpgan14-fp16.onnx"
        Desc = "AI Yüz & Eski Fotoğraf Onarımı (GFPGAN v1.4 FP16)"
    }
)

foreach ($m in $models) {
    $dest = Join-Path $CacheDir $m.Name
    if ((Test-Path $dest) -and ((Get-Item $dest).Length -gt 1000000) -and ((Get-Item $dest).Length -lt 300MB)) {
        Ok "Önbellekte mevcut: $($m.Name)"
    } else {
        Write-Host "  İndiriliyor: $($m.Desc) -> $($m.Name)..." -ForegroundColor Yellow
        curl.exe -L --fail --progress-bar -o "$dest.part" "$($m.Url)"
        if ($LASTEXITCODE -ne 0) { Fail "İndirme başarısız: $($m.Url)" }
        Move-Item -Path "$dest.part" -Destination $dest -Force
        Ok "İndirildi: $($m.Name)"
    }
}

# ── 3) SHA-256 + manifest.json oluştur ve GitHub Releases'a yükle ────────────
Step "3/3  manifest.json oluşturuluyor ve GitHub Releases'a yükleniyor ($GhRepo / $GhTag)"
$allFiles = @(
    "ort.all.min.mjs",
    "ort-wasm-simd-threaded.jsep.wasm",
    "ort-wasm-simd-threaded.jsep.mjs",
    "rmbg-1.4-q8.onnx",
    "swin2sr-x2.onnx",
    "lama-fp32.onnx",
    "gfpgan-1.4.onnx"
)

$manifestFiles = @()
foreach ($fname in $allFiles) {
    $fpath = Join-Path $CacheDir $fname
    $hash = (Get-FileHash $fpath -Algorithm SHA256).Hash.ToLower()
    $size = (Get-Item $fpath).Length
    $manifestFiles += [ordered]@{
        name   = $fname
        url    = "$GhDownload/$fname"
        sha256 = $hash
        size   = $size
    }
    Ok "$fname ($([math]::Round($size / 1MB, 2)) MB)  SHA: $($hash.Substring(0, 12))..."
}

$manifestObj = [ordered]@{
    version = $Version
    files   = $manifestFiles
}
$manifestPath = Join-Path $CacheDir "manifest.json"
$manifestJson = $manifestObj | ConvertTo-Json -Depth 5
[System.IO.File]::WriteAllText($manifestPath, $manifestJson, (New-Object System.Text.UTF8Encoding($false)))

if (-not $SkipUpload) {
    $uploadFiles = @()
    foreach ($fname in $allFiles) { $uploadFiles += (Join-Path $CacheDir $fname) }
    $uploadFiles += $manifestPath
    $null = cmd /c "gh release view $GhTag --repo $GhRepo >nul 2>&1"
    if ($LASTEXITCODE -ne 0) {
        gh release create $GhTag --repo $GhRepo --title "Vuno Vision AI Pack" --notes "Optional local AI models for Vuno Vision."
        if ($LASTEXITCODE -ne 0) { Fail "GitHub Release oluşturulamadı. 'gh auth status' ile girişi kontrol et." }
    }
    & gh release upload $GhTag @uploadFiles --repo $GhRepo --clobber
    if ($LASTEXITCODE -ne 0) { Fail "GitHub Releases yüklemesi başarısız. 'gh auth status' ile girişi kontrol et." }
    Ok "Tüm AI Paketi dosyaları GitHub Releases'a yüklendi!"
} else {
    Ok "Yükleme atlandı (-SkipUpload). manifest.json: $manifestPath"
}

Write-Host "`n✅ AI Paketi v$Version hazır!" -ForegroundColor Green
