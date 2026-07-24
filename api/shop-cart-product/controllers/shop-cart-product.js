"use strict"

const { applyCalculateProductsPrice } = require("../../../services/new-calculate-product-price")

function normalizeKitchenProjectId(kitchenProject) {
    if (!kitchenProject) {
        return null
    }

    if (typeof kitchenProject === "number") {
        return kitchenProject
    }

    const projectId = Number(kitchenProject.id)

    return Number.isFinite(projectId) && projectId > 0 ? projectId : null
}

module.exports = {
    async find(ctx) {
        let entities;
        if (ctx.query._q) {
            entities = await strapi.services["shop-cart-product"].search(ctx.query);
        } else {
            entities = await strapi.services["shop-cart-product"].find(ctx.query);
        }

        const products = entities.map((e) => e.product).filter(Boolean);
        if (products.length) {
            await applyCalculateProductsPrice(products, ctx);
        }

        return ctx.send(entities);
    },
    async findOne(ctx) {
        const { id } = ctx.params;
        const entity = await strapi.services["shop-cart-product"].findOne({ id });

        if (!entity) {
            return ctx.notFound("shop-cart-product not found");
        }

        if (entity.product) {
            await applyCalculateProductsPrice([entity.product], ctx);
        }

        return ctx.send(entity);
    },
    create: async (ctx) => {
        const {
            product,
            count,
            deliveryType,
            withAssemble,
            kitchenProjectId,
        } = ctx.request.body

        const shopCart = await strapi.services["shop-cart"].getShopCartFromUser(
            ctx.state.user,
        )

        if (kitchenProjectId) {
            const ownedProject = await strapi.services[
                "kitchen-project"
            ].findOne({ id: kitchenProjectId, user: ctx.state.user.id })

            if (!ownedProject) {
                return ctx.notFound("Kitchen project not found")
            }
        }

        await strapi.services["shop-cart"].update(
            { id: shopCart.id },
            { ...shopCart, bagsAccepted: false },
        )

        await strapi.services["shop-cart-product"].updateShopCartProduct(
            shopCart,
            product,
            count,
            false,
            deliveryType,
            withAssemble,
            kitchenProjectId,
        )

        return ctx.send(
            await strapi.services["shop-cart"].getShopCartFromUser(
                ctx.state.user,
            ),
        )
    },
    addAll: async (ctx) => {
        const favoriteProducts = await strapi.services[
            "favorite-product"
        ].getUserFavoriteProducts(ctx.state.user.id)

        const shopCart = await strapi.services["shop-cart"].getShopCartFromUser(
            ctx.state.user,
        )
        await strapi.services["shop-cart"].update(
            { id: shopCart.id },
            { ...shopCart, bagsAccepted: false },
        )

        const favoriteProductsUpdateAsync = favoriteProducts.map((fav) =>
            strapi.services["shop-cart-product"].updateShopCartProduct(
                shopCart,
                fav.product.id,
                fav.count,
            ),
        )

        await Promise.all(favoriteProductsUpdateAsync)

        return ctx.send(
            await strapi.services["shop-cart"].getShopCartFromUser(
                ctx.state.user,
            ),
        )
    },
    replaceWithProducts: async (ctx) => {
        const { products } = ctx.request.body
        if (!Array.isArray(products) || products.length === 0) {
            return ctx.badRequest("products array is required")
        }

        await strapi.services["shop-cart"].cleanShopCart(ctx.state.user)

        const shopCart = await strapi.services["shop-cart"].getShopCartFromUser(
            ctx.state.user,
        )

        const addAsync = products.map((p) =>
            strapi.services["shop-cart-product"].updateShopCartProduct(
                shopCart,
                p.productId,
                p.count ?? 1,
            ),
        )

        await Promise.all(addAsync)

        return ctx.send(
            await strapi.services["shop-cart"].getShopCartFromUser(
                ctx.state.user,
            ),
        )
    },
    addListProducts: async (ctx) => {
        const { products, listId } = ctx.request.body
        if (!Array.isArray(products) || products.length === 0) {
            return ctx.badRequest("products array is required")
        }

        const shopCart = await strapi.services["shop-cart"].getShopCartFromUser(
            ctx.state.user,
        )
        await strapi.services["shop-cart"].update(
            { id: shopCart.id },
            { ...shopCart, bagsAccepted: false },
        )

        const addAsync = products.map((p) =>
            strapi.services["shop-cart-product"].updateShopCartProduct(
                shopCart,
                p.productId,
                p.count ?? 1,
                false,
                null,
                false,
                null,
                listId,
            ),
        )

        await Promise.all(addAsync)

        return ctx.send(
            await strapi.services["shop-cart"].getShopCartFromUser(
                ctx.state.user,
            ),
        )
    },
    update: async (ctx) => {
        const { id } = ctx.params
        const { product } = ctx.request.body

        const currentShopCartProduct = await strapi.services[
            "shop-cart-product"
        ].findOne({ id })

        const shopCart = await strapi.services["shop-cart"].getShopCartFromUser(
            ctx.state.user,
        )

        const numberOfBags = await strapi.services[
            "shop-cart-product"
        ].calculateNumberOfBags(shopCart, id, product.count)

        await strapi.services["shop-cart"].update(
            { id: shopCart.id },
            { ...shopCart, bagsAccepted: false, numberOfBags },
        )

        await strapi.services["shop-cart-product"].update(
            { id },
            {
                ...product,
            },
        )

        const kitchenProjectId = normalizeKitchenProjectId(
            currentShopCartProduct?.kitchen_project,
        )

        if (kitchenProjectId) {
            await strapi.services["kitchen-project"].calculateTotal(
                kitchenProjectId,
            )
        }

        return ctx.send(
            await strapi.services["shop-cart"].getShopCartFromUser(
                ctx.state.user,
            ),
        )
    },
    delete: async (ctx) => {
        const { id } = ctx.params

        const currentShopCartProduct = await strapi.services[
            "shop-cart-product"
        ].findOne({ id })

        const shopCart = await strapi.services["shop-cart"].getShopCartFromUser(
            ctx.state.user,
        )

        const numberOfBags = await strapi.services[
            "shop-cart-product"
        ].calculateNumberOfBags(shopCart, id)

        await strapi.services["shop-cart"].update(
            { id: shopCart.id },
            { ...shopCart, bagsAccepted: false, numberOfBags },
        )

        await strapi.services["shop-cart-product"].delete({ id })

        const kitchenProjectId = normalizeKitchenProjectId(
            currentShopCartProduct?.kitchen_project,
        )

        if (kitchenProjectId) {
            await strapi.services["kitchen-project"].calculateTotal(
                kitchenProjectId,
            )
        }

        return ctx.send(
            await strapi.services["shop-cart"].getShopCartFromUser(
                ctx.state.user,
            ),
        )
    },
}
