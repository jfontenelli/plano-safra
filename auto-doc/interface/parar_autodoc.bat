@echo off
setlocal EnableExtensions
chcp 65001 >nul
rem Caminhos a partir deste arquivo (funciona com duplo clique ou de qualquer pasta)
set "INTERFACE=%~dp0"
for %%I in ("%INTERFACE%..") do set "AUTODOC=%%~fI"
for %%I in ("%AUTODOC%\..") do set "RAIZ=%%~fI"

rem Ambiente virtual Python, se existir (auto-doc\.venv ou .venv na raiz do projeto)
if exist "%AUTODOC%\.venv\Scripts\activate.bat" (
    call "%AUTODOC%\.venv\Scripts\activate.bat"
) else if exist "%RAIZ%\.venv\Scripts\activate.bat" (
    call "%RAIZ%\.venv\Scripts\activate.bat"
)

where python >nul 2>nul
if errorlevel 1 (
    echo ERRO: o Python não foi encontrado. Instale o Python 3 e marque "Add python.exe to PATH".
    goto erro
)
set "PYTHONPATH=%AUTODOC%\src;%PYTHONPATH%"
set "PYTHONIOENCODING=utf-8"

title AutoDoc - encerrar
python -m autodoc.servicos parar
if errorlevel 1 goto erro
if not "%AUTODOC_SEM_PAUSA%"=="1" timeout /t 5 >nul
exit /b 0

:erro
echo ERRO ao encerrar o AutoDoc.
if not "%AUTODOC_SEM_PAUSA%"=="1" pause
exit /b 1
