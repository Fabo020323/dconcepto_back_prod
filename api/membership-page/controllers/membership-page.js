'use strict';

module.exports = {
  find: async (ctx) => {
    return ctx.send(await strapi.services['membership-page'].find());
  },
};