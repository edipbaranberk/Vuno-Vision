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
$GhRepo      = "edipbaranberk/vunera-releases"
$GhTag       = "vision-latest"
$GhDownload  = "https://github.com/$GhRepo/releases/download/$GhTag"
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
        $unpackedDir = Join-Path $ReleaseDir "win-unpacked"
        if (Test-Path $unpackedDir) {
            Remove-Item -Recurse -Force $unpackedDir -ErrorAction SilentlyContinue
        }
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
    url       = "$GhDownload/$SetupBase-latest.exe"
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

# ── 4) GitHub Releases'a yükle ───────────────────────────────────────────────
if (-not $SkipUpload) {
    Step "4/4  GitHub Releases'a yükleniyor ($GhRepo / $GhTag)"
    $stageDir = Join-Path $env:TEMP "vuno-vision-stage"
    New-Item -ItemType Directory -Force -Path $stageDir | Out-Null
    $stagedExe = Join-Path $stageDir "$SetupBase-latest.exe"
    Copy-Item $setup $stagedExe -Force
    $null = cmd /c "gh release view $GhTag --repo $GhRepo >nul 2>&1"
    if ($LASTEXITCODE -ne 0) {
        gh release create $GhTag --repo $GhRepo --title "Vuno Vision (Latest)" --notes "Vuno Vision official release."
        if ($LASTEXITCODE -ne 0) { Fail "GitHub Release oluşturulamadı. 'gh auth status' ile girişi kontrol et." }
    }
    gh release upload $GhTag $stagedExe $manifestPath --repo $GhRepo --clobber
    if ($LASTEXITCODE -ne 0) { Fail "GitHub Releases yüklemesi başarısız. 'gh auth status' ile girişi kontrol et." }
    Remove-Item $stageDir -Recurse -Force -ErrorAction SilentlyContinue
    Ok "Yükleme tamam"
} else {
    Step "4/4  Yükleme atlandı (-SkipUpload)"
}

Write-Host "`n✅ Tamam kanka! Sürüm v$version yayında." -ForegroundColor Green
Write-Host "   Site linki: $SiteLink`n" -ForegroundColor Green
