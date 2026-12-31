@echo off
chcp 65001 >nul
title BRK TUNING Server

if not exist ".env" (
  echo [!] ملف .env غير موجود. انسخ .env.example إلى .env وأدخل TELEGRAM_BOT_TOKEN و TELEGRAM_CHAT_ID.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [*] جارٍ تثبيت الحزم...
  call npm install
  if errorlevel 1 (
    pause
    exit /b 1
  )
)

echo [*] جارٍ بناء واجهة التطبيق...
call npm run build
if errorlevel 1 (
  pause
  exit /b 1
)

set NODE_ENV=production
echo.
echo [✓] يعمل تطبيق BRK TUNING الآن على: http://localhost:3000
echo [*] لإغلاق الخادم اضغط Ctrl+C أو أغلق هذه النافذة.
echo.
node server.ts
pause
