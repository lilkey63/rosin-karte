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
            try? await Task.sleep(for: .seconds(12))
            NSLog("RKTEST Fassung %d, eingebaut: %@", Fassung.shared.version, Fassung.shared.ordner.path.contains(".app/") ? "ja" : "nein")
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
            $('.aktionen a').click(); await w(300);
            $('#standort').click(); await w(5000);
            ok('Standort: ' + $('#meldung').innerText, /am nächsten/i.test($('#meldung').innerText));
            await navigator.clipboard.writeText('Rosin'); ok('Kopieren', true);
            $('[data-ziel=raetsel]').click(); await w(500); ok('Raetsel-Seite', /Überlebt oder zu/.test($('#raetsel').innerText));
            $('[data-ziel=karte]').click();
            return a.join(' | ');
            """
            do {
                let r = try await web.callAsyncJavaScript(js, arguments: [:], in: nil, contentWorld: .page)
                NSLog("RKTEST %@", String(describing: r ?? "nichts"))
            } catch { NSLog("RKTEST Fehler: %@", String(describing: error)) }
        }
    }
}
#endif
