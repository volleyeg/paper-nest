import Foundation
import CoreLocation
import UserNotifications

// Location reminders: each task with a place gets a geofence. When you arrive at (or leave) the place,
// the phone posts the reminder, even if Paper Nest is closed. iOS allows 20 fences per app.
final class PNPlaces: NSObject, CLLocationManagerDelegate {
    static let shared = PNPlaces()
    let mgr = CLLocationManager()
    private var hereWaiters: [(CLLocation?) -> Void] = []
    private let key = "pn-fences", firedKey = "pn-fenced"

    func start() {
        mgr.delegate = self
        mgr.desiredAccuracy = kCLLocationAccuracyHundredMeters
    }

    // [{id, lat, lng, r, on: "arrive"|"leave", title, body}]
    func watch(_ list: [[String: Any]]) {
        UserDefaults.standard.set(list, forKey: key)
        if !list.isEmpty && mgr.authorizationStatus != .authorizedAlways {
            if mgr.authorizationStatus == .notDetermined { mgr.requestWhenInUseAuthorization() }
            mgr.requestAlwaysAuthorization()
        }
        apply()
    }

    private func apply() {
        let list = UserDefaults.standard.array(forKey: key) as? [[String: Any]] ?? []
        let ids = Set(list.compactMap { $0["id"] as? String })
        for r in mgr.monitoredRegions where r.identifier.hasPrefix("pn-") && !ids.contains(r.identifier) { mgr.stopMonitoring(for: r) }
        guard CLLocationManager.isMonitoringAvailable(for: CLCircularRegion.self) else { return }
        for f in list.prefix(20) {
            guard let id = f["id"] as? String, let lat = (f["lat"] as? NSNumber)?.doubleValue, let lng = (f["lng"] as? NSNumber)?.doubleValue else { continue }
            let r = CLCircularRegion(center: CLLocationCoordinate2D(latitude: lat, longitude: lng),
                                     radius: min(max((f["r"] as? NSNumber)?.doubleValue ?? 150, 100), mgr.maximumRegionMonitoringDistance), identifier: id)
            let leave = (f["on"] as? String) == "leave"
            r.notifyOnEntry = !leave
            r.notifyOnExit = leave
            mgr.startMonitoring(for: r)
        }
    }

    // fence ids that went off since the page last asked
    func takeFired() -> [String] {
        let d = UserDefaults.standard, f = d.stringArray(forKey: firedKey) ?? []
        d.removeObject(forKey: firedKey)
        return f
    }

    private func fire(_ region: CLRegion, leaving: Bool) {
        let list = UserDefaults.standard.array(forKey: key) as? [[String: Any]] ?? []
        guard let f = list.first(where: { ($0["id"] as? String) == region.identifier }) else { return }
        if ((f["on"] as? String) == "leave") != leaving { return }
        let c = UNMutableNotificationContent()
        c.title = f["title"] as? String ?? "Paper Nest"
        c.body = f["body"] as? String ?? ""
        c.sound = .default
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: region.identifier + "-\(Int(Date().timeIntervalSince1970))", content: c, trigger: nil))
        // one reminder per arrival: the fence is removed until the page sets it again
        mgr.stopMonitoring(for: region)
        UserDefaults.standard.set(list.filter { ($0["id"] as? String) != region.identifier }, forKey: key)
        var fired = UserDefaults.standard.stringArray(forKey: firedKey) ?? []
        fired.append(region.identifier)
        UserDefaults.standard.set(fired, forKey: firedKey)
    }

    func locationManager(_ manager: CLLocationManager, didEnterRegion region: CLRegion) { fire(region, leaving: false) }
    func locationManager(_ manager: CLLocationManager, didExitRegion region: CLRegion) { fire(region, leaving: true) }
    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        apply()
        if !hereWaiters.isEmpty && (manager.authorizationStatus == .authorizedWhenInUse || manager.authorizationStatus == .authorizedAlways) { manager.requestLocation() }
        if manager.authorizationStatus == .denied || manager.authorizationStatus == .restricted { finishHere(nil) }
    }

    // where am I now (for "use this spot")
    func here(_ done: @escaping (CLLocation?) -> Void) {
        hereWaiters.append(done)
        switch mgr.authorizationStatus {
        case .notDetermined: mgr.requestWhenInUseAuthorization()
        case .denied, .restricted: finishHere(nil)
        default: mgr.requestLocation()
        }
    }
    private func finishHere(_ l: CLLocation?) { let w = hereWaiters; hereWaiters = []; w.forEach { $0(l) } }
    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) { finishHere(locations.last) }
    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) { finishHere(nil) }

    var status: String {
        switch mgr.authorizationStatus {
        case .authorizedAlways: return "always"
        case .authorizedWhenInUse: return "inuse"
        case .denied, .restricted: return "denied"
        default: return "ask"
        }
    }
}
