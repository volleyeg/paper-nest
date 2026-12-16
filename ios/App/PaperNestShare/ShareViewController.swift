import UIKit
import Social
import UniformTypeIdentifiers

// Share to Paper Nest: whatever you share (words, a link, or both) lands in the Inbox as a drop.
// Type @Work, "tomorrow 9am" and so on in the box and it files itself, just like the Drop button.
class ShareViewController: SLComposeServiceViewController {
    override func viewDidLoad() {
        super.viewDidLoad()
        title = "Paper Nest"
        placeholder = "Add a note, @square or a time"
    }

    override func isContentValid() -> Bool { true }

    override func didSelectPost() {
        let typed = (contentText ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let providers = (extensionContext?.inputItems as? [NSExtensionItem] ?? []).flatMap { $0.attachments ?? [] }
        let group = DispatchGroup()
        var link: String?
        var shared: String?
        for p in providers {
            if p.hasItemConformingToTypeIdentifier(UTType.url.identifier) {
                group.enter()
                p.loadItem(forTypeIdentifier: UTType.url.identifier, options: nil) { item, _ in
                    if let u = item as? URL { link = u.absoluteString } else if let d = item as? Data { link = URL(dataRepresentation: d, relativeTo: nil)?.absoluteString }
                    group.leave()
                }
            } else if p.hasItemConformingToTypeIdentifier(UTType.plainText.identifier) {
                group.enter()
                p.loadItem(forTypeIdentifier: UTType.plainText.identifier, options: nil) { item, _ in
                    shared = item as? String
                    group.leave()
                }
            }
        }
        group.notify(queue: .main) {
            var text = typed
            if let s = shared, !s.isEmpty, !text.contains(s) { text = text.isEmpty ? s : "\(text) \(s)" }
            if let l = link, !text.contains(l) { text = text.isEmpty ? l : "\(text) \(l)" }
            if !text.isEmpty {
                let d = UserDefaults(suiteName: "group.com.ginzgroup.papernest")
                var all = d?.array(forKey: "pn-drops") as? [[String: Any]] ?? []
                all.append(["t": text, "at": Date().timeIntervalSince1970 * 1000])
                d?.set(all, forKey: "pn-drops")
            }
            self.extensionContext?.completeRequest(returningItems: [], completionHandler: nil)
        }
    }

    override func configurationItems() -> [Any]! { [] }
}
