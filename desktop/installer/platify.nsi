; Instalador do Platin.aí para Windows. O app já se chamou Platify: a pasta e o nome interno do programa continuam os mesmos,
; para as versões antigas conseguirem se atualizar. Não pede administrador: instala só para o usuário atual.
; Gerado por: npm run instalador
Unicode true
Target amd64-unicode
!include "LogicLib.nsh"
!include "MUI2.nsh"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Platify"

Name "Platin.aí"
OutFile "${OUT}"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\Platify"
SetCompressor /SOLID zlib
BrandingText "Platin.aí ${VERSION}"

VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "Platin.aí"
VIAddVersionKey "FileDescription" "Instalador do Platin.aí"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Platin.aí"

!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_FINISHPAGE_TITLE "Pronto"
!define MUI_FINISHPAGE_TEXT "O Platin.aí foi instalado. Crie sua conta e conecte sua Steam."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Platify.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Abrir o Platin.aí"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "PortugueseBR"

!macro CLOSE
  ; Arquivos em uso não podem ser trocados.
  ; Na atualização, o programa já está se fechando: espera um pouco antes de forçar.
  ${If} ${Silent}
    Sleep 2500
  ${EndIf}
  nsExec::Exec 'taskkill /F /IM Platify.exe'
  Pop $0
  StrCpy $1 0
  ${Do}
    ClearErrors
    Delete "$INSTDIR\Platify.exe"
    ${IfNot} ${Errors}
      ${ExitDo}
    ${EndIf}
    IntOp $1 $1 + 1
    ${If} $1 > 40
      ; Nada foi trocado ainda: a versão atual continua inteira.
      MessageBox MB_OK|MB_ICONEXCLAMATION "O Platin.aí ainda está aberto. Feche o programa e tente de novo." /SD IDOK
      Abort
    ${EndIf}
    Sleep 500
  ${Loop}
!macroend

Section
  !insertmacro CLOSE
  ; Pasta fixa e só do programa. Conta e preferências ficam em outra, no AppData.
  RMDir /r "$INSTDIR"
  SetOutPath "$INSTDIR"
  File /r "${APP}/*"
  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  Delete "$SMPROGRAMS\Platify.lnk"
  CreateShortCut "$SMPROGRAMS\Platin.aí.lnk" "$INSTDIR\Platify.exe"
  ; A atualização troca o atalho antigo, mas não recria um que a pessoa apagou.
  ${If} ${FileExists} "$DESKTOP\Platify.lnk"
  ${OrIfNot} ${Silent}
    Delete "$DESKTOP\Platify.lnk"
    CreateShortCut "$DESKTOP\Platin.aí.lnk" "$INSTDIR\Platify.exe"
  ${EndIf}
  WriteRegStr HKCU "${KEY}" "DisplayName" "Platin.aí"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Platify.exe"
  WriteRegStr HKCU "${KEY}" "Publisher" "Platin.aí"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
  ${If} ${Silent}
    SetOutPath "$PROFILE"
    Exec '"$INSTDIR\Platify.exe"'
  ${EndIf}
SectionEnd

Section "Uninstall"
  !insertmacro CLOSE
  Delete "$SMPROGRAMS\Platin.aí.lnk"
  Delete "$DESKTOP\Platin.aí.lnk"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${KEY}"
SectionEnd
