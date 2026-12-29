// Fragt einmal nach dem Standort. Er geht nur an die Karte auf dem Gerät.
import CoreLocation

final class Standort: NSObject, CLLocationManagerDelegate {
    typealias Antwort = (CLLocation?, Int) -> Void   // Fehler wie im Browser: 1 verboten, 2 nicht gefunden
    private let manager = CLLocationManager()
    private var wartende: [Antwort] = []
    private var versuch = 0

    override init() {
        super.init()
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyHundredMeters
    }

    func hole(_ fertig: @escaping Antwort) {
        wartende.append(fertig)
        if wartende.count == 1 { weiter() }
    }

    private func weiter() {
        guard !wartende.isEmpty else { return }
        switch manager.authorizationStatus {
        case .notDetermined: manager.requestWhenInUseAuthorization()
        case .authorizedWhenInUse, .authorizedAlways: suche()
        default: melde(nil, 1)
        }
    }

    private func suche() {
        versuch += 1
        let dieser = versuch
        manager.requestLocation()
        DispatchQueue.main.asyncAfter(deadline: .now() + 12) { [weak self] in   // ohne Antwort hinge der Knopf sonst für immer
            guard let self, self.versuch == dieser, !self.wartende.isEmpty else { return }
            self.manager.stopUpdatingLocation()
            self.melde(nil, 2)
        }
    }

    private func melde(_ ort: CLLocation?, _ fehler: Int) {
        let alle = wartende
        wartende = []
        for a in alle { a(ort, fehler) }
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) { weiter() }
    func locationManager(_ manager: CLLocationManager, didUpdateLocations orte: [CLLocation]) { melde(orte.last, orte.isEmpty ? 2 : 0) }
    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) { melde(nil, (error as? CLError)?.code == .denied ? 1 : 2) }
}
