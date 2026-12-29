#if DEBUG
// Selbsttest für den Simulator: spielt einmal durch und schreibt das Ergebnis ins Protokoll.
import Foundation
import WebKit

@MainActor
enum Probe {
    static let an = UserDefaults.standard.bool(forKey: "probelauf")
    static func starte(_ web: WKWebView) {
        guard an else { return }
        Task {
            try? await Task.sleep(for: .seconds(16))
            NSLog("RKTEST Fassung %@, eingebaut: %@", String(Fassung.shared.version), Fassung.shared.ordner.path.contains(".app/") ? "ja" : "nein")
            let js = """
            const w = ms => new Promise(r => setTimeout(r, ms)), a = [], $ = s => document.querySelector(s), ok = (n, x) => a.push((x ? 'OK ' : 'FEHLT ') + n);
            const k = await import('rosin://app/kern.js'), app = await import('rosin://app/app.js');
            ok('172 Lokale', k.daten.orte.length >= 172);
            ok('Karte gezeichnet', !!$('.maplibregl-canvas') && !$('.kartenfehler'));
            const sprung = k.zustand.tipps['rossini-dortmund'];
            if ($('#start').open) $('#start .knopf.voll').click();
            await w(300);
            app.oeffneOrt('rossini-dortmund'); await w(2500);
            if (!sprung) { ok('Raetsel statt Status', !!$('.tipp-platz')); [...document.querySelectorAll('.tipp-platz button')].find(b => /Ist zu/.test(b.innerText)).click(); await w(3000); }
            else ok('Tipp nach Neustart noch da', true);
            ok('Status nach Tipp', /Geschlossen/.test($('.status')?.innerText));
            $('#standort').click(); for (let i = 0; i < 32 && /^Suche/.test($('#meldung').textContent); i++) await w(500);
            ok('Standort: ' + $('#meldung').textContent, /am nächsten/i.test($('#meldung').textContent));   // ausgeblendet liefert innerText nichts
            await navigator.clipboard.writeText('Rosin'); ok('Kopieren', true);
            $('[data-ziel=raetsel]').click(); await w(500); ok('Raetsel-Seite', /Überlebt oder zu/.test($('#raetsel').innerText));
            $('[data-ziel=karte]').click();
            return a.join(' | ');
            """
            do {
                let r = try await web.callAsyncJavaScript(js, arguments: [:], in: nil, contentWorld: .page)
                NSLog("RKTEST %@", String(describing: r ?? "nichts"))
                // Links einzeln antippen: nach einer Pause im Skript zählt ein Klick nicht mehr als Tippen und WebKit sperrt neue Fenster
                let folge = try await web.callAsyncJavaScript("""
                const k = await import('rosin://app/kern.js'), app = await import('rosin://app/app.js');
                app.oeffneOrt(k.daten.orte.find(o => o.video?.yt).id); await new Promise(r => setTimeout(r, 3000));
                return (document.querySelector('.folge-start img')?.naturalWidth > 0 ? 'OK ' : 'FEHLT ') + 'Vorschaubild der Folge';
                """, arguments: [:], in: nil, contentWorld: .page)
                NSLog("RKTEST %@", String(describing: folge ?? "nichts"))
                _ = try await web.evaluateJavaScript("document.querySelector('.folge-start').click(); true")
                try await Task.sleep(for: .seconds(1))
                _ = try await web.callAsyncJavaScript("(await import('rosin://app/app.js')).oeffneOrt('rossini-dortmund'); return true", arguments: [:], in: nil, contentWorld: .page)
                try await Task.sleep(for: .seconds(1))
                _ = try await web.evaluateJavaScript("document.querySelector('.aktionen a').click(); true")
                try await Task.sleep(for: .seconds(1))
                // fürs letzte Foto: Straßenbild ins Bild holen
                _ = try await web.evaluateJavaScript("document.querySelector('#griff-knopf').click(); document.querySelector('.haus').scrollIntoView(); true")
            } catch { NSLog("RKTEST Fehler: %@", String(describing: error)) }
        }
    }
}
#endif
