"use strict"

const updateShopCartCard = async (shopCart, card, count) => {
    const shopCartCard = await strapi.services["shop-cart-card"].findOne({
        shopCart: shopCart.id,
        card,
    })
    if (!shopCartCard) {
        return await strapi.services["shop-cart-card"].create({
            count,
            shopCart: shopCart.id,
            card,
        })
    }
    return await strapi.services["shop-cart-card"].update(
        { id: shopCartCard.id },
        {
            ...shopCartCard,
            count: shopCartCard.count + count,
        },
    )
}

module.exports = {
    create: async (ctx) => {
        const { card, count } = ctx.request.body
        const shopCart = await strapi.services["shop-cart"].getShopCartFromUser(
            ctx.state.user,
        )

        await updateShopCartCard(shopCart, card, count)

        return ctx.send(
            await strapi.services["shop-cart"].getShopCartFromUser(
                ctx.state.user,
            ),
        )
    },
    update: async (ctx) => {
        const { id } = ctx.params
        const { card } = ctx.request.body

        await strapi.services["shop-cart-card"].update({ id }, card)

        return ctx.send(
            await strapi.services["shop-cart"].getShopCartFromUser(
                ctx.state.user,
            ),
        )
    },
    delete: async (ctx) => {
        const { id } = ctx.params

        await strapi.services["shop-cart-card"].delete({ id })

        return ctx.send(
            await strapi.services["shop-cart"].getShopCartFromUser(
                ctx.state.user,
            ),
        )
    },
}
