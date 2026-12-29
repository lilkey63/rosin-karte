// Hält die Karte aktuell: holt neue Fassungen von der eigenen Webseite. Sie gelten ab dem nächsten Start.
import CryptoKit
import Foundation

@MainActor
final class Fassung {
    static let shared = Fassung()
    /// Stand der Brücke zur Seite. Braucht die Seite mehr, muss die ganze App neu installiert werden.
    private static let bruecke = 1
    private static let quelle: URL = {
        #if DEBUG
        if let s = UserDefaults.standard.string(forKey: "quelle"), let u = URL(string: s) { return u }
        #endif
        return URL(string: "https://lilkey63.github.io/rosin-karte/")!
    }()

    private struct Liste: Decodable { let version: Int; let bruecke: Int; let dateien: [String: String] }

    private let merker = UserDefaults.standard
    private let lager = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("karte")
    private let eingebaut = Bundle.main.bundleURL.appendingPathComponent("docs")
    private(set) var ordner: URL
    private(set) var version: Int
    private var sucht = false
    private var zuletzt = Date.distantPast

    private init() {
        ordner = eingebaut
        version = Self.nummer(eingebaut)
        let neu = merker.integer(forKey: "neueFassung")
        guard neu != 0 else { return }
        let ort = lager.appendingPathComponent(String(neu))
        // „probe“ steht noch da: die Fassung ist letztes Mal nicht fertig geworden, also weg damit
        if neu > version, merker.integer(forKey: "probe") != neu, Self.nummer(ort) == neu {
            ordner = ort
            version = neu
            if merker.integer(forKey: "bewaehrt") != neu { merker.set(neu, forKey: "probe") }
        } else {
            zurueck()
        }
    }

    private static func nummer(_ ort: URL) -> Int {
        guard let d = try? Data(contentsOf: ort.appendingPathComponent("version.json")), let l = try? JSONDecoder().decode(Liste.self, from: d) else { return 0 }
        return l.version
    }

    var aufProbe: Bool { merker.integer(forKey: "probe") != 0 }
    func laeuft() {
        if aufProbe { merker.set(version, forKey: "bewaehrt") }
        merker.set(0, forKey: "probe")
    }
    func zurueck() {
        let kaputt = merker.integer(forKey: "neueFassung")
        if kaputt > Self.nummer(eingebaut) { merker.set(kaputt, forKey: "kaputt") }
        merker.set(0, forKey: "neueFassung")
        merker.set(0, forKey: "probe")
        try? FileManager.default.removeItem(at: lager)
        ordner = eingebaut
        version = Self.nummer(eingebaut)
    }

    private func hole(_ pfad: String, _ marke: Int) async throws -> Data {
        var teile = URLComponents(url: Self.quelle.appendingPathComponent(pfad), resolvingAgainstBaseURL: false)!
        teile.queryItems = [URLQueryItem(name: "v", value: String(marke))]   // am Zwischenspeicher vorbei
        var anfrage = URLRequest(url: teile.url!, cachePolicy: .reloadIgnoringLocalCacheData)
        anfrage.timeoutInterval = 20
        let (daten, antwort) = try await URLSession.shared.data(for: anfrage)
        guard (antwort as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        return daten
    }

    /// Sucht höchstens einmal pro Stunde. Ohne Netz passiert einfach nichts.
    func suche() async {
        guard !sucht, Date().timeIntervalSince(zuletzt) > 3600 else { return }
        sucht = true
        defer { sucht = false }
        do {
            let roh = try await hole("version.json", Int(Date().timeIntervalSince1970))
            let neu = try JSONDecoder().decode(Liste.self, from: roh)
            zuletzt = Date()
            guard neu.version > version, neu.version != merker.integer(forKey: "neueFassung"), neu.version != merker.integer(forKey: "kaputt"),
                  neu.bruecke <= Self.bruecke, neu.dateien["index.html"] != nil, neu.dateien.count < 200 else { return }
            let fm = FileManager.default
            let halb = lager.appendingPathComponent("halb")
            try? fm.removeItem(at: halb)
            for (pfad, summe) in neu.dateien {
                guard pfad.range(of: "^([A-Za-z0-9_-]+/)*[A-Za-z0-9_-][A-Za-z0-9._-]*$", options: .regularExpression) != nil else { throw URLError(.badURL) }
                let daten = try await hole(pfad, neu.version)
                guard SHA256.hash(data: daten).map({ String(format: "%02x", $0) }).joined() == summe else { throw URLError(.cannotDecodeContentData) }
                let ziel = halb.appendingPathComponent(pfad)
                try fm.createDirectory(at: ziel.deletingLastPathComponent(), withIntermediateDirectories: true)
                try daten.write(to: ziel, options: .atomic)
            }
            try roh.write(to: halb.appendingPathComponent("version.json"), options: .atomic)
            let fertig = lager.appendingPathComponent(String(neu.version))
            try? fm.removeItem(at: fertig)
            try fm.moveItem(at: halb, to: fertig)
            merker.set(neu.version, forKey: "neueFassung")
            merker.set(0, forKey: "probe")
            NSLog("RKTEST neue Fassung geladen: %@", String(neu.version))
        } catch {
            NSLog("RKTEST Update nicht geholt: %@", error.localizedDescription)
        }
    }
}
