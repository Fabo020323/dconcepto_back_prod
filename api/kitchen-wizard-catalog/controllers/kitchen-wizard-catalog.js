'use strict';

const { parseMultipartData } = require('strapi-utils');

module.exports = {
  find: async ctx => {
    const entity = await strapi.services['kitchen-wizard-catalog'].find(ctx.query);
    return ctx.send(strapi.services['kitchen-wizard-catalog'].serializeCatalog(entity));
  },

  update: async ctx => {
    let entity;

    if (ctx.is('multipart')) {
      const { data, files } = parseMultipartData(ctx);
      entity = await strapi.services['kitchen-wizard-catalog'].createOrUpdate(
        strapi.services['kitchen-wizard-catalog'].deserializeCatalog(data),
        { files, query: ctx.request.query },
      );
    } else {
      entity = await strapi.services['kitchen-wizard-catalog'].createOrUpdate(
        strapi.services['kitchen-wizard-catalog'].deserializeCatalog(ctx.request.body),
        { query: ctx.request.query },
      );
    }

    return ctx.send(strapi.services['kitchen-wizard-catalog'].serializeCatalog(entity));
  },
};