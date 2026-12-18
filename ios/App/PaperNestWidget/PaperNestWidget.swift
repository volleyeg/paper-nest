import WidgetKit
import SwiftUI
import AppIntents

// Paper Nest widgets: Next up and the Inbox count, on the Home Screen and the Lock Screen.
// The app writes a small snapshot into the shared App Group each time its numbers change.
let PN_GROUP = "group.com.ginzgroup.papernest"

struct PNTask { let title: String; let square: String; let due: Date; let color: Color; var nid: Int = 0 }
struct PNSnap {
    var inbox = 0, late = 0, today = 0
    var line = "All clear for today"
    var next: [PNTask] = []
    static func read() -> PNSnap {
        var s = PNSnap()
        guard let d = UserDefaults(suiteName: PN_GROUP)?.dictionary(forKey: "pn-snap") else { return s }
        s.inbox = d["inbox"] as? Int ?? 0
        s.late = d["late"] as? Int ?? 0
        s.today = d["today"] as? Int ?? 0
        s.line = d["line"] as? String ?? s.line
        s.next = (d["next"] as? [[String: Any]] ?? []).compactMap { x in
            guard let t = x["t"] as? String, let ms = x["at"] as? Double else { return nil }
            return PNTask(title: t, square: x["sq"] as? String ?? "", due: Date(timeIntervalSince1970: ms / 1000), color: Color(hex: x["c"] as? String ?? "#c8714f"), nid: (x["nid"] as? NSNumber)?.intValue ?? 0)
        }
        return s
    }
}

extension Color {
    init(hex: String) {
        var v: UInt64 = 0
        Scanner(string: hex.replacingOccurrences(of: "#", with: "")).scanHexInt64(&v)
        self.init(red: Double((v >> 16) & 0xff) / 255, green: Double((v >> 8) & 0xff) / 255, blue: Double(v & 0xff) / 255)
    }
    static let pnPaper = Color(red: 0.95, green: 0.92, blue: 0.88)
    static let pnInk = Color(red: 0.16, green: 0.12, blue: 0.10)
    static let pnMut = Color(red: 0.48, green: 0.42, blue: 0.38)
    static let pnAccent = Color(red: 0.78, green: 0.44, blue: 0.31)
}

struct PNEntry: TimelineEntry { let date: Date; let snap: PNSnap }

struct PNProvider: TimelineProvider {
    func placeholder(in context: Context) -> PNEntry {
        var s = PNSnap(); s.inbox = 2; s.today = 3
        s.next = [PNTask(title: "Review design mockups", square: "Work", due: Date().addingTimeInterval(3600), color: .pnAccent)]
        return PNEntry(date: Date(), snap: s)
    }
    func getSnapshot(in context: Context, completion: @escaping (PNEntry) -> Void) {
        completion(context.isPreview ? placeholder(in: context) : PNEntry(date: Date(), snap: PNSnap.read()))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<PNEntry>) -> Void) {
        let s = PNSnap.read()
        // redraw when the next task becomes late, otherwise every 30 minutes
        var next = Date().addingTimeInterval(1800)
        if let d = s.next.first?.due, d > Date(), d < next { next = d.addingTimeInterval(5) }
        completion(Timeline(entries: [PNEntry(date: Date(), snap: s)], policy: .after(next)))
    }
}

func whenText(_ d: Date) -> String {
    let cal = Calendar.current, t = d.formatted(date: .omitted, time: .shortened)
    if d < Date() { return cal.isDateInToday(d) ? "Late · \(t)" : "Late" }
    if cal.isDateInToday(d) { return t }
    if cal.isDateInTomorrow(d) { return "Tmrw \(t)" }
    return d.formatted(.dateTime.month(.abbreviated).day())
}

struct InboxPill: View {
    let n: Int
    var body: some View {
        HStack(spacing: 5) {
            Image(systemName: "tray").font(.system(size: 12, weight: .semibold))
            Text(n == 0 ? "Inbox" : "Inbox \(n)").font(.system(size: 13, weight: .semibold))
        }
        .foregroundStyle(Color.pnInk)
        .padding(.horizontal, 10).padding(.vertical, 6)
        .background(Capsule().fill(Color.white.opacity(0.75)))
    }
}

struct AddButton: View {
    var body: some View {
        Link(destination: URL(string: "papernest://add")!) {
            Image(systemName: "plus").font(.system(size: 18, weight: .semibold)).foregroundStyle(.white)
                .frame(width: 34, height: 34).background(Circle().fill(Color.pnAccent))
        }
    }
}

struct TaskRow: View {
    let t: PNTask
    var body: some View {
        HStack(spacing: 8) {
            TickButton(t: t)
            RoundedRectangle(cornerRadius: 3).fill(t.color).frame(width: 4, height: 28)
            VStack(alignment: .leading, spacing: 1) {
                Text(t.title).font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.pnInk).lineLimit(1)
                Text(t.square.isEmpty ? whenText(t.due) : "\(whenText(t.due)) · \(t.square)").font(.system(size: 11)).foregroundStyle(t.due < Date() ? Color.pnAccent : Color.pnMut).lineLimit(1)
            }
        }
    }
}

struct TickButton: View {
    let t: PNTask
    var body: some View {
        if t.nid > 0 {
            Button(intent: CompleteTaskIntent(nid: t.nid)) {
                Image(systemName: "circle").font(.system(size: 18, weight: .medium)).foregroundStyle(t.color)
            }.buttonStyle(.plain)
        }
    }
}

