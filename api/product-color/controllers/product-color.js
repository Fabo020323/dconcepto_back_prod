"use strict"

const { applyCalculateProductsPrice } = require("../../../services/new-calculate-product-price")

module.exports = {
    async findOne(ctx) {
        const { id } = ctx.params
        const entity = await strapi.services["product-color"].findOne({ id })

        if (!entity) {
            return ctx.notFound("product-color not found")
        }

        if (entity.products?.length) {
            await applyCalculateProductsPrice(entity.products, ctx)
        }

        return ctx.send(entity)
    },
    find: async (ctx) => {
        let productColors;
        if (ctx.query._q)
            productColors = await strapi.services["product-color"].search(
                ctx.query,
                [],
            );
        else productColors = await strapi.services["product-color"].find(ctx.query, []);
        return ctx.send(productColors);
    },
}
