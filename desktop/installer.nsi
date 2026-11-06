Unicode true
!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "FileFunc.nsh"
!include "x64.nsh"
!ifndef VERSION
!define VERSION "0.1.0"
!endif
Name "Lumyn"
OutFile "dist\Lumyn-Setup-${VERSION}.exe"
InstallDir "$LOCALAPPDATA\Programs\Lumyn"
RequestExecutionLevel user
SetCompressor /SOLID lzma
BrandingText "Lumyn · OZHKHVSKI"
!define MUI_ICON "bin\Lumyn.ico"
!define MUI_UNICON "bin\Lumyn.ico"
!define MUI_WELCOMEPAGE_TITLE "Lumyn для Windows"
!define MUI_WELCOMEPAGE_TEXT "Ваші дописи, проєкти й розмови — в окремому вікні на робочому столі.$\r$\n$\r$\nМайстер встановить Lumyn для поточного користувача. Для роботи потрібне з’єднання з інтернетом."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Lumyn.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Запустити Lumyn"
!define MUI_PAGE_CUSTOMFUNCTION_SHOW VerifyWelcome
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Ukrainian"
Var TestMode
Var StartupCheck

Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_OK|MB_ICONSTOP "Ця версія Lumyn призначена для 64-бітної Windows."
    Abort
  ${EndIf}
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/STARTUPCHECK=" $StartupCheck
  ClearErrors
  ${GetOptions} $0 "/TEST" $1
  ${IfNot} ${Errors}
    StrCpy $TestMode "1"
  ${EndIf}
  ${If} $TestMode != "1"
    SetRegView 64
    ReadRegDWORD $0 HKLM "SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full" "Release"
    ${If} $0 < 528040
      MessageBox MB_OK|MB_ICONINFORMATION "Для Lumyn потрібен .NET Framework 4.8. Встановіть його з офіційного сайту Microsoft й запустіть інсталятор знову."
      ExecShell "open" "https://dotnet.microsoft.com/download/dotnet-framework/net48"
      Abort
    ${EndIf}
  ${EndIf}
FunctionEnd

Function VerifyWelcome
  ${If} $StartupCheck != ""
    System::Call 'user32::GetWindowTextW(p $mui.WelcomePage.Title, w .r1, i ${NSIS_MAX_STRLEN})'
    System::Call 'user32::GetWindowTextW(p $mui.WelcomePage.Text, w .r2, i ${NSIS_MAX_STRLEN})'
    FileOpen $0 "$StartupCheck" w
    FileWriteWord $0 0xFEFF
    FileWriteUTF16LE $0 "$1$\r$\n$2"
    FileClose $0
    SetErrorLevel 0
    Quit
  ${EndIf}
FunctionEnd

Section "Lumyn" Main
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  File "bin\Lumyn.exe"
  File "bin\Microsoft.Web.WebView2.Core.dll"
  File "bin\Microsoft.Web.WebView2.WinForms.dll"
  File "bin\WebView2Loader.dll"
  File "bin\WebView2-LICENSE.txt"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  ${If} $TestMode == "1"
    FileOpen $0 "$INSTDIR\.lumyn-install-test" w
    FileWrite $0 "test"
    FileClose $0
    Goto done
  ${EndIf}
  SetRegView 32
  ReadRegStr $0 HKLM "SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" "pv"
  ${If} $0 == ""
    ReadRegStr $0 HKCU "SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" "pv"
  ${EndIf}
  ${If} $0 == ""
    InitPluginsDir
    SetOutPath "$PLUGINSDIR"
    File "..\node_modules\.lumyn-desktop-tools\MicrosoftEdgeWebview2Setup.exe"
    ExecWait '"$PLUGINSDIR\MicrosoftEdgeWebview2Setup.exe" /silent /install' $0
    SetOutPath "$INSTDIR"
  ${EndIf}
  CreateDirectory "$SMPROGRAMS\Lumyn"
  CreateShortCut "$SMPROGRAMS\Lumyn\Lumyn.lnk" "$INSTDIR\Lumyn.exe"
  CreateShortCut "$DESKTOP\Lumyn.lnk" "$INSTDIR\Lumyn.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Lumyn" "DisplayName" "Lumyn"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Lumyn" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Lumyn" "Publisher" "OZHKHVSKI"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Lumyn" "DisplayIcon" "$INSTDIR\Lumyn.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Lumyn" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Lumyn" "UninstallString" '$\"$INSTDIR\Uninstall.exe$\"'
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Lumyn" "URLInfoAbout" "https://lumyn.space/about"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Lumyn" "HelpLink" "https://lumyn.space/contact"
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Lumyn" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Lumyn" "NoRepair" 1
  done:
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  IfFileExists "$INSTDIR\.lumyn-install-test" files
  Delete "$DESKTOP\Lumyn.lnk"
  Delete "$SMPROGRAMS\Lumyn\Lumyn.lnk"
  RMDir "$SMPROGRAMS\Lumyn"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Lumyn"
  files:
  Delete "$INSTDIR\Lumyn.exe"
  Delete "$INSTDIR\Microsoft.Web.WebView2.Core.dll"
  Delete "$INSTDIR\Microsoft.Web.WebView2.WinForms.dll"
  Delete "$INSTDIR\WebView2Loader.dll"
  Delete "$INSTDIR\WebView2-LICENSE.txt"
  Delete "$INSTDIR\.lumyn-install-test"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
