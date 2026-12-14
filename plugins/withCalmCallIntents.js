// Adds Calm Call's Siri & Shortcuts actions (plugins/swift/CalmCallIntents.swift) to the iOS app.
// App Intents have to live in the app itself (not in a library) for Siri to find the phrases,
// so this copies the file into ios/<App>/ and adds it to the Xcode project on every prebuild.
const fs = require('fs');
const path = require('path');
const { IOSConfig, withDangerousMod, withXcodeProject } = require('expo/config-plugins');

const FILE = 'CalmCallIntents.swift';

module.exports = function withCalmCallIntents(config) {
  config = withXcodeProject(config, (cfg) => {
    const filepath = `${cfg.modRequest.projectName}/${FILE}`;
    if (!cfg.modResults.hasFile(filepath)) {
      IOSConfig.XcodeUtils.addBuildSourceFileToGroup({
        filepath,
        groupName: cfg.modRequest.projectName,
        project: cfg.modResults,
      });
    }
    return cfg;
  });

  config = withDangerousMod(config, [
    'ios',
    async (cfg) => {
      const from = path.join(cfg.modRequest.projectRoot, 'plugins', 'swift', FILE);
      const to = path.join(cfg.modRequest.platformProjectRoot, cfg.modRequest.projectName, FILE);
      fs.copyFileSync(from, to);
      return cfg;
    },
  ]);

  return config;
};
