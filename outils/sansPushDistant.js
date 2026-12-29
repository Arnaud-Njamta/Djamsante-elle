// Les rappels sont créés sur le téléphone : l'autorisation Apple pour les notifications venues d'un serveur est inutile.
const { withEntitlementsPlist } = require('expo/config-plugins');

module.exports = (config) =>
  withEntitlementsPlist(config, (c) => {
    delete c.modResults['aps-environment'];
    return c;
  });
