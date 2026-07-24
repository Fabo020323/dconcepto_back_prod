"use strict";

const { applyCalculateProductsPrice } = require('../../../services/new-calculate-product-price');

module.exports = {
  find: async (ctx) => {
    let buildingWorks;
    if (ctx.query._q) {
      buildingWorks = await strapi.services["building-works"].search(
        { ...ctx.query },
        ["mainImage", "images"]
      );
    } else {
      buildingWorks = await strapi.services["building-works"].find(
        { ...ctx.query },
        ["mainImage", "images"]
      );
    }

    return ctx.send(
      buildingWorks.map((buildingWork) => ({
        ...buildingWork,
        mainImage: {
          url: buildingWork.mainImage.url,
        },
        images: buildingWork.images.map((i) => ({ url: i.url })),
      }))
    );
  },
  findBySlug: async (ctx) => {
    const { slug } = ctx.params;

    const entity = await strapi.services["building-works"].findOne(
      {
        slug,
      },
      [
        "mainImage",
        "images",
        "products.mainImage",
        "products.similars.mainImage",
      ]
    );

    if (entity?.products?.length) {
      await applyCalculateProductsPrice(entity.products, ctx);
    }

    return ctx.send(entity);
  },
};
