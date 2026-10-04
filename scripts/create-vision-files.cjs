const fs = require('fs');
const path = require('path');

const targetLandingDir = 'C:/Users/edipbaranberk/dyad-apps/vunera-landing-page';
const targetFirebaseHostingDir = 'C:/Users/edipbaranberk/Desktop/Vunera_v49_Final/hosting';

// 1. Create lib/vision-locales.ts
const visionLocalesContent = `import type { Language } from "@/app/page"

export type VisionFeatureItem = {
  title: string
  description: string
  iconName: "Zap" | "FileImage" | "Images" | "Crop" | "Pipette" | "ShieldCheck"
}

export type VisionGalleryItem = {
  id: string
  title: string
  subtitle: string
  image: string
  alt: string
}

export type VisionCopy = {
  eyebrow: string
  title: string
  subtitle: string
  ctaDownload: string
  ctaDownloadNote: string
  ctaGuide: string
  screenshotsTitle: string
  screenshotsSubtitle: string
  screenshots: VisionGalleryItem[]
  featuresTitle: string
  featuresSubtitle: string
  features: VisionFeatureItem[]
  privacyTitle: string
  privacyDescription: string
  footerText: string
  childSafety: string
  privacyPolicy: string
  termsOfUse: string
}

export const visionLocales: Record<Language, VisionCopy> = {
  tr: {
    eyebrow: "Vunera Ekosistemi",
    title: "Vuno Vision",
    subtitle: "Donanım hızlandırmalı GPU motoru, HEIC/AVIF/WebP desteği, akıllı çift görsel tespiti ve hassas düzenleme araçlarıyla modern masaüstü görsel deneyimi.",
    ctaDownload: "Windows için İndir",
    ctaDownloadNote: "64-bit • Windows 10 & 11",
    ctaGuide: "Özellikleri İncele",
    screenshotsTitle: "Uygulamadan Görseller",
    screenshotsSubtitle: "Karmaşadan uzak, modern koyu stüdyo tonlarında tasarlanmış gerçek çalışma alanları.",
    screenshots: [
      {
        id: "editor",
        title: "Görsel Düzenleme & Kırpma Masası",
        subtitle: "16:9, 4:3, 1:1 veya serbest ızgaralı kırpma, ince açı ayarı (-45° ila +45°) ve alt filmstrip önizleme şeridi.",
        image: "/vuno_vision_editor.png",
        alt: "Vuno Vision düzenleme ve kırpma ekranı"
      },
      {
        id: "welcome",
        title: "Temiz Açılış & Format Merkezi",
        subtitle: "JPG, PNG, WEBP, BMP, GIF, SVG ve yeni nesil Apple HEIC formatlarını anında açmak için minimalist karşılama ekranı.",
        image: "/vuno_vision_welcome.png",
        alt: "Vuno Vision karşılama ve format ekranı"
      }
    ],
    featuresTitle: "Öne Çıkan Yetenekler",
    featuresSubtitle: "Gereksiz araç kalabalığından arındırılmış, doğrudan sonuca odaklanan güçlü ve sade mimari.",
    features: [
      {
        title: "Donanım Hızlandırmalı GPU Motoru",
        description: "Canvas2D ve donanım hızlandırma ile devasa yüksek çözünürlüklü fotoğraflarda bile 60+ FPS pürüzsüz yakınlaştırma ve anlık kaydırma.",
        iconName: "Zap"
      },
      {
        title: "Yeni Nesil ve Klasik Format Desteği",
        description: "JPG, PNG, WEBP, BMP, GIF, SVG yanında ek kodek paketi gerektirmeden Apple HEIC/HEIF ve modern AVIF dosyalarını anında açar.",
        iconName: "FileImage"
      },
      {
        title: "Smart Gallery: Çift & Benzer Görsel Tespiti",
        description: "SHA-256 kriptografik kontrolle birebir aynı kopyaları, algısal hash (pHash) ile benzer açıdaki kareleri tek tıkla tespit edip gruplar.",
        iconName: "Images"
      },
      {
        title: "Hassas Kırpma & Açı Düzeltme",
        description: "1:1, 4:3, 3:2, 16:9 ve serbest oranlarda üçte bir kuralı ızgarasıyla akıllı kırpma, kayıpsız 90° döndürme ve ince açı dengesi.",
        iconName: "Crop"
      },
      {
        title: "EXIF Metadata & Canlı Renk Damlalığı",
        description: "Kamera ISO, diyafram ve lens parametrelerini görüntüleyin; görsel üzerindeki herhangi bir pikselin HEX/RGB/HSL kodunu tek dokunuşla kopyalayın.",
        iconName: "Pipette"
      },
      {
        title: "Tam Cihaz İçi Gizlilik & Güvenli Silme",
        description: "Fotoğraflarınız asla harici bir buluta gönderilmez. Silinen dosyalar geri dönülemez biçimde yok edilmez, Windows Geri Dönüşüm Kutusu'na taşınır.",
        iconName: "ShieldCheck"
      }
    ],
    privacyTitle: "Tamamen Çevrimdışı ve Güvenli",
    privacyDescription: "Vuno Vision, fotoğraflarınızı hiçbir harici sunucuya veya buluta yüklemez. Tüm optimizasyon ve taramalar yerel cihazınızda çalışır.",
    footerText: "© 2026 Vunera. Tüm hakları saklıdır.",
    childSafety: "Çocuk Güvenliği",
    privacyPolicy: "Gizlilik Politikası",
    termsOfUse: "Kullanım Koşulları"
  },
  en: {
    eyebrow: "Vunera Ecosystem",
    title: "Vuno Vision",
    subtitle: "A modern desktop image experience powered by hardware-accelerated GPU rendering, HEIC/AVIF/WebP support, smart duplicate detection, and precision editing.",
    ctaDownload: "Download for Windows",
    ctaDownloadNote: "64-bit • Windows 10 & 11",
    ctaGuide: "Explore Features",
    screenshotsTitle: "App Screenshots",
    screenshotsSubtitle: "Real workspaces designed inside a distraction-free, modern dark studio environment.",
    screenshots: [
      {
        id: "editor",
        title: "Image Editing & Cropping Studio",
        subtitle: "Aspect-ratio crop (16:9, 4:3, 1:1, free), fine rotation slider, and horizontal filmstrip track.",
        image: "/vuno_vision_editor.png",
        alt: "Vuno Vision edit and crop workspace"
      },
      {
        id: "welcome",
        title: "Clean Welcome & Format Hub",
        subtitle: "Minimalist drag-and-drop workspace supporting JPG, PNG, WEBP, BMP, GIF, SVG, and native Apple HEIC.",
        image: "/vuno_vision_welcome.png",
        alt: "Vuno Vision welcome screen"
      }
    ],
    featuresTitle: "Key Capabilities",
    featuresSubtitle: "Clean, focused architecture without unnecessary clutter or repeated badges.",
    features: [
      {
        title: "Hardware-Accelerated GPU Engine",
        description: "Silky-smooth 60+ FPS deep zooming and instant panning even on ultra high-resolution photographs.",
        iconName: "Zap"
      },
      {
        title: "Native Multi-Format Support",
        description: "Opens JPG, PNG, WEBP, BMP, GIF, SVG, and next-generation Apple HEIC/HEIF and AVIF files without external codecs.",
        iconName: "FileImage"
      },
      {
        title: "Smart Gallery: Duplicate & Similar Photos",
        description: "Identifies exact duplicates via cryptographic SHA-256 and groups similar shots using perceptual hashing.",
        iconName: "Images"
      },
      {
        title: "Precision Crop & Straighten",
        description: "Rule-of-thirds grid with 1:1, 4:3, 3:2, 16:9 aspect ratios, fine tilt calibration, and lossless orientation changes.",
        iconName: "Crop"
      },
      {
        title: "EXIF Inspector & Eyedropper",
        description: "Inspect camera exposure, ISO, and focal length while sampling exact HEX/RGB/HSL color values from any pixel.",
        iconName: "Pipette"
      },
      {
        title: "Local-First Privacy & Safe Recycle Bin",
        description: "Everything runs 100% on your machine. Deletions safely send files to the Windows Recycle Bin rather than permanently destroying them.",
        iconName: "ShieldCheck"
      }
    ],
    privacyTitle: "Completely Offline and Private",
    privacyDescription: "Vuno Vision never transmits your photos to external servers. All processing and gallery scans remain strictly on your machine.",
    footerText: "© 2026 Vunera. All rights reserved.",
    childSafety: "Child Safety",
    privacyPolicy: "Privacy Policy",
    termsOfUse: "Terms of Use"
  },
  pl: {
    eyebrow: "Ekosystem Vunera",
    title: "Vuno Vision",
    subtitle: "Nowoczesna przeglądarka zdjęć z akceleracją GPU, obsługą HEIC/AVIF/WebP, inteligentnym wykrywaniem duplikatów i precyzyjną edycją.",
    ctaDownload: "Pobierz na Windows",
    ctaDownloadNote: "64-bit • Windows 10 & 11",
    ctaGuide: "Poznaj funkcje",
    screenshotsTitle: "Zrzuty ekranu aplikacji",
    screenshotsSubtitle: "Prawdziwe obszary robocze zaprojektowane w eleganckim, ciemnym studio.",
    screenshots: [
      {
        id: "editor",
        title: "Studio kadrowania i edycji",
        subtitle: "Kadrowanie z proporcjami (16:9, 4:3, 1:1), suwak precyzyjnego kąta i dolny pasek filmstrip.",
        image: "/vuno_vision_editor.png",
        alt: "Ekran edycji Vuno Vision"
      },
      {
        id: "welcome",
        title: "Czysty ekran powitalny",
        subtitle: "Obsługa formatów JPG, PNG, WEBP, BMP, GIF, SVG oraz natywnego Apple HEIC bez dodatkowych kodeków.",
        image: "/vuno_vision_welcome.png",
        alt: "Ekran powitalny Vuno Vision"
      }
    ],
    featuresTitle: "Kluczowe możliwości",
    featuresSubtitle: "Prosta i wydajna architektura bez zbędnego chaosu.",
    features: [
      {
        title: "Silnik GPU z akceleracją sprzętową",
        description: "Płynne 60+ FPS, głębokie powiększanie i natychmiastowe przesuwanie nawet przy gigantycznych rozdzielczościach.",
        iconName: "Zap"
      },
      {
        title: "Szeroka obsługa formatów",
        description: "Otwiera JPG, PNG, WEBP, BMP, GIF, SVG oraz nowoczesne formaty Apple HEIC/HEIF i AVIF bez zewnętrznych pakietów.",
        iconName: "FileImage"
      },
      {
        title: "Smart Gallery: Duplikaty i podobne zdjęcia",
        description: "Wykrywa identyczne pliki za pomocą SHA-256 oraz grupuje podobne ujęcia dzięki haszowaniu percepcyjnemu.",
        iconName: "Images"
      },
      {
        title: "Precyzyjne kadrowanie i prostowanie",
        description: "Siatka trójpodziału, proporcje 1:1, 4:3, 16:9, bezstratne obracanie i precyzyjne wyrównywanie horyzontu.",
        iconName: "Crop"
      },
      {
        title: "Inspektor EXIF i próbnik kolorów",
        description: "Parametry naświetlania ISO, przysłona i ogniskowa oraz natychmiastowe kopiowanie kodów HEX/RGB/HSL.",
        iconName: "Pipette"
      },
      {
        title: "Prywatność offline i bezpieczny kosz",
        description: "Działa w 100% lokalnie. Pliki usuwane trafiają bezpiecznie do Kosza Windows bez ryzyka natychmiastowej utraty.",
        iconName: "ShieldCheck"
      }
    ],
    privacyTitle: "Całkowicie offline i bezpiecznie",
    privacyDescription: "Vuno Vision nie przesyła Twoich zdjęć na serwery. Wszystko pozostaje na Twoim urządzeniu.",
    footerText: "© 2026 Vunera. Wszelkie prawa zastrzeżone.",
    childSafety: "Bezpieczeństwo dzieci",
    privacyPolicy: "Polityka prywatności",
    termsOfUse: "Warunki korzystania"
  },
  de: {
    eyebrow: "Vunera Ökosystem",
    title: "Vuno Vision",
    subtitle: "Moderne Desktop-Bildanzeige mit hardwarebeschleunigter GPU-Engine, HEIC/AVIF/WebP-Unterstützung und smarter Duplikaterkennung.",
    ctaDownload: "Für Windows herunterladen",
    ctaDownloadNote: "64-Bit • Windows 10 & 11",
    ctaGuide: "Funktionen entdecken",
    screenshotsTitle: "Screenshots der Anwendung",
    screenshotsSubtitle: "Echte Arbeitsbereiche in einem modernen, dunklen Studio-Design.",
    screenshots: [
      {
        id: "editor",
        title: "Bearbeitungs- & Zuschnittstudio",
        subtitle: "Seitenverhältnis-Zuschnitt (16:9, 4:3, 1:1), feiner Neigungswinkel und Filmstreifen-Vorschau.",
        image: "/vuno_vision_editor.png",
        alt: "Vuno Vision Bearbeitungsansicht"
      },
      {
        id: "welcome",
        title: "Klarer Startbereich & Formathub",
        subtitle: "Öffnet JPG, PNG, WEBP, BMP, GIF, SVG und Apple HEIC sofort ohne zusätzliche Codecs.",
        image: "/vuno_vision_welcome.png",
        alt: "Vuno Vision Startbildschirm"
      }
    ],
    featuresTitle: "Wichtigste Funktionen",
    featuresSubtitle: "Schlank, schnell und ohne überflüssige Elemente gestaltet.",
    features: [
      {
        title: "Hardwarebeschleunigte GPU-Engine",
        description: "Butterweiches 60+ FPS Zoomen und blitzschnelles Navigieren selbst bei ultrahohen Bildauflösungen.",
        iconName: "Zap"
      },
      {
        title: "Umfassende Formatunterstützung",
        description: "Unterstützt JPG, PNG, WEBP, BMP, GIF, SVG sowie Apple HEIC/HEIF und moderne AVIF-Dateien direkt.",
        iconName: "FileImage"
      },
      {
        title: "Smart Gallery: Duplikate & ähnliche Fotos",
        description: "Findet identische Dateien per SHA-256 und gruppiert ähnliche Aufnahmen mit perzeptuellem Hashing.",
        iconName: "Images"
      },
      {
        title: "Präzises Zuschneiden & Ausrichten",
        description: "Drittel-Regel-Raster, feste Seitenverhältnisse, verlustfreie 90°-Drehung und feine Winkelkorrektur.",
        iconName: "Crop"
      },
      {
        title: "EXIF-Inspektor & Pipette",
        description: "Liest Kamera-Parameter wie ISO und Blende aus und kopiert HEX/RGB/HSL-Farben jedes Pixels mit einem Klick.",
        iconName: "Pipette"
      },
      {
        title: "Volle Privatsphäre & sicherer Papierkorb",
        description: "100% lokal ohne Cloud. Gelöschte Dateien werden sicher in den Windows-Papierkorb verschoben.",
        iconName: "ShieldCheck"
      }
    ],
    privacyTitle: "Vollständig offline und privat",
    privacyDescription: "Vuno Vision überträgt keine Fotos an externe Server. Alle Berechnungen bleiben auf Ihrem Rechner.",
    footerText: "© 2026 Vunera. Alle Rechte vorbehalten.",
    childSafety: "Kindersicherheit",
    privacyPolicy: "Datenschutzrichtlinie",
    termsOfUse: "Nutzungsbedingungen"
  },
  nl: {
    eyebrow: "Vunera Ecosysteem",
    title: "Vuno Vision",
    subtitle: "Moderne desktop-afbeeldingsviewer aangedreven door hardwareversnelde GPU-engine, HEIC/AVIF/WebP en slimme duplicaatherkenning.",
    ctaDownload: "Download voor Windows",
    ctaDownloadNote: "64-bit • Windows 10 & 11",
    ctaGuide: "Functies ontdekken",
    screenshotsTitle: "Schermafbeeldingen",
    screenshotsSubtitle: "Echte werkruimtes ontworpen in een overzichtelijke, donkere studio-omgeving.",
    screenshots: [
      {
        id: "editor",
        title: "Bewerken & Bijsnijden Studio",
        subtitle: "Beeldverhouding-bijsnijden (16:9, 4:3, 1:1), fijne hoekregelaar en filmstrip-navigatie.",
        image: "/vuno_vision_editor.png",
        alt: "Vuno Vision bewerkingsscherm"
      },
      {
        id: "welcome",
        title: "Schoon Welkomstscherm",
        subtitle: "Ondersteunt JPG, PNG, WEBP, BMP, GIF, SVG en Apple HEIC zonder externe codecs.",
        image: "/vuno_vision_welcome.png",
        alt: "Vuno Vision startscherm"
      }
    ],
    featuresTitle: "Belangrijkste Functies",
    featuresSubtitle: "Eenvoudig, doelgericht en vrij van overbodige afleiding.",
    features: [
      {
        title: "GPU-versnelde Render-engine",
        description: "Vloeiende 60+ FPS diepe zoom en directe navigatie, zelfs op ultrahoge resoluties.",
        iconName: "Zap"
      },
      {
        title: "Inheemse Formaatondersteuning",
        description: "Opent direct JPG, PNG, WEBP, BMP, GIF, SVG, Apple HEIC/HEIF en AVIF-bestanden.",
        iconName: "FileImage"
      },
      {
        title: "Smart Gallery: Duplicaten & Vergelijkbaar",
        description: "Detecteert exacte kopieën via SHA-256 en groepeert vergelijkbare foto's automatisch.",
        iconName: "Images"
      },
      {
        title: "Nauwkeurig Bijsnijden & Richten",
        description: "Slimme rasters met vaste verhoudingen, verliesvrije rotatie en subtiele hoekcorrectie.",
        iconName: "Crop"
      },
      {
        title: "EXIF-inspecteur & Kleurenkiezer",
        description: "Bekijk camera-instellingen en kopieer direct HEX/RGB/HSL-kleurwaarden van elk gewenst punt.",
        iconName: "Pipette"
      },
      {
        title: "100% Lokaal & Veilige Prullenbak",
        description: "Werkt volledig offline. Verwijderde bestanden gaan veilig naar de Windows Prullenbak.",
        iconName: "ShieldCheck"
      }
    ],
    privacyTitle: "Volledig offline en privé",
    privacyDescription: "Vuno Vision verstuurt nooit afbeeldingen naar externe servers.",
    footerText: "© 2026 Vunera. Alle rechten voorbehouden.",
    childSafety: "Kindveiligheid",
    privacyPolicy: "Privacybeleid",
    termsOfUse: "Gebruiksvoorwaarden"
  },
  no: {
    eyebrow: "Vunera Økosystem",
    title: "Vuno Vision",
    subtitle: "Moderne skrivebordsbildeviser med maskinvareakselerert GPU-ytelse, HEIC/AVIF/WebP og smart duplikatgjenkjenning.",
    ctaDownload: "Last ned for Windows",
    ctaDownloadNote: "64-bit • Windows 10 & 11",
    ctaGuide: "Utforsk funksjoner",
    screenshotsTitle: "Skjermbilder fra appen",
    screenshotsSubtitle: "Ekte arbeidsområder i et rolig, mørkt studiomiljø.",
    screenshots: [
      {
        id: "editor",
        title: "Beskjæring og redigering",
        subtitle: "Fast sideforhold (16:9, 4:3, 1:1), fin vinkeljustering og filmstripe i bunnen.",
        image: "/vuno_vision_editor.png",
        alt: "Vuno Vision redigeringsskjerm"
      },
      {
        id: "welcome",
        title: "Ren velkomstskjerm",
        subtitle: "Støtter JPG, PNG, WEBP, BMP, GIF, SVG og Apple HEIC uten behov for ekstra kodeker.",
        image: "/vuno_vision_welcome.png",
        alt: "Vuno Vision velkomstskjerm"
      }
    ],
    featuresTitle: "Nøkkelfunksjoner",
    featuresSubtitle: "Rent og fokusert design uten unødvendige forstyrrelser.",
    features: [
      {
        title: "Maskinvareakselerert GPU-motor",
        description: "Myk 60+ FPS zooming og umiddelbar panorering selv i enorme oppløsninger.",
        iconName: "Zap"
      },
      {
        title: "Bred formatstøtte",
        description: "Åpner JPG, PNG, WEBP, BMP, GIF, SVG samt Apple HEIC/HEIF og AVIF direkte.",
        iconName: "FileImage"
      },
      {
        title: "Smart Gallery: Duplikater og lignende",
        description: "Finner identiske filer med SHA-256 og samler lignende bilder via perseptuell hashing.",
        iconName: "Images"
      },
      {
        title: "Presisjonsbeskjæring",
        description: "Tredjedelsregel-rutenett, faste proporsjoner og tapsfri rotasjon.",
        iconName: "Crop"
      },
      {
        title: "EXIF-inspektør & Pipette",
        description: "Inspiser kamerainnstillinger og kopier HEX/RGB/HSL-fargekoder med ett klikk.",
        iconName: "Pipette"
      },
      {
        title: "Fullstendig lokalt personvern",
        description: "100% offline. Slettede filer sendes trygt til papirkurven i Windows.",
        iconName: "ShieldCheck"
      }
    ],
    privacyTitle: "Helt offline og privat",
    privacyDescription: "Vuno Vision sender aldri bildene dine til eksterne servere.",
    footerText: "© 2026 Vunera. Alle rettigheter forbeholdt.",
    childSafety: "Barnesikkerhet",
    privacyPolicy: "Personvernerklæring",
    termsOfUse: "Vilkår for bruk"
  },
  sv: {
    eyebrow: "Vunera Ekosystem",
    title: "Vuno Vision",
    subtitle: "Modern skrivbordsbildvisare med hårdvaruaccelererad GPU, stöd för HEIC/AVIF/WebP och smart duplikathantering.",
    ctaDownload: "Ladda ner för Windows",
    ctaDownloadNote: "64-bit • Windows 10 & 11",
    ctaGuide: "Utforska funktioner",
    screenshotsTitle: "Skärmdumpar från appen",
    screenshotsSubtitle: "Verkliga arbetsytor i en elegant mörk studiomiljö.",
    screenshots: [
      {
        id: "editor",
        title: "Beskärning och redigering",
        subtitle: "Proportionell beskärning (16:9, 4:3, 1:1), vinkelreglage och filmremsa i nederkant.",
        image: "/vuno_vision_editor.png",
        alt: "Vuno Vision redigeringsskärm"
      },
      {
        id: "welcome",
        title: "Minimalistisk startskärm",
        subtitle: "Stödjer JPG, PNG, WEBP, BMP, GIF, SVG och Apple HEIC direkt utan tillägg.",
        image: "/vuno_vision_welcome.png",
        alt: "Vuno Vision startskärm"
      }
    ],
    featuresTitle: "Viktiga Funktioner",
    featuresSubtitle: "Rent, snabbt och fritt från distraktioner.",
    features: [
      {
        title: "Hårdvaruaccelererad GPU-motor",
        description: "Silkeslen 60+ FPS zoomning och omedelbar navigering även i ultrahög upplösning.",
        iconName: "Zap"
      },
      {
        title: "Brett formatstöd",
        description: "Öppnar JPG, PNG, WEBP, BMP, GIF, SVG samt Apple HEIC/HEIF och AVIF sömlöst.",
        iconName: "FileImage"
      },
      {
        title: "Smart Gallery: Duplikat & liknande",
        description: "Hittar identiska filer via SHA-256 och grupperar liknande foton med perceptuell hash.",
        iconName: "Images"
      },
      {
        title: "Exakt beskärning och vinkel",
        description: "Tredjedelsrutnät, fasta bildförhållanden och förlustfri rotation.",
        iconName: "Crop"
      },
      {
        title: "EXIF-granskare & Pipett",
        description: "Läs av kamerainformation och kopiera HEX/RGB/HSL-färgkod från valfri pixel.",
        iconName: "Pipette"
      },
      {
        title: "Lokal integritet & säker papperskorg",
        description: "Körs 100% lokalt. Raderade filer hamnar säkert i Windows papperskorg.",
        iconName: "ShieldCheck"
      }
    ],
    privacyTitle: "Helt offline och säkert",
    privacyDescription: "Vuno Vision laddar aldrig upp dina foton till externa moln.",
    footerText: "© 2026 Vunera. Alla rättigheter förbehållna.",
    childSafety: "Barnsäkerhet",
    privacyPolicy: "Integritetspolicy",
    termsOfUse: "Användarvillkor"
  },
  da: {
    eyebrow: "Vunera Økosystem",
    title: "Vuno Vision",
    subtitle: "Moderne skrivebordsbilledfremviser med hardwareaccelereret GPU, HEIC/AVIF/WebP og intelligent dubletregistrering.",
    ctaDownload: "Download til Windows",
    ctaDownloadNote: "64-bit • Windows 10 & 11",
    ctaGuide: "Udforsk funktioner",
    screenshotsTitle: "Skærmbilleder fra appen",
    screenshotsSubtitle: "Rene arbejdsområder i et moderne mørkt studiemiljø.",
    screenshots: [
      {
        id: "editor",
        title: "Beskæring og redigering",
        subtitle: "Billedformat-beskæring (16:9, 4:3, 1:1), fin vinkeljustering og filmstribe i bunden.",
        image: "/vuno_vision_editor.png",
        alt: "Vuno Vision redigeringsskærm"
      },
      {
        id: "welcome",
        title: "Enkelt velkomstområde",
        subtitle: "Understøtter JPG, PNG, WEBP, BMP, GIF, SVG og Apple HEIC uden ekstra codecs.",
        image: "/vuno_vision_welcome.png",
        alt: "Vuno Vision velkomstskærm"
      }
    ],
    featuresTitle: "Hovedfunktioner",
    featuresSubtitle: "Rent og fokuseret design uden unødige forstyrrelser.",
    features: [
      {
        title: "Hardwareaccelereret GPU-motor",
        description: "Flydende 60+ FPS zoom og øjeblikkelig navigation selv i ultrahøje opløsninger.",
        iconName: "Zap"
      },
      {
        title: "Bred formatunderstøttelse",
        description: "Åbner JPG, PNG, WEBP, BMP, GIF, SVG samt Apple HEIC/HEIF og AVIF direkte.",
        iconName: "FileImage"
      },
      {
        title: "Smart Gallery: Dubletter og lignende",
        description: "Finder identiske filer via SHA-256 og samler lignende optagelser automatisk.",
        iconName: "Images"
      },
      {
        title: "Præcis beskæring",
        description: "Tredjedelsgitter, faste formater og tabsfri orienteringsjustering.",
        iconName: "Crop"
      },
      {
        title: "EXIF-inspektør & Pipette",
        description: "Se kameraets eksponeringsdata og kopiér HEX/RGB/HSL-farvekoder med et klik.",
        iconName: "Pipette"
      },
      {
        title: "100% Lokal beskyttelse",
        description: "Kører lokalt uden cloud. Slettede filer sendes sikkert til Windows Papirkurv.",
        iconName: "ShieldCheck"
      }
    ],
    privacyTitle: "Helt offline og privat",
    privacyDescription: "Vuno Vision overfører aldrig dine fotos til eksterne servere.",
    footerText: "© 2026 Vunera. Alle rettigheder forbeholdes.",
    childSafety: "Børnesikkerhed",
    privacyPolicy: "Privatlivspolitik",
    termsOfUse: "Betingelser for brug"
  },
  it: {
    eyebrow: "Ecosistema Vunera",
    title: "Vuno Vision",
    subtitle: "Visualizzatore di immagini desktop moderno con motore GPU accelerato, supporto HEIC/AVIF/WebP e rilevamento intelligente duplicati.",
    ctaDownload: "Scarica per Windows",
    ctaDownloadNote: "64-bit • Windows 10 & 11",
    ctaGuide: "Esplora funzionalità",
    screenshotsTitle: "Schermate dell'applicazione",
    screenshotsSubtitle: "Spazi di lavoro autentici progettati in un ambiente studio scuro e privo di distrazioni.",
    screenshots: [
      {
        id: "editor",
        title: "Studio di ritaglio e modifica",
        subtitle: "Ritaglio con proporzioni (16:9, 4:3, 1:1), regolatore fine dell'angolo e rullino inferiore.",
        image: "/vuno_vision_editor.png",
        alt: "Schermata di modifica Vuno Vision"
      },
      {
        id: "welcome",
        title: "Schermata iniziale pulita",
        subtitle: "Supporta JPG, PNG, WEBP, BMP, GIF, SVG e Apple HEIC nativo senza codec aggiuntivi.",
        image: "/vuno_vision_welcome.png",
        alt: "Schermata di benvenuto Vuno Vision"
      }
    ],
    featuresTitle: "Caratteristiche principali",
    featuresSubtitle: "Architettura pulita e orientata alle prestazioni senza elementi superflui.",
    features: [
      {
        title: "Motore GPU accelerato via hardware",
        description: "Zoom profondo fluido a 60+ FPS e scorrimento istantaneo anche su risoluzioni elevatissime.",
        iconName: "Zap"
      },
      {
        title: "Supporto multiformato nativo",
        description: "Apre JPG, PNG, WEBP, BMP, GIF, SVG oltre ai moderni formati Apple HEIC/HEIF e AVIF.",
        iconName: "FileImage"
      },
      {
        title: "Smart Gallery: Duplicati e foto simili",
        description: "Identifica copie identiche con SHA-256 e raggruppa scatti simili tramite hash percettivo.",
        iconName: "Images"
      },
      {
        title: "Ritaglio e raddrizzamento di precisione",
        description: "Griglia dei terzi, proporzioni fisse, rotazione lossless a 90° e taratura fine dell'orizzonte.",
        iconName: "Crop"
      },
      {
        title: "Ispettore EXIF e contagocce",
        description: "Consulta parametri ISO/otturatore e copia istantaneamente codici HEX/RGB/HSL da qualsiasi punto.",
        iconName: "Pipette"
      },
      {
        title: "Privacy locale e cestino sicuro",
        description: "Funziona al 100% offline. I file eliminati vengono spostati nel Cestino di Windows.",
        iconName: "ShieldCheck"
      }
    ],
    privacyTitle: "Completamente offline e privato",
    privacyDescription: "Vuno Vision non trasmette mai le tue immagini a server esterni.",
    footerText: "© 2026 Vunera. Tutti i diritti riservati.",
    childSafety: "Sicurezza dei bambini",
    privacyPolicy: "Informativa sulla privacy",
    termsOfUse: "Termini di utilizzo"
  }
}
`;

