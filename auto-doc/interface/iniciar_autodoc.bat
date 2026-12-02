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

title AutoDoc - iniciar
echo AutoDoc: preparando...

where git >nul 2>nul
if errorlevel 1 (
    echo ERRO: o Git não foi encontrado. Instale o Git for Windows.
    goto erro
)

python -c "import streamlit, docx" >nul 2>nul
if errorlevel 1 (
    echo Instalando as dependências do AutoDoc ^(só na primeira vez^)...
    python -m pip install --quiet -r "%AUTODOC%\requirements.txt"
    if errorlevel 1 (
        echo ERRO: não foi possível instalar as dependências. Verifique a internet e tente de novo.
        goto erro
    )
)

python -m autodoc.servicos iniciar
if errorlevel 1 goto erro

echo.
echo AutoDoc ativo em http://127.0.0.1:8501 ^(acesso só neste computador^).
echo Nenhuma documentação é processada sem que você inicie pela interface.
echo Pode fechar esta janela e a aba do navegador: o AutoDoc continua rodando.
echo Para encerrar: parar_autodoc.bat
if not "%AUTODOC_SEM_PAUSA%"=="1" timeout /t 8 >nul
exit /b 0

:erro
echo.
echo O AutoDoc não foi iniciado. Logs em "%AUTODOC%\temporarios\logs".
if not "%AUTODOC_SEM_PAUSA%"=="1" pause
exit /b 1
