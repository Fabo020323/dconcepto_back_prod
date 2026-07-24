"use strict"

const { applyCalculateProductsPrice } = require("../../../services/new-calculate-product-price")

module.exports = {
    async findOne(ctx) {
        const { id } = ctx.params
        const entity = await strapi.services["product-category"].findOne({ id })

        if (!entity) {
            return ctx.notFound("product-category not found")
        }

        const products = [
            ...(entity.productsInStance || []),
            ...(entity.productsInClassifications || []),
        ]
        if (products.length) {
            await applyCalculateProductsPrice(products, ctx)
        }

        return ctx.send(entity)
    },
    find: async (ctx) => {
        let productCategories = []
        if (ctx.query._q)
            productCategories = await strapi.services[
                "product-category"
            ].search(ctx.query, ["image", "parentCategory"])
        else
            productCategories = await strapi.services["product-category"].find(
                ctx.query,
                ["image", "parentCategory"],
            )

        return ctx.send(
            productCategories.map((pc) => ({
                id: pc.id,
                name: pc.name,
                ...(pc.image && {
                    image: {
                        url: pc.image.url,
                    },
                }),
                ...(pc.parentCategory && {
                    parentCategory: {
                        id: pc.parentCategory.id,
                        name: pc.parentCategory.name,
                    },
                }),
            })),
        )
    },

    productCount: async (ctx) => {
        try {
            const productCategories =
                await strapi.services["product-category"].findProductCount()
            return ctx.send(productCategories)
        } catch (error) {
            return ctx.badRequest("Error getting categpries", error.message)
        }
    },

    hierarchy: async (ctx) => {
        const categories =
            await strapi.services["product-category"].findProductCount()
        const tree =
            await strapi.services["product-category"].buildHierarchyTree(
                categories,
            )
        return ctx.send(tree)
    },

    delete: async (ctx) => {
        const { id } = ctx.params
        const childrenCategories = await strapi.services["product-category"].find(
            {
                parentCategory: id,
                _limit: 1,
            },
            [],
        )

        if (childrenCategories.length > 0) {
            return ctx.badRequest(
                "No se puede eliminar la categoria porque tiene categorias hijas asociadas.",
            )
        }

        const deletedCategory = await strapi.services["product-category"].delete({
            id,
        })

        return ctx.send(deletedCategory)
    },
}