fs.writeFileSync(path.join(targetLandingDir, 'lib/vision-locales.ts'), visionLocalesContent, 'utf8');
console.log('1. Created lib/vision-locales.ts');

// 2. Create app/vision/page.tsx
const pageContent = `import type { Metadata } from "next"
import { VisionPageClient } from "./vision-page-client"

export const metadata: Metadata = {
  title: "Vuno Vision | Görsel Görüntüleyici & Akıllı Galeri",
  description:
    "Donanım hızlandırmalı GPU motoru, HEIC/AVIF/WebP desteği, akıllı çift görsel tespiti ve hassas düzenleme araçlarıyla modern masaüstü görsel deneyimi.",
}

export default function VisionPage() {
  return <VisionPageClient />
}
`;

const visionDir = path.join(targetLandingDir, 'app/vision');
if (!fs.existsSync(visionDir)) fs.mkdirSync(visionDir, { recursive: true });
fs.writeFileSync(path.join(visionDir, 'page.tsx'), pageContent, 'utf8');
console.log('2. Created app/vision/page.tsx');

// 3. Create app/vision/vision-page-client.tsx
const clientContent = `"use client"

import { useState } from "react"
import {
  Zap,
  FileImage,
  Images,
  Crop,
  Pipette,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Maximize2
} from "lucide-react"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { useLanguagePreference } from "@/lib/language-preference"
import { visionLocales, type VisionFeatureItem } from "@/lib/vision-locales"

const iconMap = {
  Zap,
  FileImage,
  Images,
  Crop,
  Pipette,
  ShieldCheck,
}

// Windows Logo SVG icon
function WindowsIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M0 3.449L9.75 2.1v9.451H0m10.949-9.602L24 0v11.4H10.949M0 12.6h9.75v9.451L0 20.699M10.949 12.6H24V24l-12.901-1.85" />
    </svg>
  )
}

export function VisionPageClient() {
  const [language, setLanguage] = useLanguagePreference()
  const t = visionLocales[language] || visionLocales.tr
  const [selectedScreenshotIndex, setSelectedScreenshotIndex] = useState(0)

  return (
    <main className="relative min-h-screen overflow-hidden bg-background text-foreground transition-colors duration-300">
      {/* Ambient background glows */}
      <div className="pointer-events-none fixed inset-0">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[700px] h-[500px] bg-cyan-500/10 dark:bg-[#06b6d4]/10 rounded-full blur-[160px]" />
        <div className="absolute top-2/3 right-10 w-[450px] h-[450px] bg-purple-500/8 dark:bg-[#8b5cf6]/8 rounded-full blur-[140px]" />
        <div
          className="absolute inset-0 opacity-[0.03] dark:opacity-[0.02]"
          style={{
            backgroundImage: \`linear-gradient(rgba(6, 182, 212, 0.25) 1px, transparent 1px),
                              linear-gradient(90deg, rgba(6, 182, 212, 0.25) 1px, transparent 1px)\`,
            backgroundSize: "60px 60px",
          }}
        />
      </div>

      <div className="relative z-10">
        <Header language={language} setLanguage={setLanguage} />

        {/* Hero Section */}
        <section className="mx-auto max-w-5xl px-5 pt-12 pb-14 sm:px-8 sm:pt-20 sm:pb-18 text-center">
          <div className="relative mx-auto mb-6 h-24 w-24 sm:h-28 sm:w-28 group">
            <div className="absolute inset-0 scale-125 rounded-full bg-gradient-to-tr from-cyan-500/30 to-purple-500/30 blur-2xl transition-all duration-500 group-hover:scale-150" />
            <img
              src="/app_icon_vision.png"
              alt="Vuno Vision"
              className="relative h-full w-full object-contain drop-shadow-2xl transition-transform duration-300 group-hover:scale-105"
            />
          </div>

          <p className="text-xs sm:text-sm font-semibold tracking-wider text-cyan-600 uppercase dark:text-[#06b6d4]">
            {t.eyebrow}
          </p>
          <h1 className="mt-3 text-3xl sm:text-5xl font-extrabold tracking-tight text-foreground">
            {t.title}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base sm:text-lg leading-relaxed text-muted-foreground dark:text-white/70">
            {t.subtitle}
          </p>

          {/* Action Button: Windows Download (Link deliberately unlinked as requested) */}
          <div className="mt-8 flex flex-col items-center justify-center gap-3">
            <div className="flex flex-wrap items-center justify-center gap-3.5">
              <button
                type="button"
                className="group relative inline-flex h-12 items-center gap-3 rounded-full border border-cyan-500/40 bg-gradient-to-r from-cyan-500/20 via-sky-500/15 to-indigo-500/20 px-7 text-sm font-semibold text-foreground shadow-lg shadow-cyan-500/10 transition-all hover:border-cyan-400 hover:bg-cyan-500/25 hover:shadow-cyan-500/25 active:scale-98 dark:border-[#06b6d4]/50 dark:from-[#06b6d4]/20 dark:via-sky-500/15 dark:to-indigo-500/20 dark:text-white dark:hover:border-[#38bdf8] cursor-pointer"
                title="Vuno Vision Windows Kurulumu"
              >
                <WindowsIcon className="h-4 w-4 text-cyan-600 dark:text-[#38bdf8] transition-transform duration-200 group-hover:scale-110" />
                <span>{t.ctaDownload}</span>
              </button>

              <a
                href="#ozellikler"
                className="inline-flex h-12 items-center gap-2 rounded-full border border-border/80 bg-card/70 px-6 text-sm font-semibold text-foreground/80 transition-colors hover:border-border hover:bg-muted hover:text-foreground dark:border-white/10 dark:bg-white/5 dark:text-white/80 dark:hover:border-white/20 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <span>{t.ctaGuide}</span>
                <ArrowRight className="h-4 w-4 opacity-70" />
              </a>
            </div>

            <p className="text-xs text-muted-foreground/80 dark:text-white/45">
              {t.ctaDownloadNote}
            </p>
          </div>
        </section>

        {/* Screenshots Showcase Section ("Uygulamadan Görseller") */}
        <section className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              {t.screenshotsTitle}
            </h2>
            <p className="mt-2 text-sm sm:text-base text-muted-foreground dark:text-white/60">
              {t.screenshotsSubtitle}
            </p>
          </div>

          {/* Screenshot Switcher Tabs */}
          <div className="flex justify-center mb-6">
            <div className="inline-flex rounded-2xl border border-border/70 bg-card/60 p-1.5 backdrop-blur-xl dark:border-white/10 dark:bg-white/[0.03]">
              {t.screenshots.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedScreenshotIndex(index)}
                  className={\`rounded-xl px-4 py-2 text-xs sm:text-sm font-medium transition-all duration-200 \${
                    selectedScreenshotIndex === index
                      ? "bg-primary text-primary-foreground shadow-sm dark:bg-white/15 dark:text-white"
                      : "text-muted-foreground hover:text-foreground dark:text-white/60 dark:hover:text-white"
                  }\`}
                >
                  {item.title}
                </button>
              ))}
            </div>
          </div>

          {/* Active Screenshot Presentation Card */}
          <div className="relative mx-auto max-w-5xl overflow-hidden rounded-2xl border border-border/80 bg-card/90 shadow-2xl backdrop-blur-2xl dark:border-white/10 dark:bg-[#0c0c14]/95 dark:shadow-black/70">
            {/* Window title bar mockup */}
            <div className="flex items-center justify-between border-b border-border/60 px-4 py-3 bg-muted/30 dark:border-white/5 dark:bg-white/[0.02]">
              <div className="flex items-center gap-2">
                <div className="h-2.5 w-2.5 rounded-full bg-red-500/70" />
                <div className="h-2.5 w-2.5 rounded-full bg-amber-500/70" />
                <div className="h-2.5 w-2.5 rounded-full bg-emerald-500/70" />
                <span className="ml-2 font-mono text-xs text-muted-foreground dark:text-white/40">
                  {t.screenshots[selectedScreenshotIndex].title}
                </span>
              </div>
              <span className="text-xs text-muted-foreground dark:text-white/40">
                Vuno Vision v1.0
              </span>
            </div>

            {/* Real App Screenshot Image */}
            <div className="relative bg-black/60 p-2 sm:p-4">
              <img
                src={t.screenshots[selectedScreenshotIndex].image}
                alt={t.screenshots[selectedScreenshotIndex].alt}
                className="w-full h-auto rounded-xl object-contain drop-shadow-2xl transition-all duration-300"
              />
            </div>

            {/* Screenshot Description Caption */}
            <div className="border-t border-border/50 bg-background/50 px-5 py-3.5 sm:px-6 dark:border-white/5 dark:bg-white/[0.02]">
              <p className="text-xs sm:text-sm text-muted-foreground dark:text-white/65">
                {t.screenshots[selectedScreenshotIndex].subtitle}
              </p>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="ozellikler" className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              {t.featuresTitle}
            </h2>
            <p className="mt-3 text-sm sm:text-base text-muted-foreground dark:text-white/60">
              {t.featuresSubtitle}
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {t.features.map((feature: VisionFeatureItem) => {
              const Icon = iconMap[feature.iconName] || Sparkles
              return (
                <div
                  key={feature.title}
                  className="rounded-2xl border border-border/80 bg-card/75 p-6 backdrop-blur-xl transition-all duration-300 hover:border-cyan-500/40 hover:bg-card/95 hover:shadow-xl hover:shadow-cyan-500/5 dark:border-white/10 dark:bg-[#0c0c14]/75 dark:hover:border-cyan-500/40 dark:hover:bg-[#10101c]/90 dark:hover:shadow-cyan-500/10"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-400">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="mt-5 text-lg font-bold text-foreground">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground dark:text-white/65">
                    {feature.description}
                  </p>
                </div>
              )
            })}
          </div>
        </section>

        {/* Privacy Note */}
        <section className="mx-auto max-w-4xl px-5 pb-16 sm:px-8 sm:pb-24">
          <div className="rounded-2xl border border-border/70 bg-card/50 p-6 sm:p-8 text-center backdrop-blur-lg dark:border-white/5 dark:bg-white/[0.02]">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400 mb-3">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="text-base sm:text-lg font-semibold text-foreground">
              {t.privacyTitle}
            </h3>
            <p className="mx-auto mt-2 max-w-xl text-xs sm:text-sm text-muted-foreground dark:text-white/60">
              {t.privacyDescription}
            </p>
          </div>
        </section>

        {/* Footer */}
        <Footer t={t} />
      </div>
    </main>
  )
}
`;

fs.writeFileSync(path.join(visionDir, 'vision-page-client.tsx'), clientContent, 'utf8');
console.log('3. Created app/vision/vision-page-client.tsx');

console.log('ALL NEXT.JS VISION FILES CREATED SUCCESSFULLY!');