struct SmallView: View {
    let s: PNSnap
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("NEXT UP").font(.system(size: 10, weight: .bold)).tracking(1).foregroundStyle(Color.pnMut)
            if let t = s.next.first {
                HStack(alignment: .top, spacing: 6) { TickButton(t: t); Text(t.title).font(.system(size: 16, weight: .semibold, design: .serif)).foregroundStyle(Color.pnInk).lineLimit(3) }
                Text(whenText(t.due)).font(.system(size: 12, weight: .semibold)).foregroundStyle(t.due < Date() ? Color.pnAccent : Color.pnMut)
            } else {
                Text("Nothing due").font(.system(size: 16, weight: .semibold, design: .serif)).foregroundStyle(Color.pnInk)
            }
            Spacer(minLength: 0)
            HStack { InboxPill(n: s.inbox); Spacer(minLength: 0); AddButton() }
        }
    }
}

struct MediumView: View {
    let s: PNSnap
    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            VStack(alignment: .leading, spacing: 8) {
                Text("NEXT UP").font(.system(size: 10, weight: .bold)).tracking(1).foregroundStyle(Color.pnMut)
                if s.next.isEmpty {
                    Text("Nothing due").font(.system(size: 16, weight: .semibold, design: .serif)).foregroundStyle(Color.pnInk)
                } else {
                    ForEach(Array(s.next.prefix(3).enumerated()), id: \.offset) { _, t in TaskRow(t: t) }
                }
                Spacer(minLength: 0)
                Text(s.line).font(.system(size: 11)).foregroundStyle(Color.pnMut).lineLimit(1)
            }
            Spacer(minLength: 0)
            VStack(alignment: .trailing) { AddButton(); Spacer(minLength: 0); InboxPill(n: s.inbox) }
        }
    }
}

struct PNWidgetView: View {
    @Environment(\.widgetFamily) var family
    let entry: PNEntry
    var body: some View {
        let s = entry.snap
        switch family {
        case .accessoryCircular:
            ZStack { AccessoryWidgetBackground(); VStack(spacing: 0) { Image(systemName: "tray").font(.system(size: 12)); Text("\(s.inbox)").font(.system(size: 18, weight: .bold)) } }
        case .accessoryInline:
            Text(s.next.first.map { "\($0.title) · \(whenText($0.due))" } ?? "Paper Nest: nothing due")
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 1) {
                Text("Next up").font(.system(size: 11, weight: .semibold)).opacity(0.7)
                Text(s.next.first?.title ?? "Nothing due").font(.system(size: 14, weight: .semibold)).lineLimit(1)
                Text(s.next.first.map { whenText($0.due) } ?? "Inbox \(s.inbox)").font(.system(size: 12)).opacity(0.8)
            }
        case .systemMedium, .systemLarge:
            MediumView(s: s)
        default:
            SmallView(s: s)
        }
    }
}

struct PaperNestWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "PaperNestNext", provider: PNProvider()) { entry in
            PNWidgetView(entry: entry)
                .containerBackground(for: .widget) { Color.pnPaper }
                .widgetURL(URL(string: "papernest://open"))
        }
        .configurationDisplayName("Next up")
        .description("Your next task, the Inbox count and a quick add button.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryCircular, .accessoryInline])
    }
}

// Control Center and Lock Screen button: one tap opens Paper Nest ready to add (iOS 18 and later)
@available(iOS 18.0, *)
struct AddControl: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "PaperNestAdd") {
            ControlWidgetButton(action: OpenAddIntent()) {
                Label("Add to Paper Nest", systemImage: "square.and.pencil")
            }
        }
        .displayName("Add to Paper Nest")
        .description("Opens Paper Nest ready to type a new task.")
    }
}

struct NextTaskLive: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: NextTaskAttributes.self) { ctx in
            HStack(spacing: 12) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("NEXT UP").font(.system(size: 10, weight: .bold)).tracking(1).foregroundStyle(Color.pnMut)
                    Text(ctx.state.title).font(.system(size: 17, weight: .semibold, design: .serif)).foregroundStyle(Color.pnInk).lineLimit(1)
                    Text(ctx.state.square).font(.system(size: 12)).foregroundStyle(Color.pnMut).lineLimit(1)
                }
                Spacer(minLength: 0)
                if ctx.state.due > Date() {
                    Text(timerInterval: Date()...ctx.state.due, countsDown: true).monospacedDigit().font(.system(size: 22, weight: .semibold)).foregroundStyle(Color.pnAccent).frame(width: 90, alignment: .trailing)
                } else {
                    Text("Now").font(.system(size: 22, weight: .semibold)).foregroundStyle(Color.pnAccent)
                }
            }
            .padding(16)
            .activityBackgroundTint(Color.pnPaper)
            .activitySystemActionForegroundColor(Color.pnInk)
            .widgetURL(URL(string: ctx.state.link))
        } dynamicIsland: { ctx in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { Image(systemName: "checklist").foregroundStyle(Color.pnAccent) }
                DynamicIslandExpandedRegion(.trailing) { Text(ctx.state.due, style: .timer).monospacedDigit().frame(width: 64) }
                DynamicIslandExpandedRegion(.bottom) { Text(ctx.state.title).font(.system(size: 15, weight: .semibold)).lineLimit(1) }
            } compactLeading: {
                Image(systemName: "checklist").foregroundStyle(Color.pnAccent)
            } compactTrailing: {
                Text(ctx.state.due, style: .timer).monospacedDigit().frame(width: 44)
            } minimal: {
                Image(systemName: "checklist").foregroundStyle(Color.pnAccent)
            }
            .widgetURL(URL(string: ctx.state.link))
        }
    }
}

@main
struct PaperNestWidgets: WidgetBundle {
    var body: some Widget {
        PaperNestWidget()
        NextTaskLive()
        if #available(iOS 18.0, *) { AddControl() }
    }
}
