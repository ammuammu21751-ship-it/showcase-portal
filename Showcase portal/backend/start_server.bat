@echo off
cd /d "%~dp0"
"C:\Users\micha\AppData\Local\Programs\Python\Python312\python.exe" -m uvicorn main:app --reload --port 8000
pause
