/**
 * Calm Call's Home Screen and Lock Screen widget: buttons only ("Call who's due", "They called me").
 * It reads none of the app's data, so it needs no App Group and works with a free Apple ID.
 * Built by @bacons/apple-targets on `npx expo prebuild`.
 * @type {import('@bacons/apple-targets/app.plugin').Config}
 */
module.exports = {
  type: 'widget',
  name: 'CalmCallWidget',
  displayName: 'Calm Call',
  bundleIdentifier: '.widget',
  deploymentTarget: '17.0',
  colors: {
    $accent: { color: '#2F8F5B', darkColor: '#4CC17E' },
    $widgetBackground: { color: '#FFFFFF', darkColor: '#1C1C1E' },
  },
  frameworks: ['SwiftUI', 'WidgetKit'],
};
