// Calm Call's widget: quick buttons that open the app with a calmcall:// link.
// It shows no names or numbers (it can't read the app's data without a paid Apple account),
// so it never goes out of date. Edit this file here (targets/widget), not inside ios/.

import SwiftUI
import WidgetKit

private let callNext = URL(string: "calmcall://next")!
private let theyCalled = URL(string: "calmcall://incoming")!

struct CalmCallEntry: TimelineEntry {
  let date: Date
}

/// Nothing changes over time, so there's one entry and it never refreshes.
struct CalmCallProvider: TimelineProvider {
  func placeholder(in context: Context) -> CalmCallEntry { CalmCallEntry(date: .now) }

  func getSnapshot(in context: Context, completion: @escaping (CalmCallEntry) -> Void) {
    completion(CalmCallEntry(date: .now))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<CalmCallEntry>) -> Void) {
    completion(Timeline(entries: [CalmCallEntry(date: .now)], policy: .never))
  }
}

struct CalmCallWidgetView: View {
  @Environment(\.widgetFamily) private var family

  var body: some View {
    switch family {
    case .accessoryCircular:
      ZStack {
        AccessoryWidgetBackground()
        Image(systemName: "phone.fill")
          .font(.system(size: 22, weight: .semibold))
          .widgetAccentable()
      }
      .containerBackground(.clear, for: .widget)
      .widgetURL(callNext)
      .accessibilityLabel("Call who's due")

    case .accessoryRectangular:
      VStack(alignment: .leading, spacing: 2) {
        Label("Calm Call", systemImage: "phone.fill")
          .font(.headline)
          .widgetAccentable()
        Text("Call who's due")
          .font(.caption)
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      .containerBackground(.clear, for: .widget)
      .widgetURL(callNext)

    case .systemMedium:
      HStack(spacing: 10) {
        Link(destination: callNext) {
          ButtonTile(title: "Call who's due", symbol: "phone.fill", filled: true)
        }
        Link(destination: theyCalled) {
          ButtonTile(title: "They called me", symbol: "phone.arrow.down.left", filled: false)
        }
      }
      .containerBackground(Color("$widgetBackground"), for: .widget)

    default: // systemSmall
      VStack(alignment: .leading, spacing: 0) {
        Text("Calm Call")
          .font(.caption.weight(.semibold))
          .foregroundStyle(.white.opacity(0.85))
        Spacer(minLength: 0)
        Image(systemName: "phone.fill")
          .font(.system(size: 30, weight: .semibold))
          .foregroundStyle(.white)
        Text("Call who's due")
          .font(.headline)
          .foregroundStyle(.white)
          .padding(.top, 6)
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
      .containerBackground(Color("$accent"), for: .widget)
      .widgetURL(callNext)
    }
  }
}

/// One rounded button for the medium widget.
private struct ButtonTile: View {
  let title: String
  let symbol: String
  let filled: Bool

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      Image(systemName: symbol)
        .font(.system(size: 24, weight: .semibold))
        .foregroundStyle(filled ? Color.white : Color("$accent"))
      Spacer(minLength: 0)
      Text(title)
        .font(.headline)
        .foregroundStyle(filled ? Color.white : Color.primary)
        .lineLimit(2)
    }
    .padding(12)
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    .background(
      RoundedRectangle(cornerRadius: 16, style: .continuous)
        .fill(filled ? Color("$accent") : Color("$accent").opacity(0.14))
    )
  }
}

struct CalmCallWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "CalmCallWidget", provider: CalmCallProvider()) { _ in
      CalmCallWidgetView()
    }
    .configurationDisplayName("Calm Call")
    .description("Call whoever is due, or log a call they made to you.")
    .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular])
  }
}

@main
struct CalmCallWidgets: WidgetBundle {
  var body: some Widget {
    CalmCallWidget()
  }
}
