'use strict';

const { getCurrentDate } = require('../../../services/get-current-date');

const calculateBuyOrderFinalData = ({ products }) => {
  let finalWeight = 0;
  let finalPrice = 0;

  products.forEach(({ product: { price, weight }, count }) => {
    finalWeight += weight * count;
    finalPrice += price * count;
  });

  return {
    weight: finalWeight,
    finalPrice,
  };
};

module.exports = {
  find: async (ctx) => {
    const buyOrders = await strapi.services['buy-order'].find({}, [
      'products.product.mainImage',
    ]);

    return ctx.send(buyOrders);
  },
  create: async (ctx) => {
    const buyOrder = ctx.request.body;

    const { finalPrice, weight } = calculateBuyOrderFinalData(buyOrder);

    const products = await strapi.services['buy-order'].createBuyOrderProducts(
      buyOrder.products,
    );

    const createdBuyOrder = await strapi.services['buy-order'].create({
      ...buyOrder,
      products,
      creationDate: getCurrentDate(),
      state: 'NoState',
      weight,
      finalPrice,
    });

    return ctx.send(createdBuyOrder);
  },
  accept: async (ctx) => {
    const { id } = ctx.params;
    const user = ctx.state.user;

    const updatedBuyOrder = await strapi.services['buy-order'].update(
      { id },
      {
        user,
        acceptDate: getCurrentDate(),
        state: 'Accepted',
      },
    );

    return ctx.send(updatedBuyOrder);
  },
};
