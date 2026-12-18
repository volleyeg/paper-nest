import UIKit
import Capacitor
import AppIntents
import WidgetKit
import EventKit
import CoreLocation
import CoreSpotlight
import ActivityKit
import UniformTypeIdentifiers

// THE DROP: press the Action Button (or ask Siri), say it, done. The words wait here until Paper Nest next opens,
// then land in the Inbox with suggested squares. The app does not open while you drop.
enum DropStore {
    static let key = "pn-drops"
    // kept in the shared App Group so the share sheet can drop things in too
    static var shared: UserDefaults { UserDefaults(suiteName: "group.com.ginzgroup.papernest") ?? .standard }
    static func add(_ text: String) {
        let d = shared
        var all = d.array(forKey: key) as? [[String: Any]] ?? []
        all.append(["t": text, "at": Date().timeIntervalSince1970 * 1000])
        d.set(all, forKey: key)
    }
    static func take() -> [[String: Any]] {
        var all: [[String: Any]] = []
        for d in [UserDefaults.standard, shared] {
            all += d.array(forKey: key) as? [[String: Any]] ?? []
            d.removeObject(forKey: key)
        }
        return all
    }
}

struct DropIntent: AppIntent {
    static let title: LocalizedStringResource = "Drop into Paper Nest"
    static let description = IntentDescription("Say something and it lands in your Paper Nest Inbox.")
    static let openAppWhenRun: Bool = false

    @Parameter(title: "What", requestValueDialog: IntentDialog("What should I drop in?"))
    var text: String

    func perform() async throws -> some IntentResult & ProvidesDialog {
        DropStore.add(text)
        return .result(dialog: "Dropped in your Inbox.")
    }
}

struct PaperNestShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: DropIntent(),
            phrases: ["Drop into \(.applicationName)", "Add to \(.applicationName)", "\(.applicationName) drop"],
            shortTitle: "Drop",
            systemImageName: "tray.and.arrow.down"
        )
        AppShortcut(
            intent: OpenAddIntent(),
            phrases: ["Open \(.applicationName) to add", "New \(.applicationName) task"],
            shortTitle: "Add",
            systemImageName: "square.and.pencil"
        )
    }
}

