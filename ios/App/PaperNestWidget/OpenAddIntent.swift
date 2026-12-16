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
