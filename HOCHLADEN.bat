@echo off
rem Neue Fassung online stellen: erst sichern (git commit), dann das hier starten.
cd /d "%~dp0"
git push origin main || goto fehler
git subtree split --prefix docs -b gh-pages || goto fehler
git push origin gh-pages || goto fehler
echo Fertig. In ungefaehr einer Minute ist die neue Fassung online.
pause
exit /b 0
:fehler
echo Hat nicht geklappt, die Meldung steht oben.
pause
exit /b 1