// the web page asks for waiting drops each time it opens or comes back
@objc(DropsPlugin)
public class DropsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "DropsPlugin"
    public let jsName = "Drops"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "take", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "snap", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "events", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "fences", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "here", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "geocode", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "live", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "liveEnd", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "index", returnType: CAPPluginReturnPromise)
    ]
    // the next task on the Lock Screen and in the Dynamic Island (started or updated; one at a time)
    @objc func live(_ call: CAPPluginCall) {
        guard ActivityAuthorizationInfo().areActivitiesEnabled else { call.resolve(["ok": false]); return }
        let st = NextTaskAttributes.ContentState(title: call.getString("title") ?? "", square: call.getString("square") ?? "",
                                                  due: Date(timeIntervalSince1970: (call.getDouble("due") ?? 0) / 1000), nid: call.getInt("nid") ?? 0, link: call.getString("link") ?? "papernest://open")
        let content = ActivityContent(state: st, staleDate: st.due.addingTimeInterval(3600))
        Task {
            if let a = Activity<NextTaskAttributes>.activities.first { await a.update(content) }
            else { _ = try? Activity.request(attributes: NextTaskAttributes(), content: content) }
            call.resolve(["ok": true])
        }
    }
    @objc func liveEnd(_ call: CAPPluginCall) {
        Task {
            for a in Activity<NextTaskAttributes>.activities { await a.end(nil, dismissalPolicy: .immediate) }
            call.resolve()
        }
    }
    // iPhone search: every square and open task, so typing its name in Spotlight opens it here
    @objc func index(_ call: CAPPluginCall) {
        let items = (call.getArray("items") as? [[String: Any]]) ?? []
        let list: [CSSearchableItem] = items.prefix(2000).compactMap { x in
            guard let id = x["id"] as? String, let t = x["title"] as? String else { return nil }
            let a = CSSearchableItemAttributeSet(contentType: UTType.text)
            a.title = t
            a.contentDescription = x["path"] as? String
            return CSSearchableItem(uniqueIdentifier: id, domainIdentifier: "pn", attributeSet: a)
        }
        CSSearchableIndex.default().deleteSearchableItems(withDomainIdentifiers: ["pn"]) { _ in
            CSSearchableIndex.default().indexSearchableItems(list) { _ in call.resolve(["count": list.count]) }
        }
    }
    // location reminders: the page sends every task-with-a-place; returns which went off since last time
    @objc func fences(_ call: CAPPluginCall) {
        let list = (call.getArray("list") as? [[String: Any]]) ?? []
        DispatchQueue.main.async {
            PNPlaces.shared.watch(list)
            call.resolve(["fired": PNPlaces.shared.takeFired(), "status": PNPlaces.shared.status])
        }
    }
    @objc func here(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            PNPlaces.shared.here { l in
                guard let l = l else { call.resolve(["ok": false, "status": PNPlaces.shared.status]); return }
                call.resolve(["ok": true, "lat": l.coordinate.latitude, "lng": l.coordinate.longitude])
            }
        }
    }
    @objc func geocode(_ call: CAPPluginCall) {
        let q = call.getString("q") ?? ""
        CLGeocoder().geocodeAddressString(q) { marks, _ in
            let list: [[String: Any]] = (marks ?? []).prefix(5).compactMap { m in
                guard let c = m.location?.coordinate else { return nil }
                let name = [m.name, m.locality].compactMap { $0 }.joined(separator: ", ")
                return ["name": name, "lat": c.latitude, "lng": c.longitude]
            }
            call.resolve(["places": list])
        }
    }
    let store = EKEventStore()
    // calendar events between two times (ms), read-only, for the week strip; asks for calendar access the first time
    @objc func events(_ call: CAPPluginCall) {
        let from = Date(timeIntervalSince1970: (call.getDouble("from") ?? Date().timeIntervalSince1970 * 1000) / 1000)
        let to = Date(timeIntervalSince1970: (call.getDouble("to") ?? (from.timeIntervalSince1970 + 7 * 86400) * 1000) / 1000)
        let ask = call.getBool("ask") ?? false
        let read = { [weak self] in
            guard let self = self else { return }
            let pred = self.store.predicateForEvents(withStart: from, end: to, calendars: nil)
            let list: [[String: Any]] = self.store.events(matching: pred).prefix(200).map { e in
                let c = e.calendar.cgColor.flatMap { UIColor(cgColor: $0) } ?? .gray
                var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
                c.getRed(&r, green: &g, blue: &b, alpha: &a)
                return ["t": e.title ?? "", "s": e.startDate.timeIntervalSince1970 * 1000, "e": e.endDate.timeIntervalSince1970 * 1000,
                        "all": e.isAllDay, "c": String(format: "#%02x%02x%02x", Int(r * 255), Int(g * 255), Int(b * 255)), "cal": e.calendar.title]
            }
            call.resolve(["ok": true, "events": list])
        }
        let status = EKEventStore.authorizationStatus(for: .event)
        if status == .fullAccess { read(); return }
        if status == .notDetermined && ask {
            store.requestFullAccessToEvents { granted, _ in
                if granted { read() } else { call.resolve(["ok": false, "events": []]) }
            }
            return
        }
        call.resolve(["ok": false, "denied": status != .notDetermined, "events": []])
    }
    // waiting drops, plus any widget button tapped since the page last asked (papernest://add)
    @objc func take(_ call: CAPPluginCall) {
        let d = UserDefaults.standard, link = d.string(forKey: "pn-link") ?? ""
        d.removeObject(forKey: "pn-link")
        let g = UserDefaults(suiteName: "group.com.ginzgroup.papernest")
        let done = g?.array(forKey: "pn-done-q") as? [Int] ?? []
        g?.removeObject(forKey: "pn-done-q")
        call.resolve(["drops": DropStore.take(), "link": link, "done": done])
    }
    // the page sends its Next up list and Inbox count; the widgets read it from the shared App Group
    @objc func snap(_ call: CAPPluginCall) {
        UserDefaults(suiteName: "group.com.ginzgroup.papernest")?.set(call.options as? [String: Any] ?? [:], forKey: "pn-snap")
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }
}

class MainViewController: CAPBridgeViewController {
    override func capacitorDidLoad() { bridge?.registerPluginInstance(DropsPlugin()) }
}

// widget taps arrive as papernest://add or papernest://open; the page picks the link up when it next asks for drops
enum PNLink {
    static func spotlight(_ a: NSUserActivity?) {
        guard let a = a, a.activityType == CSSearchableItemActionType, let id = a.userInfo?[CSSearchableItemActivityIdentifier] as? String else { return }
        UserDefaults.standard.set(id, forKey: "pn-link")
    }
    // a Paper Nest web link (https://paper-nest.ginzgroup.workers.dev/#go=Home/Errands) tapped anywhere opens here, not Safari
    static func web(_ a: NSUserActivity?) {
        guard let a = a, a.activityType == NSUserActivityTypeBrowsingWeb, let s = a.webpageURL?.absoluteString,
              let r = s.range(of: "#go=") else { return }
        UserDefaults.standard.set("go/" + String(s[r.upperBound...]), forKey: "pn-link")
    }
    static func handle(_ url: URL?) {
        guard let url = url, url.scheme == "papernest" else { return }
        // keep everything after papernest:// so links like papernest://go/Work/Q1%20plan reach the page
        let rest = url.absoluteString.replacingOccurrences(of: "papernest://", with: "")
        UserDefaults.standard.set(rest.isEmpty ? "open" : rest, forKey: "pn-link")
    }
}
