import ExpoModulesCore
import UIKit

struct QuickActionItem: Record {
  @Field var type: String = ""
  @Field var title: String = ""
  @Field var subtitle: String? = nil
  /// An SF Symbol name, e.g. "phone.fill"
  @Field var symbol: String? = nil
  /// The Calm Call link to act on when it's chosen
  @Field var url: String = ""
}

public class CalmCallNativeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("CalmCallNative")

    Events("onPending")

    /// The waiting action (a calmcall:// link), cleared once read.
    Function("takePending") { () -> String? in
      let defaults = UserDefaults.standard
      let url = defaults.string(forKey: CalmCallShared.pendingKey)
      defaults.removeObject(forKey: CalmCallShared.pendingKey)
      return url
    }

    /// The menu you get when you long-press the app icon (iOS shows up to 4).
    AsyncFunction("setQuickActions") { (items: [QuickActionItem]) in
      UIApplication.shared.shortcutItems = items.map { item in
        UIApplicationShortcutItem(
          type: item.type,
          localizedTitle: item.title,
          localizedSubtitle: item.subtitle,
          icon: item.symbol.map { UIApplicationShortcutIcon(systemImageName: $0) },
          userInfo: ["url": item.url as NSString]
        )
      }
    }.runOnQueue(.main)

    OnStartObserving("onPending") {
      NotificationCenter.default.addObserver(
        self,
        selector: #selector(self.handlePending),
        name: CalmCallShared.pendingNotification,
        object: nil
      )
    }

    OnStopObserving("onPending") {
      NotificationCenter.default.removeObserver(self, name: CalmCallShared.pendingNotification, object: nil)
    }
  }

  @objc func handlePending(_ notification: Notification) {
    sendEvent("onPending", [:])
  }
}
