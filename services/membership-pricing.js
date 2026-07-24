"use strict"

module.exports = {
    async getUserMembershipDiscount(user) {
        if (!user?.id) {
            return 0
        }

        const membershipCard = await strapi.plugins[
            "users-permissions"
        ].services.user.getMembershipCard(user.id)
        const discount = Number(membershipCard?.membership?.discount ?? 0)

        return Number.isFinite(discount) && discount > 0 ? discount : 0
    },
    applyDiscount(amount, discount) {
        const safeAmount = toSafeNumber(amount)

        return safeAmount * (1 - discount)
    },
    decorateProduct(product, discount) {
        if (!product || !discount) {
            return product
        }

        const price = toSafeNumber(product.price)
        const hasAirplanePrice =
            product.priceAirplane !== null &&
            product.priceAirplane !== undefined
        const priceAirplane = hasAirplanePrice
            ? toSafeNumber(product.priceAirplane)
            : null

        return {
            ...product,
            originalPrice: price,
            price: this.applyDiscount(price, discount),
            ...(hasAirplanePrice && {
                originalPriceAirplane: priceAirplane,
                priceAirplane: this.applyDiscount(priceAirplane, discount),
            }),
        }
    },
}

function toSafeNumber(value) {
    const number = Number(value)

    return Number.isFinite(number) ? number : 0
}
