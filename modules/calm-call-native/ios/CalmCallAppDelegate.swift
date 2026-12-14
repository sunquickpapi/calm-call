import ExpoModulesCore
import UIKit

/// Receives Home Screen quick actions (long-press on the app icon).
/// Expo forwards these from the scene delegate, including when the action launches the app.
public class CalmCallAppDelegate: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    performActionFor shortcutItem: UIApplicationShortcutItem,
    completionHandler: @escaping (Bool) -> Void
  ) {
    if let url = shortcutItem.userInfo?["url"] as? String {
      CalmCallShared.setPending(url)
      completionHandler(true)
    } else {
      completionHandler(false)
    }
  }
}
