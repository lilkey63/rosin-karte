@echo off
rem Neue Fassung online stellen. Webseite und iPhone-App holen sie sich dann selbst.
cd /d "%~dp0"
node werkzeug\version.mjs || goto fehler
git add -A
git diff --cached --quiet || git commit -q -m "Neue Fassung"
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
