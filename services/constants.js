module.exports = {
  async getConstants(ctx) {
    let cached = ctx?.state.constantsCache;
    if (!cached) {
      cached = await strapi.services["product-price-constants"].find();
      if (ctx) {
        ctx.state.constantsCache = cached;
      }
    }
    return cached;
  },
};
