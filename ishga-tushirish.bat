@echo off
cd /d "%~dp0"
where npm >nul 2>nul
if errorlevel 1 (
  echo Node.js topilmadi. https://nodejs.org saytidan ornating.
  pause
  exit /b 1
)
rem Paketlar royxati ozgargan bolsa qayta ornatiladi
fc /b package-lock.json node_modules\ornatilgan.json >nul 2>nul
if errorlevel 1 (
  call npm install
  if errorlevel 1 (
    pause
    exit /b 1
  )
  copy /y package-lock.json node_modules\ornatilgan.json >nul
)
node tools\oyna.mjs
if errorlevel 1 pause
