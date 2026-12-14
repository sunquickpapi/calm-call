// Calm Call's Siri & Shortcuts actions (App Intents).
// Copied into the iOS app by plugins/withCalmCallIntents.js on every `expo prebuild`.
// Edit this copy (plugins/swift), not the one inside ios/, which is regenerated.

import AppIntents
import Foundation

// MARK: - Shared data (same keys as modules/calm-call-native/ios/CalmCallShared.swift)

enum CalmCallStore {
  static let snapshotKey = "calmcall.snapshot"
  static let pendingKey = "calmcall.pendingURL"
  static let inboxKey = "calmcall.inbox"
  static let pendingNotification = Notification.Name("CalmCallPending")

  struct Person: Decodable {
    let id: String
    let name: String
    let emoji: String
    let everyDays: Int
    /// The last call, as YYYY-MM-DD, or nil if none was logged yet.
    let lastCall: String?
  }

  private struct Snapshot: Decodable {
    let people: [Person]
  }

  /// Your people, as the app last saved them.
  static func people() -> [Person] {
    guard
      let json = UserDefaults.standard.string(forKey: snapshotKey),
      let data = json.data(using: .utf8),
      let snapshot = try? JSONDecoder().decode(Snapshot.self, from: data)
    else { return [] }
    return snapshot.people
  }

  /// Asks the app to act on a Calm Call link (it reads this as soon as it's open).
  static func open(_ url: String) {
    UserDefaults.standard.set(url, forKey: pendingKey)
    NotificationCenter.default.post(name: pendingNotification, object: nil)
  }

  /// Saves something for the app to add next time it opens.
  static func addToInbox(_ item: [String: String]) {
    guard
      let data = try? JSONSerialization.data(withJSONObject: item),
      let text = String(data: data, encoding: .utf8)
    else { return }
    var list = UserDefaults.standard.stringArray(forKey: inboxKey) ?? []
    list.append(text)
    UserDefaults.standard.set(list, forKey: inboxKey)
    NotificationCenter.default.post(name: pendingNotification, object: nil)
  }

  /// Whole days since a YYYY-MM-DD date, on this phone's calendar.
  static func daysSince(_ key: String?) -> Int? {
    guard let key = key else { return nil }
    let parser = DateFormatter()
    parser.locale = Locale(identifier: "en_US_POSIX")
    parser.calendar = Calendar(identifier: .gregorian)
    parser.dateFormat = "yyyy-MM-dd"
    guard let day = parser.date(from: key) else { return nil }
    let calendar = Calendar.current
    return calendar.dateComponents([.day], from: calendar.startOfDay(for: day), to: calendar.startOfDay(for: Date())).day
  }

  /// What Siri says for "Who should I call?"
  static func dueSummary() -> String {
    let all = people()
    if all.isEmpty { return "You haven't added anyone in Calm Call yet." }
    // days until each person is due (0 or less = due now); never called = due now
    let ranked = all.map { person -> (Person, Int, Int?) in
      let days = daysSince(person.lastCall)
      return (person, days.map { person.everyDays - $0 } ?? 0, days)
    }.sorted { $0.1 < $1.1 }

    let due = ranked.filter { $0.1 <= 0 }
    if due.count == 1, let first = due.first {
      let (person, _, days) = first
      if let days = days {
        return "Time to call \(person.name). It's been \(days) \(days == 1 ? "day" : "days")."
      }
      return "Time to call \(person.name). You haven't logged a call with them yet."
    }
    if due.count > 1 {
      let names = due.map { $0.0.name }
      let list = names.dropLast().joined(separator: ", ") + " and " + (names.last ?? "")
      return "\(list) are due for a call."
    }
    let (next, inDays, _) = ranked[0]
    return "No one is due right now. Next is \(next.name), in \(inDays) \(inDays == 1 ? "day" : "days")."
  }
}

// MARK: - People, as Siri sees them

@available(iOS 17.0, *)
struct PersonEntity: AppEntity {
  static var typeDisplayRepresentation: TypeDisplayRepresentation = "Person"
  static var defaultQuery = PersonQuery()

  var id: String
  var name: String
  var emoji: String

  var displayRepresentation: DisplayRepresentation {
    DisplayRepresentation(title: "\(name)", subtitle: "\(emoji)")
  }
}

@available(iOS 17.0, *)
struct PersonQuery: EntityStringQuery {
  func entities(for identifiers: [PersonEntity.ID]) async throws -> [PersonEntity] {
    all().filter { identifiers.contains($0.id) }
  }

  func entities(matching string: String) async throws -> [PersonEntity] {
    let query = string.lowercased()
    return all().filter { $0.name.lowercased().contains(query) }
  }

  func suggestedEntities() async throws -> [PersonEntity] {
    all()
  }

  private func all() -> [PersonEntity] {
    CalmCallStore.people().map { PersonEntity(id: $0.id, name: $0.name, emoji: $0.emoji) }
  }
}

@available(iOS 17.0, *)
private func link(_ action: String, _ person: PersonEntity) -> String {
  let id = person.id.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? person.id
  return "calmcall://\(action)?id=\(id)"
}

// MARK: - Actions

@available(iOS 17.0, *)
struct CallPersonIntent: AppIntent {
  static var title: LocalizedStringResource = "Call Someone"
  static var description = IntentDescription("Calls one of your people (phone or WhatsApp) and logs the call.")
  static var openAppWhenRun: Bool = true

  @Parameter(title: "Person")
  var person: PersonEntity

  static var parameterSummary: some ParameterSummary {
    Summary("Call \(\.$person)")
  }

  @MainActor
  func perform() async throws -> some IntentResult {
    CalmCallStore.open(link("call", person))
    return .result()
  }
}

@available(iOS 17.0, *)
struct LogCallIntent: AppIntent {
  static var title: LocalizedStringResource = "Log a Call"
  static var description = IntentDescription("Saves today's call with someone, then asks how it went.")
  static var openAppWhenRun: Bool = true

  @Parameter(title: "Person")
  var person: PersonEntity

  static var parameterSummary: some ParameterSummary {
    Summary("Log a call with \(\.$person)")
  }

  @MainActor
  func perform() async throws -> some IntentResult {
    CalmCallStore.open(link("log", person))
    return .result()
  }
}

@available(iOS 17.0, *)
struct WhoIsDueIntent: AppIntent {
  static var title: LocalizedStringResource = "Who Should I Call?"
  static var description = IntentDescription("Tells you who is due for a call, without opening the app.")

  func perform() async throws -> some IntentResult & ProvidesDialog & ReturnsValue<String> {
    let summary = CalmCallStore.dueSummary()
    return .result(value: summary, dialog: "\(summary)")
  }
}

@available(iOS 17.0, *)
struct AddTopicIntent: AppIntent {
  static var title: LocalizedStringResource = "Add Something to Tell"
  static var description = IntentDescription("Saves news to share, or a question to ask, on your next call.")

  @Parameter(title: "What", requestValueDialog: "What do you want to tell them?")
  var text: String

  @Parameter(title: "Person", requestValueDialog: "Who is it for?")
  var person: PersonEntity

  static var parameterSummary: some ParameterSummary {
    Summary("Tell \(\.$person): \(\.$text)")
  }

  func perform() async throws -> some IntentResult & ProvidesDialog {
    CalmCallStore.addToInbox(["kind": "topic", "text": text, "personId": person.id])
    return .result(dialog: "Saved. It'll be on \(person.name)'s page before you call.")
  }
}

// MARK: - Siri phrases (work as soon as the app is installed, no setup)

@available(iOS 17.0, *)
struct CalmCallShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: WhoIsDueIntent(),
      phrases: [
        "Who should I call in \(.applicationName)",
        "Who's due in \(.applicationName)",
      ],
      shortTitle: "Who's Due",
      systemImageName: "person.2"
    )
    AppShortcut(
      intent: CallPersonIntent(),
      phrases: [
        "Call \(\.$person) with \(.applicationName)",
        "Call someone with \(.applicationName)",
      ],
      shortTitle: "Call",
      systemImageName: "phone"
    )
    AppShortcut(
      intent: LogCallIntent(),
      phrases: [
        "Log a call with \(\.$person) in \(.applicationName)",
        "Log a call in \(.applicationName)",
      ],
      shortTitle: "Log a Call",
      systemImageName: "checkmark.circle"
    )
    AppShortcut(
      intent: AddTopicIntent(),
      phrases: [
        "Add something to tell in \(.applicationName)",
        "Remember to tell \(\.$person) something in \(.applicationName)",
      ],
      shortTitle: "Something to Tell",
      systemImageName: "text.bubble"
    )
  }
}

/// Called by the native module whenever your people change, so Siri learns new names.
@objc(CalmCallSiriPhrases)
final class CalmCallSiriPhrases: NSObject {
  @objc static func refresh() {
    if #available(iOS 17.0, *) {
      CalmCallShortcuts.updateAppShortcutParameters()
    }
  }
}
