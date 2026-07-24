"use strict"

module.exports = {
    async findMatchingShopCartProduct(
        shopCartId,
        productId,
        kitchenProjectId = null,
        deliveryType = "ship",
        withAssemble = false,
    ) {
        return await strapi.services["shop-cart-product"].findOne({
            shopCart: shopCartId,
            product: productId,
            kitchen_project: kitchenProjectId,
            deliveryType,
            withAssemble: Boolean(withAssemble),
        })
    },

    async add(user, product, count) {
        const computeShopCart = () => {
            const hasId = (id) => (p) => p.product.id === id

            const { shopCart } = user

            if (!shopCart.products) {
                return { products: [{ product, count }] }
            }

            const shopCartProduct = shopCart.products.find(hasId(product.id))
            if (!shopCartProduct) {
                shopCart.products.push({ product, count })
                return shopCart
            }

            shopCartProduct.count =
                parseInt(shopCartProduct.count) + parseInt(count)
            return shopCart
        }

        const shopCart = computeShopCart()

        const { shopCart: newShopCart } = await strapi.plugins[
            "users-permissions"
        ].services.user.edit({ id: user.id }, { ...user, shopCart })

        return newShopCart
    },
    async updateShopCartProduct(
        shopCart,
        productId,
        count,
        changeCount = false,
        deliveryType,
        withAssemble = false,
        kitchenProjectId = null,
        listId = null,
    ) {
        const normalizedDeliveryType = deliveryType ? deliveryType : "ship"
        const normalizedWithAssemble = Boolean(withAssemble)
        const normalizedKitchenProjectId = kitchenProjectId
            ? Number(kitchenProjectId)
            : null
        const normalizedListId = listId ? Number(listId) : null

        const shopCartProduct = await this.findMatchingShopCartProduct(
            shopCart.id,
            productId,
            normalizedKitchenProjectId,
            normalizedDeliveryType,
            normalizedWithAssemble,
        )

        if (!shopCartProduct) {
            return await strapi.services["shop-cart-product"].create({
                count,
                shopCart: shopCart.id,
                product: productId,
                deliveryType: normalizedDeliveryType,
                withAssemble: normalizedWithAssemble,
                kitchen_project: normalizedKitchenProjectId,
                product_list: normalizedListId,
            })
        }
        return await strapi.services["shop-cart-product"].update(
            { id: shopCartProduct.id },
            {
                ...shopCartProduct,
                deliveryType: normalizedDeliveryType,
                withAssemble: normalizedWithAssemble,
                kitchen_project: normalizedKitchenProjectId,
                product_list: normalizedListId,
                count: changeCount
                    ? Number(count)
                    : Number(shopCartProduct.count) + Number(count),
            },
        )
    },
    async calculateNumberOfBags(shopCart, productId, numberOfBags = 0) {
        const bagProductId = (await strapi.services["buy-page"].find())
            .bagProduct.id
        const shopCartProductId = (
            await strapi.services["shop-cart-product"].findOne(
                {
                    id: productId,
                },
                [],
            )
        ).product

        return bagProductId === shopCartProductId
            ? numberOfBags
            : shopCart.numberOfBags
    },
}
