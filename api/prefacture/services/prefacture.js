'use strict';

const {
  calculateProductPrice,
} = require('../../../services/calculate-offer-price');

module.exports = {
  getPrefactureProducts: async (products) => {
    const prefactureProducts = [];
    for (let i = 0; i < products.length; i++) {
      const product = products[i];
      const persistedProduct = await strapi.services.product.findOne(
        {
          id: product.product.id,
        },
        ['offers'],
      );
      prefactureProducts.push({
        count: product.count,
        deliveryType: product.deliveryType,
        price: calculateProductPrice(persistedProduct),
        product: persistedProduct,
      });
    }
    return prefactureProducts;
  },
  getPrefactureCards: async (cards) => {
    const prefactureCards = [];
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      const persistedCard = await strapi.services['gift-card'].findOne({
        id: cards[i].card.id,
      });
      prefactureCards.push({
        count: card.count,
        card: persistedCard,
      });
    }
    return prefactureCards;
  },
  createPrefactureProducts: async (products) => {
    const prefactureProducts = [];
    for (let i = 0; i < products.length; i++) {
      const product = products[i];
      const prefactureProduct = await strapi.services[
        'prefacture-product'
      ].create({
        count: product.count,
        price: product.price,
        product: product.product.id,
        state: 'confirmationRequired',
      });
      prefactureProducts.push(prefactureProduct);
    }
    return prefactureProducts;
  },
  createPrefactureCards: async (cards) => {
    const prefactureCards = [];
    for (let i = 0; i < cards.length; i++) {
      const product = cards[i];
      const prefactureCard = await strapi.services['prefacture-card'].create({
        count: product.count,
        card: product.card.id,
      });
      prefactureCards.push(prefactureCard);
    }
    return prefactureCards;
  },
};
