// Rosin-Karte als iPhone-App: zeigt die eingebaute Karte und hilft bei Standort, Links und Speichern.
import SwiftUI
import UIKit
import UniformTypeIdentifiers
import WebKit

@main
struct RosinKarteApp: App {
    @Environment(\.scenePhase) private var phase
    var body: some Scene {
        WindowGroup { KartenFenster().ignoresSafeArea() }
            .onChange(of: phase) { _, jetzt in
                if jetzt == .active { Task { await Fassung.shared.suche() } }
            }
    }
}

struct KartenFenster: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> KartenBild { KartenBild() }
    func updateUIViewController(_ bild: KartenBild, context: Context) {}
}

/// Liefert die Dateien der Karte unter rosin://app/ aus
@MainActor
final class Dateien: NSObject, WKURLSchemeHandler {
    func webView(_ webView: WKWebView, start aufgabe: WKURLSchemeTask) {
        guard let url = aufgabe.request.url else { return }
        let name = url.path.isEmpty || url.path == "/" ? "index.html" : String(url.path.dropFirst())
        let wurzel = Fassung.shared.ordner.standardizedFileURL
        let datei = wurzel.appendingPathComponent(name).standardizedFileURL
        guard datei.path.hasPrefix(wurzel.path + "/"), var inhalt = try? Data(contentsOf: datei) else {
            aufgabe.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        if name == "index.html" {   // die Sicherheitszeile kennt nur Webadressen, hier heißt die eigene Adresse rosin:
            inhalt = Data(String(decoding: inhalt, as: UTF8.self).replacingOccurrences(of: "'self'", with: "'self' rosin:").utf8)
        }
        let art = datei.pathExtension == "js" ? "text/javascript" : UTType(filenameExtension: datei.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        let kopf = ["Content-Type": art.hasPrefix("text/") ? art + "; charset=utf-8" : art, "Cache-Control": "no-store", "Content-Length": String(inhalt.count)]
        aufgabe.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: kopf)!)
        aufgabe.didReceive(inhalt)
        aufgabe.didFinish()
    }
    func webView(_ webView: WKWebView, stop aufgabe: WKURLSchemeTask) {}
}

@MainActor
final class KartenBild: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandlerWithReply {
    private var web: WKWebView!
    private let standort = Standort()
    private let schluessel = "speicher"

