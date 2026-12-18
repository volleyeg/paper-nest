import AppIntents
import Foundation

// Opens Paper Nest straight to the add box. Built into both the app and the widget so Control Center,
// the Lock Screen and the Action Button can all run it.
struct OpenAddIntent: AppIntent {
    static let title: LocalizedStringResource = "Add to Paper Nest"
    static let description = IntentDescription("Opens Paper Nest ready to type a new task.")
    static let openAppWhenRun: Bool = true

    @MainActor
    func perform() async throws -> some IntentResult {
        UserDefaults.standard.set("add", forKey: "pn-link")
        return .result()
    }
}

import WidgetKit
import ActivityKit

// Tick a task off right on the widget. The widget can't reach the page's data, so the tap is queued in the shared
// App Group and removed from the widget at once; the app marks it done the next time it opens.
struct CompleteTaskIntent: AppIntent {
    static let title: LocalizedStringResource = "Finish a Paper Nest task"
    static let isDiscoverable: Bool = false
    @Parameter(title: "Task") var nid: Int
    init() {}
    init(nid: Int) { self.nid = nid }

    func perform() async throws -> some IntentResult {
        let d = UserDefaults(suiteName: "group.com.ginzgroup.papernest")
        var q = d?.array(forKey: "pn-done-q") as? [Int] ?? []
        if !q.contains(nid) { q.append(nid) }
        d?.set(q, forKey: "pn-done-q")
        if var snap = d?.dictionary(forKey: "pn-snap"), var next = snap["next"] as? [[String: Any]] {
            next.removeAll { ($0["nid"] as? Int) == nid }
            snap["next"] = next
            d?.set(snap, forKey: "pn-snap")
        }
        WidgetCenter.shared.reloadAllTimelines()
        return .result()
    }
}

// The next task, live on the Lock Screen and in the Dynamic Island while it is close.
struct NextTaskAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        var title: String
        var square: String
        var due: Date
        var nid: Int
        var link: String = "papernest://open"
    }
}
