'use strict';

const {
  notifyProductStateChange,
} = require('../../../services/notify-product-state-change');

const {
  notifyOrderCreated,
} = require('../../../services/notify-order-created');

module.exports = {
  lifecycles: {
    async beforeUpdate(params, data) {
      const original = await strapi.services['prefacture-product'].findOne(
        params,
      );

      if (original?.state !== data.state) {
        notifyProductStateChange(original, data);
      }
    },
    async afterUpdate(params) {
      if (!params.shopOrder) {
        const shop = await strapi.services.shop.findOne(
          {
            id: params.product.shop,
          },
          [],
        );
        if (shop.name !== 'Conceptos') {
          await strapi.services['shop-order'].create({
            product: params.id,
            shop: params.product.shop,
            state: 'pending',
          });
          notifyOrderCreated(params.product.code, params.count, shop.user);
        }
      }
    },
    async afterCreate(params) {
      const shop = await strapi.services.shop.findOne(
        {
          id: params.product.shop,
        },
        [],
      );
      if (shop.name !== 'Conceptos') {
        await strapi.services['shop-order'].create({
          product: params.id,
          shop: params.product.shop,
          state: 'pending',
        });
        notifyOrderCreated(params.product.code, params.count, shop.user);
      }
    },
  },
};
