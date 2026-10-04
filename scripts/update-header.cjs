const fs = require('fs');
const path = require('path');

const headerPath = 'C:/Users/edipbaranberk/dyad-apps/vunera-landing-page/components/header.tsx';
let content = fs.readFileSync(headerPath, 'utf8');

// 1. Add visionLabelMap and visionDescMap
const visionMaps = `
const visionLabelMap: Record<Language, string> = {
  tr: "Vuno Vision",
  en: "Vuno Vision",
  pl: "Vuno Vision",
  de: "Vuno Vision",
  nl: "Vuno Vision",
  no: "Vuno Vision",
  sv: "Vuno Vision",
  da: "Vuno Vision",
  it: "Vuno Vision",
}

const visionDescMap: Record<Language, string> = {
  tr: "Görsel görüntüleyici & akıllı galeri",
  en: "Image viewer & smart duplicate gallery",
  pl: "Przeglądarka zdjęć i inteligentna galeria",
  de: "Bildbetrachter & intelligente Galerie",
  nl: "Snelle afbeeldingsviewer & slimme galerij",
  no: "Bildeviser og smart duplikatgalleri",
  sv: "Snabb bildvisare och smart galleri",
  da: "Billedfremviser og smart galleri",
  it: "Visualizzatore immagini e galleria smart",
}
`;

if (!content.includes('const visionLabelMap')) {
  content = content.replace('const socialDescMap', visionMaps + '\nconst socialDescMap');
}

// 2. Add desktop dropdown item
const desktopDropdownItem = `{/* Vuno Vision */}
                <DropdownMenuItem asChild className="cursor-pointer rounded-xl p-2.5 transition-colors focus:bg-muted/80 dark:focus:bg-white/8 outline-none">
                  <Link href="/vision" className="flex items-start gap-3 w-full group">
                    <img
                      src="/app_icon_vision.png"
                      alt="Vuno Vision"
                      className="h-9 w-9 shrink-0 object-contain drop-shadow-md transition-transform duration-200 group-hover:scale-105"
                    />
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-semibold text-foreground dark:text-white">
                        {visionLabelMap[language] || "Vuno Vision"}
                      </span>
                      <span className="text-xs text-muted-foreground dark:text-white/60 line-clamp-1">
                        {visionDescMap[language]}
                      </span>
                    </div>
                  </Link>
                </DropdownMenuItem>

                `;

if (!content.includes('href="/vision"')) {
  content = content.replace('{/* Vuno Çeviri */}', desktopDropdownItem + '{/* Vuno Çeviri */}');
}

// 3. Add mobile drawer card
const mobileDrawerCard = `{/* Vuno Vision Kartı */}
                        <Link
                          href="/vision"
                          onClick={() => setIsMobileMenuOpen(false)}
                          className="flex items-center justify-between rounded-2xl border border-border/60 bg-card/60 p-3.5 transition-all hover:bg-muted active:scale-[0.98] dark:border-white/8 dark:bg-white/[0.03] dark:hover:bg-white/[0.07]"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src="/app_icon_vision.png"
                              alt="Vuno Vision"
                              className="h-10 w-10 shrink-0 object-contain drop-shadow-md"
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-foreground dark:text-white">
                                {visionLabelMap[language]}
                              </p>
                              <p className="text-xs text-muted-foreground dark:text-white/60 truncate">
                                {visionDescMap[language]}
                              </p>
                            </div>
                          </div>
                          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground dark:text-white/40" />
                        </Link>

                        `;

if (!content.includes('href="/vision"\n                          onClick={() => setIsMobileMenuOpen(false)}')) {
  content = content.replace('{/* Vuno Çeviri Kartı */}', mobileDrawerCard + '{/* Vuno Çeviri Kartı */}');
}

fs.writeFileSync(headerPath, content, 'utf8');
console.log('header.tsx successfully updated with Vuno Vision!');
