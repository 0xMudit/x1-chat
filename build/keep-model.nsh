# This installer is exclusively for an existing per-user installation.
# Preserve both files BEFORE electron-builder invokes the previous uninstaller.
!define X1_MODEL "Qwen3.5-0.8B-Heretic-Uncensored.Q4_K_M.gguf"
!define X1_VISION "Qwen3.5-0.8B-Heretic-Uncensored.mmproj-Q8_0.gguf"
!define X1_CACHE "$LOCALAPPDATA\x1-chat\model-upgrade"

!macro checkModel FILE BYTES
  ClearErrors
  FileOpen $R5 "$INSTDIR\resources\model\${FILE}" r
  IfErrors x1_missing
  FileSeek $R5 0 END $R6
  FileClose $R5
  StrCmp $R6 "${BYTES}" 0 x1_missing
!macroend

!macro customInit
  !insertmacro checkModel "${X1_MODEL}" 529298336
  !insertmacro checkModel "${X1_VISION}" 115923936
  CreateDirectory "${X1_CACHE}"
  System::Call 'kernel32::CopyFileW(w "$INSTDIR\resources\model\${X1_MODEL}", w "${X1_CACHE}\${X1_MODEL}", i 0)i.r6'
  StrCmp $6 1 0 x1_missing
  System::Call 'kernel32::CopyFileW(w "$INSTDIR\resources\model\${X1_VISION}", w "${X1_CACHE}\${X1_VISION}", i 0)i.r6'
  StrCmp $6 1 0 x1_missing
  Goto x1_ready
  x1_missing:
    MessageBox MB_OK|MB_ICONSTOP "This update needs an existing X1 Chat model and free disk space. Use the full installer for a new installation." /SD IDOK
    SetErrorLevel 11
    Abort
  x1_ready:
!macroend

!macro customInstall
  CreateDirectory "$INSTDIR\resources\model"
  ClearErrors
  Rename "${X1_CACHE}\${X1_MODEL}" "$INSTDIR\resources\model\${X1_MODEL}"
  IfErrors x1_repair
  Rename "${X1_CACHE}\${X1_VISION}" "$INSTDIR\resources\model\${X1_VISION}"
  IfErrors x1_repair
  RMDir "${X1_CACHE}"
  Goto x1_done
  x1_repair:
    MessageBox MB_OK|MB_ICONSTOP "Could not restore the model. Run the full X1 Chat installer to repair this installation." /SD IDOK
    SetErrorLevel 12
    Abort
  x1_done:
!macroend
