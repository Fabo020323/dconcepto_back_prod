'use strict';

module.exports = {
  findBySlug: async (ctx) => {
    const { slug } = ctx.params;

    return ctx.send(await strapi.services.service.findOne({ slug }));
  },
};
