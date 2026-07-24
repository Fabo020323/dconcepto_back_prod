'use strict';

const { getCurrentDate } = require('../../../services/get-current-date');

module.exports = {
  create: async (ctx) => {
    const {
      products,
      cards,
      commercial,
      request,
      membershipDiscount,
      bagsExtra,
      logisticExtra,
      securityExtra,
      transportExtra,
      taxesExtra,
      subtotal,
      finalPrice,
    } = ctx.request.body;

    const prefactureProducts =
      await strapi.services.prefacture.getPrefactureProducts(products);

    const prefactureCards = await strapi.services.prefacture.getPrefactureCards(
      cards,
    );

    const createdPrefactureProducts =
      await strapi.services.prefacture.createPrefactureProducts(
        prefactureProducts,
      );

    const createdPrefactureCards =
      await strapi.services.prefacture.createPrefactureCards(prefactureCards);

    const prefacture = await strapi.services.prefacture.create({
      date: getCurrentDate(),
      products: createdPrefactureProducts,
      cards: createdPrefactureCards,
      commercial,
      request: request.id,
      factures: [],
      membershipDiscount: membershipDiscount || 0,
      bagsExtra: bagsExtra || 0,
      logisticExtra: logisticExtra || 0,
      securityExtra: securityExtra || 0,
      transportExtra: transportExtra || 0,
      taxesExtra: taxesExtra || 0,
      subtotal: subtotal || 0,
      finalPrice: finalPrice || 0,
    });

    return ctx.send(prefacture);
  },
};
