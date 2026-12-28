; Instalador do Platin.ai para Windows. O app já se chamou Platify: a pasta e o nome interno do programa continuam os mesmos,
; para as versões antigas conseguirem se atualizar. Não pede administrador: instala só para o usuário atual.
; Gerado por: npm run instalador
Unicode true
Target amd64-unicode
!include "LogicLib.nsh"
!include "MUI2.nsh"
; Nomes que o atalho já teve, para a atualização trocar o antigo pelo novo
!define OLD1 "Platify.lnk"
!define OLD2 "Platin.a${U+00ED}.lnk"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Platify"

Name "Platin.ai"
OutFile "${OUT}"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\Platify"
; Cada arquivo é comprimido sozinho, sem /SOLID: um que muda não altera os outros, e a atualização baixa só ele (src/partes.cjs).
; lzma daria um arquivo 23% menor, mas dobra o tempo de instalar e soma 3 minutos à publicação, a cada versão.
SetCompressor zlib
BrandingText "Platin.ai ${VERSION}"

VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "Platin.ai"
VIAddVersionKey "FileDescription" "Instalador do Platin.ai"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Platin.ai"

!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_FINISHPAGE_TITLE "Instalação concluída"
!define MUI_FINISHPAGE_TEXT "O Platin.ai foi instalado neste PC."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Platify.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Abrir o Platin.ai"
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
      MessageBox MB_OK|MB_ICONEXCLAMATION "O Platin.ai está em execução. Clique com o botão direito no ícone próximo ao relógio, selecione “Sair do Platin.ai” e tente novamente." /SD IDOK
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
  Delete "$SMPROGRAMS\${OLD1}"
  Delete "$SMPROGRAMS\${OLD2}"
  CreateShortCut "$SMPROGRAMS\Platin.ai.lnk" "$INSTDIR\Platify.exe"
  ; A atualização troca o atalho antigo, mas não recria um que a pessoa apagou.
  ${If} ${FileExists} "$DESKTOP\${OLD1}"
  ${OrIf} ${FileExists} "$DESKTOP\${OLD2}"
  ${OrIfNot} ${Silent}
    Delete "$DESKTOP\${OLD1}"
    Delete "$DESKTOP\${OLD2}"
    CreateShortCut "$DESKTOP\Platin.ai.lnk" "$INSTDIR\Platify.exe"
  ${EndIf}
  WriteRegStr HKCU "${KEY}" "DisplayName" "Platin.ai"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Platify.exe"
  WriteRegStr HKCU "${KEY}" "Publisher" "Platin.ai"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
  ; Guarda este instalador: a próxima atualização copia dele o que não mudou e baixa só o resto (desktop/src/updater.cjs).
  ; Na atualização, ele já está nessa pasta.
  ${IfNot} ${Silent}
    CreateDirectory "$APPDATA\Platify\atualizacao"
    CopyFiles /SILENT "$EXEPATH" "$APPDATA\Platify\atualizacao\Instalar Platify ${VERSION}.exe"
  ${EndIf}
  ${If} ${Silent}
    SetOutPath "$PROFILE"
    Exec '"$INSTDIR\Platify.exe"'
  ${EndIf}
SectionEnd

Section "Uninstall"
  !insertmacro CLOSE
  Delete "$SMPROGRAMS\Platin.ai.lnk"
  Delete "$DESKTOP\Platin.ai.lnk"
  RMDir /r "$INSTDIR"
  RMDir /r "$APPDATA\Platify\atualizacao"
  DeleteRegKey HKCU "${KEY}"
SectionEnd
