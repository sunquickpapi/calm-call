import Foundation

/// Hand-off point between Home Screen quick actions and the app's JavaScript.
enum CalmCallShared {
  /// One action waiting for the app to act on, as a link like calmcall://call?id=abc
  static let pendingKey = "calmcall.pendingURL"
  /// Posted whenever something is waiting, so a running app picks it up straight away.
  static let pendingNotification = Notification.Name("CalmCallPending")

  static func setPending(_ url: String) {
    UserDefaults.standard.set(url, forKey: pendingKey)
    NotificationCenter.default.post(name: pendingNotification, object: nil)
  }
}