    override var preferredStatusBarStyle: UIStatusBarStyle { .darkContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .white
        let c = WKWebViewConfiguration()
        c.setURLSchemeHandler(Dateien(), forURLScheme: "rosin")
        c.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "rosin")
        c.userContentController.addUserScript(WKUserScript(source: bruecke(), injectionTime: .atDocumentStart, forMainFrameOnly: true))
        web = WKWebView(frame: view.bounds, configuration: c)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.backgroundColor = .white
        web.scrollView.backgroundColor = .white
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.isScrollEnabled = false      // die Seite selbst scrollt nie, nur die Listen darin
        web.navigationDelegate = self
        web.uiDelegate = self
        view.addSubview(web)
        lade()
        #if DEBUG
        Probe.starte(web)
        #endif
    }

    private func lade() {
        web.load(URLRequest(url: URL(string: "rosin://app/index.html")!))
        guard Fassung.shared.aufProbe else { return }
        Task { [weak self] in   // meldet sich eine neue Fassung nicht, geht es zurück zur eingebauten
            try? await Task.sleep(for: .seconds(15))
            guard let self, Fassung.shared.aufProbe else { return }
            Fassung.shared.zurueck()
            self.lade()
        }
    }

    /// Ergänzt der Seite, was ihr in der App fehlt: Standort, Kopieren, Vibration, zweite Sicherung der Haken
    private func bruecke() -> String {
        let alt = UserDefaults.standard.string(forKey: schluessel) ?? ""
        let json = (try? JSONSerialization.data(withJSONObject: [alt])).map { String(decoding: $0, as: UTF8.self) } ?? "[\"\"]"
        return """
        (() => {
          const ruf = (k, o = {}) => webkit.messageHandlers.rosin.postMessage({k, ...o});
          window.ROSIN_APP = {sichere: s => ruf('sichere', {s}), haptik: art => ruf('haptik', {art}), bereit: () => ruf('bereit')};
          const alt = \(json)[0];
          try { if (alt && !localStorage.getItem('rosin-karte:v1')) localStorage.setItem('rosin-karte:v1', alt); } catch {}
          Object.defineProperty(navigator, 'geolocation', {configurable: true, value: {getCurrentPosition: (ok, nein) =>
            ruf('standort').then(p => p.code ? nein?.({code: p.code, message: ''}) : ok({coords: {latitude: p.lat, longitude: p.lng, accuracy: p.genau}, timestamp: Date.now()}), () => nein?.({code: 2, message: ''}))}});
          Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: t => ruf('kopiere', {t: String(t)})}});
        })();
        """
    }

    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage, replyHandler antwort: @escaping @MainActor (Any?, String?) -> Void) {
        guard m.frameInfo.isMainFrame, m.frameInfo.securityOrigin.protocol == "rosin",
              let o = m.body as? [String: Any], let k = o["k"] as? String else { return antwort(nil, "ungültig") }
        switch k {
        case "bereit": Fassung.shared.laeuft()
        case "sichere": if let s = o["s"] as? String, s.utf8.count < 2_000_000 { UserDefaults.standard.set(s, forKey: schluessel) }
        case "kopiere": UIPasteboard.general.string = o["t"] as? String
        case "haptik": UINotificationFeedbackGenerator().notificationOccurred(o["art"] as? String == "richtig" ? .success : .error)
        case "standort":
            standort.hole { ort, fehler in
                if let ort { antwort(["lat": ort.coordinate.latitude, "lng": ort.coordinate.longitude, "genau": ort.horizontalAccuracy], nil) } else { antwort(["code": fehler], nil) }
            }
            return
        default: return antwort(nil, "unbekannt")
        }
        antwort(true, nil)
    }

    // MARK: Fremde Links (Google Maps, Rosin Archiv) öffnen in ihrer App oder in Safari
    private func oeffne(_ url: URL?) {
        guard let url, url.scheme == "https" else { return }
        #if DEBUG
        if Probe.an { return NSLog("RKTEST Link nach draussen: %@", url.absoluteString) }
        #endif
        UIApplication.shared.open(url)
    }

    func webView(_ webView: WKWebView, decidePolicyFor aktion: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        let url = aktion.request.url
        if url?.scheme == "rosin" { return decisionHandler(.allow) }
        // Eingebettetes Straßenbild und Video dürfen in ihrem Rahmen laden, aber nie die ganze App ersetzen
        if let rahmen = aktion.targetFrame, !rahmen.isMainFrame {
            let erlaubt = ["www.google.com", "maps.google.com", "www.youtube-nocookie.com", "www.youtube.com"]
            let darf = url?.scheme == "about" || (url?.scheme == "https" && erlaubt.contains(url?.host ?? ""))
            #if DEBUG
            if Probe.an { NSLog("RKTEST Rahmen %@: %@", darf ? "erlaubt" : "gesperrt", url?.host ?? "leer") }
            #endif
            return decisionHandler(darf ? .allow : .cancel)
        }
        // Links der Karte gleich draußen öffnen. Der Umweg über ein neues Fenster kann an der Fenstersperre von WebKit scheitern
        if aktion.navigationType == .linkActivated, aktion.targetFrame != nil || aktion.sourceFrame.isMainFrame {
            oeffne(url)
            return decisionHandler(.cancel)
        }
        decisionHandler(aktion.targetFrame == nil ? .allow : .cancel)   // Links aus dem Straßenbild gehen weiter an createWebViewWith
    }

    func webView(_ webView: WKWebView, createWebViewWith c: WKWebViewConfiguration, for aktion: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        oeffne(aktion.request.url)
        return nil
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { lade() }
}
