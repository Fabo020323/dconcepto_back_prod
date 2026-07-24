"use strict"

const {
    calculateRequestPrice,
} = require("../../../services/calculate-request-price")
const membershipPricing = require("../../../services/membership-pricing")
const { applyCalculateProductsPrice } = require("../../../services/new-calculate-product-price")

module.exports = {
    getShopCartFromUser: async (user) => {
        const discount = await membershipPricing.getUserMembershipDiscount(user)
        const { id, products, numberOfBags, bagsAccepted } = user.shopCart
            ? await strapi.services["shop-cart"].findOne(
                  { id: user.shopCart },
                  [
                      "products.product",
                      "products.product.mainImage",
                      "products.product.images",
                      "products.product.comboProducts.product",
                      "products.product.comboProducts.product.mainImage",
                      "products.product.offers",
                      "products.kitchen_project",
                      "products.kitchen_project.requests",
                      "cards.card",
                      "cards.card.image",
                  ],
              )
            : await strapi.services["shop-cart"].create({
                  user: user.id,
                  products: [],
                  cards: [],
                  numberOfBags: 0,
                  bagsAccepted: false,
              })

        const safeProducts = products ?? []
        const cartProducts = safeProducts
            .map((scp) => scp.product)
            .filter(Boolean)
        if (cartProducts.length) {
            await applyCalculateProductsPrice(cartProducts, null)
        }

        safeProducts.forEach(
            (shopCartProduct) =>
                (shopCartProduct.product = membershipPricing.decorateProduct(
                    strapi.services.product.removeDeprecatedOffers(
                        shopCartProduct.product,
                    ),
                    discount,
                )),
        )

        const totalWeight = safeProducts.reduce(toTotalWeight, 0)
        const { subtotal, taxes, finalPrice } = calculateRequestPrice(safeProducts)
        const originalSubtotal = discount
            ? calculateRequestPrice(toProductsWithOriginalPrices(safeProducts))
                  .subtotal
            : subtotal
        const membershipDiscount = Math.max(0, originalSubtotal - subtotal)
        const totalProducts = safeProducts.reduce(toTotal, 0)

        return {
            id,
            products: safeProducts.sort(sortShopCartProducts),
            totalWeight,
            originalSubtotal,
            membershipDiscount,
            subtotal,
            taxes,
            finalPrice,
            totalProducts,
            numberOfBags,
            bagsAccepted,
        }
    },
    addBagsToShopCart: async (shopCart, numberOfBags) => {
        const bagProductId = (await strapi.services["buy-page"].find())
            .bagProduct.id
        await strapi.services["shop-cart-product"].updateShopCartProduct(
            shopCart,
            bagProductId,
            numberOfBags,
            true,
        )
    },
    cleanShopCart: async (user) => {
        const shopCart =
            await strapi.services["shop-cart"].getShopCartFromUser(user)

        return strapi.services["shop-cart"].update(
            { id: shopCart.id },
            { ...shopCart, products: [], cards: [], numberOfBags: 0 },
        )
    },
}

function toProductsWithOriginalPrices(products) {
    return products.map((shopCartProduct) => ({
        ...shopCartProduct,
        product: {
            ...shopCartProduct.product,
            price:
                shopCartProduct.product.originalPrice ??
                shopCartProduct.product.price,
            priceAirplane:
                shopCartProduct.product.originalPriceAirplane ??
                shopCartProduct.product.priceAirplane,
        },
    }))
}

function toTotalWeight(accumulator, shopCartProduct) {
    return (
        accumulator +
        toSafeNumber(shopCartProduct.product.weight) *
            toSafeNumber(shopCartProduct.count)
    )
}

function toTotal(accumulator, { count }) {
    return accumulator + count
}

function sortShopCartProducts(
    { product: { price: price1 } },
    { product: { price: price2 } },
) {
    if (price1 > price2) {
        return 1
    }

    if (price1 < price2) {
        return -1
    }

    return 0
}

function toSafeNumber(value) {
    const number = Number(value)

    return Number.isFinite(number) ? number : 0
}
