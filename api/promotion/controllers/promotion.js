'use strict';

module.exports = {
  find: async (ctx) => {
    let promotions;
    if (ctx.query._q) {
      promotions = await strapi.services.promotion.search({ ...ctx.query }, [
        'imageMobile',
        'imageDesktop',
      ]);
    } else {
      promotions = await strapi.services.promotion.find({ ...ctx.query }, [
        'imageMobile',
        'imageDesktop',
      ]);
    }
    return ctx.send(promotions);
  },
};
