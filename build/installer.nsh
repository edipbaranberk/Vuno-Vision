!macro customInstall
  ; Refresh Windows Explorer Right-Click Context Menu ("Vuno Vision ile Aç")
  WriteRegStr HKCU "Software\Classes\*\shell\VunoVision" "" "Vuno Vision ile Aç"
  WriteRegStr HKCU "Software\Classes\*\shell\VunoVision" "Icon" "$INSTDIR\Vuno Vision.exe,0"
  WriteRegStr HKCU "Software\Classes\*\shell\VunoVision\command" "" '"$INSTDIR\Vuno Vision.exe" "%1"'

  WriteRegStr HKCU "Software\Classes\Directory\shell\VunoVision" "" "Vuno Vision ile Aç"
  WriteRegStr HKCU "Software\Classes\Directory\shell\VunoVision" "Icon" "$INSTDIR\Vuno Vision.exe,0"
  WriteRegStr HKCU "Software\Classes\Directory\shell\VunoVision\command" "" '"$INSTDIR\Vuno Vision.exe" "%1"'

  ; Refresh File Association & App Paths to point to the installed executable
  WriteRegStr HKCU "Software\Classes\VunoVision.Image" "" "Vuno Vision Görsel Dosyası"
  WriteRegStr HKCU "Software\Classes\VunoVision.Image\DefaultIcon" "" "$INSTDIR\Vuno Vision.exe,0"
  WriteRegStr HKCU "Software\Classes\VunoVision.Image\shell\open\command" "" '"$INSTDIR\Vuno Vision.exe" "%1"'

  WriteRegStr HKCU "Software\Classes\Applications\Vuno Vision.exe" "FriendlyAppName" "Vuno Vision"
  WriteRegStr HKCU "Software\Classes\Applications\Vuno Vision.exe\DefaultIcon" "" "$INSTDIR\Vuno Vision.exe,0"
  WriteRegStr HKCU "Software\Classes\Applications\Vuno Vision.exe\shell\open\command" "" '"$INSTDIR\Vuno Vision.exe" "%1"'

  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\App Paths\Vuno Vision.exe" "" "$INSTDIR\Vuno Vision.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\App Paths\Vuno Vision.exe" "Path" "$INSTDIR"

  ; Remove legacy duplicate uninstall entry if present (NSIS manages its own uninstall key)
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\VunoVision"

  ; Notify Windows Shell of association/context-menu changes
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend

!macro customUnInstall
  ; Clean up Windows Explorer Right-Click Context Menu
  DeleteRegKey HKCU "Software\Classes\*\shell\VunoVision"
  DeleteRegKey HKCU "Software\Classes\Directory\shell\VunoVision"

  ; Clean up File Associations, Capabilities, and App Paths
  DeleteRegKey HKCU "Software\Classes\VunoVision.Image"
  DeleteRegKey HKCU "Software\Classes\Applications\Vuno Vision.exe"
  DeleteRegKey HKCU "Software\VunoVision"
  DeleteRegValue HKCU "Software\RegisteredApplications" "Vuno Vision"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\App Paths\Vuno Vision.exe"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\VunoVision"

  ; Notify Windows Shell so Explorer refreshes context menus immediately
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend
