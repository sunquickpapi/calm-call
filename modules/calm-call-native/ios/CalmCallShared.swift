import Foundation

/// Hand-off points between Siri / Shortcuts / quick actions and the app's JavaScript.
/// The same keys are used by CalmCallIntents.swift in the app target (keep them in sync).
enum CalmCallShared {
  /// A JSON copy of your people, written by the app so Siri can answer without opening it.
  static let snapshotKey = "calmcall.snapshot"
  /// One action waiting for the app to act on, as a link like calmcall://call?id=abc
  static let pendingKey = "calmcall.pendingURL"
  /// Things saved by Siri while the app was closed (JSON strings), picked up on next open.
  static let inboxKey = "calmcall.inbox"
  /// Posted whenever something is waiting, so a running app picks it up straight away.
  static let pendingNotification = Notification.Name("CalmCallPending")

  static func setPending(_ url: String) {
    UserDefaults.standard.set(url, forKey: pendingKey)
    NotificationCenter.default.post(name: pendingNotification, object: nil)
  }
}
