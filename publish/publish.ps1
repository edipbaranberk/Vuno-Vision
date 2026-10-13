param(
    [string]$Notes = "",
    [string]$Version = "",
    [switch]$NoNotes,
    [switch]$SkipBuild,
    [switch]$SkipUpload
)

# Konsolda Türkçe karakterlerin (ş, ğ, İ ...) doğru OKUNMASI ve YAZILMASI (UTF-8).
# InputEncoding olmadan Read-Host ile girilen ş/ğ gibi harfler bozulur ("?") .
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}
try { [Console]::InputEncoding  = [System.Text.Encoding]::UTF8 } catch {}
try { $OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}

$ErrorActionPreference = "Stop"

# ── Ayarlar ──────────────────────────────────────────────────────────────────
$ProjectRoot = Split-Path -Parent $PSScriptRoot          # publish'in bir üstü = proje kökü
$ReleaseDir  = Join-Path $ProjectRoot "release"          # electron-builder çıktı klasörü
$R2Bucket    = "vuno-loop-videos"
$R2Prefix    = "vuno-vision"
$R2Base      = "https://pub-2579a8d7f18148d39d5d10db5046ddfe.r2.dev"
$SetupBase   = "VunoVision-Setup"
$SiteLink    = "https://www.vunera.info/dl/vuno-vision-setup.exe"

function Step($msg) { Write-Host "`n=== $msg ===" -ForegroundColor Cyan }
function Ok($msg)   { Write-Host "  [OK] $msg" -ForegroundColor Green }
function Fail($msg) { Write-Host "  [HATA] $msg" -ForegroundColor Red; exit 1 }

# ── 1) Sürüm belirle: package.json tek kaynak; sürüm X.Y.Z biçiminde ────────
# Notlar: Sürüm numarasını SEN girersin (örn: 1.0.9). Boş bırakırsan önerilen
#        (patch +1) değer kullanılır.
Step "1/4  Sürüm belirleniyor"
$pkgPath = Join-Path $ProjectRoot "package.json"
if (-not (Test-Path $pkgPath)) { Fail "package.json bulunamadı: $pkgPath" }
$content = [System.IO.File]::ReadAllText($pkgPath, [System.Text.Encoding]::UTF8)
$m = [regex]::Match($content, '(?m)^\s*"version"\s*:\s*"([0-9]+\.[0-9]+\.[0-9]+)"')
if (-not $m.Success) { Fail "package.json içinde üst düzey 'version' alanı bulunamadı." }
$current = $m.Groups[1].Value                        # ör. "1.0.0"
$coreParts = $current.Split('.')
$suggested = "$($coreParts[0]).$($coreParts[1]).$([int]$coreParts[2] + 1)"

if ($Version) {
    $version = $Version.Trim().TrimStart('v', 'V')
} else {
    Write-Host ""
    Write-Host "  Mevcut sürüm: v$current" -ForegroundColor DarkGray
    $verInput = Read-Host "  Yeni sürüm numarası (örn: 1.0.9)  [Enter = $suggested]"
    $version = if ([string]::IsNullOrWhiteSpace($verInput)) { $suggested } else { $verInput.Trim().TrimStart('v', 'V') }
}

if ($version -notmatch '^[0-9]+\.[0-9]+\.[0-9]+$') {
    Fail "Geçersiz sürüm numarası: '$version'. Beklenen biçim: X.Y.Z (örn: 1.0.9)"
}

if ($version -ne $current) {
    $content = [regex]::Replace($content, '(?m)^(\s*"version"\s*:\s*")[0-9]+\.[0-9]+\.[0-9]+(")', "`${1}$version`${2}")
    [System.IO.File]::WriteAllText($pkgPath, $content, (New-Object System.Text.UTF8Encoding($false)))
}
Ok "Sürüm: v$version  (önceki: v$current)"

# ── 1.5) Sürüm notları (opsiyonel, "yaz-gönder") ─────────────────────────────
if (-not $NoNotes -and -not $Notes) {
    Write-Host ""
    Write-Host "  Bu sürümdeki yenilikleri yazın (her satıra bir madde)." -ForegroundColor Cyan
    Write-Host "  Bitirmek icin BOS satir birakip Enter'a basin. (Atlamak icin direkt Enter)" -ForegroundColor DarkGray
    $lines = @()
    while ($true) {
        $l = Read-Host "  Yenilik"
        if ([string]::IsNullOrWhiteSpace($l)) { break }
        $lines += $l.Trim()
    }
    if ($lines.Count -gt 0) {
        $Notes = ($lines -join "`n")
        Ok "Notlar alındı ($($lines.Count) satır)"
    }
}

