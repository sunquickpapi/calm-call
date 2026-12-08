// Calm Call only uses local (on-phone) reminders, never push notifications.
// expo-notifications adds the Push Notifications entitlement (aps-environment) anyway,
// and a free Apple ID ("Personal Team") in Xcode can't sign an app that has it.
// This removes it, so the app builds and installs with a free account.
const { withEntitlementsPlist } = require('expo/config-plugins');

module.exports = function withoutPushEntitlement(config) {
  return withEntitlementsPlist(config, (cfg) => {
    delete cfg.modResults['aps-environment'];
    return cfg;
  });
};
