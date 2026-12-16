import UIKit
import Capacitor
import AppIntents
import WidgetKit

// THE DROP: press the Action Button (or ask Siri), say it, done. The words wait here until Paper Nest next opens,
// then land in the Inbox with suggested squares. The app does not open while you drop.
enum DropStore {
    static let key = "pn-drops"
    static func add(_ text: String) {
        let d = UserDefaults.standard
        var all = d.array(forKey: key) as? [[String: Any]] ?? []
        all.append(["t": text, "at": Date().timeIntervalSince1970 * 1000])
        d.set(all, forKey: key)
    }
    static func take() -> [[String: Any]] {
        let d = UserDefaults.standard
        let all = d.array(forKey: key) as? [[String: Any]] ?? []
        d.removeObject(forKey: key)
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
        CAPPluginMethod(name: "snap", returnType: CAPPluginReturnPromise)
    ]
    // waiting drops, plus any widget button tapped since the page last asked (papernest://add)
    @objc func take(_ call: CAPPluginCall) {
        let d = UserDefaults.standard, link = d.string(forKey: "pn-link") ?? ""
        d.removeObject(forKey: "pn-link")
        call.resolve(["drops": DropStore.take(), "link": link])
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
    static func handle(_ url: URL?) {
        guard let url = url, url.scheme == "papernest" else { return }
        UserDefaults.standard.set(url.host ?? "open", forKey: "pn-link")
    }
}