# ── 2) Vite derlemesi + electron-builder (NSIS kurulum) ──────────────────────
$setup = Join-Path $ReleaseDir "$SetupBase-$version.exe"
if (-not $SkipBuild) {
    Step "2/4  Uygulama derleniyor (vite build + electron-builder)"
    Push-Location $ProjectRoot
    try {
        # Çalışan Vuno Vision varsa kapat (dosya kilidi hatası 'Access is denied' önleme)
        $runningProcesses = Get-Process -Name "Vuno Vision", "electron" -ErrorAction SilentlyContinue
        if ($runningProcesses) {
            Write-Host "  Çalışan Vuno Vision süreci tespit edildi, kapatılıyor..." -ForegroundColor Yellow
            $runningProcesses | Stop-Process -Force -ErrorAction SilentlyContinue
            Start-Sleep -Milliseconds 1000
        }
        npm run build
        if ($LASTEXITCODE -ne 0) { Fail "vite build başarısız." }
        npx electron-builder --win nsis
        if ($LASTEXITCODE -ne 0) { Fail "electron-builder derlemesi başarısız." }
    } finally { Pop-Location }
    Ok "Derleme tamam"
} else {
    Step "2/4  Derleme atlandı (-SkipBuild)"
}

if (-not (Test-Path $setup)) {
    Fail "Kurulum dosyası bulunamadı: $setup"
}
Ok "Oluştu: $setup"

# ── 3) version.json (hash + boyut otomatik) ──────────────────────────────────
Step "3/4  version.json hazırlanıyor"
$hash = (Get-FileHash $setup -Algorithm SHA256).Hash.ToLower()
$size = (Get-Item $setup).Length
$manifest = [ordered]@{
    version   = $version
    url       = "$R2Base/$R2Prefix/$SetupBase-$version.exe"
    sha256    = $hash
    size      = $size
    notes     = $Notes
    mandatory = $false
}
$manifestPath = Join-Path $PSScriptRoot "version.json"
$json = $manifest | ConvertTo-Json
[System.IO.File]::WriteAllText($manifestPath, $json, (New-Object System.Text.UTF8Encoding($false)))
Ok "SHA-256: $hash"
Ok "Boyut  : $([math]::Round($size / 1MB, 1)) MB"

# ── 4) R2'ye yükle ───────────────────────────────────────────────────────────
if (-not $SkipUpload) {
    Step "4/4  R2'ye yükleniyor"
    if (-not $env:CLOUDFLARE_API_TOKEN) {
        $userToken = [Environment]::GetEnvironmentVariable('CLOUDFLARE_API_TOKEN', 'User')
        if ($userToken) { $env:CLOUDFLARE_API_TOKEN = $userToken }
    }
    npx wrangler r2 object put "$R2Bucket/$R2Prefix/$SetupBase-$version.exe" --file="$setup" --content-type="application/octet-stream" --remote
    if ($LASTEXITCODE -ne 0) { Fail "wrangler yüklemesi başarısız. 'npx wrangler whoami' ile girişi kontrol et." }
    npx wrangler r2 object put "$R2Bucket/$R2Prefix/$SetupBase-latest.exe" --file="$setup" --content-type="application/octet-stream" --remote
    npx wrangler r2 object put "$R2Bucket/$R2Prefix/version.json" --file="$manifestPath" --content-type="application/json" --cache-control="no-cache" --remote
    if ($LASTEXITCODE -ne 0) { Fail "version.json yüklenemedi." }
    Ok "Yükleme tamam"

    # Yeni sürüm yüklendi -> önceki sürümlü dosyayı sil (R2'de tek sürüm kalsın)
    if ($current -and $current -ne $version) {
        npx wrangler r2 object delete "$R2Bucket/$R2Prefix/$SetupBase-$current.exe" --remote *> $null
        Write-Host "  Önceki sürüm silindi: $current" -ForegroundColor DarkGray
    }
} else {
    Step "4/4  Yükleme atlandı (-SkipUpload)"
}

Write-Host "`n✅ Tamam kanka! Sürüm v$version yayında." -ForegroundColor Green
Write-Host "   Site linki: $SiteLink`n" -ForegroundColor Green
