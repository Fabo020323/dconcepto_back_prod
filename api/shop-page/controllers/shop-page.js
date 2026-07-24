'use strict';

module.exports = {
  find: async (ctx) => {
    return ctx.send(await strapi.services['shop-page'].find());
  },
};
