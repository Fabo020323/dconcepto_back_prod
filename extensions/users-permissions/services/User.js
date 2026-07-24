"use strict"

const { ensureProductsVolume } = require("../../../services/new-calculate-product-price")

module.exports = {
    getUser: async (id, soft) => {
        const user = await strapi.plugins[
            "users-permissions"
        ].services.user.fetch(
            {
                id,
            },
            [
                "role",
                "role.claims",
                "avatar",
                ...(soft
                    ? []
                    : [
                        "shop.logo",
                        "notifications",
                        "notifications.product",
                        "notifications.product.mainImage",
                        "favoriteProducts.product",
                        "requests.products.product",
                        "requests.products.product.mainImage",
                        "requests.cards.card",
                        "requests.cards.card.image",
                        "requests.prefacture.products.product",
                        "requests.prefacture.products.product.mainImage",
                        "requests.prefacture.cards.card",
                        "requests.prefacture.cards.card.image",
                        "factures.products.product",
                        "factures.products.product.mainImage",
                        "factures.cards.card",
                        "factures.cards.card.image",
                        "prefactures.products.product",
                        "prefactures.products.product.mainImage",
                        "prefactures.cards.card",
                        "prefactures.cards.card.image",
                        "buyOrders.products.product",
                        "buyOrders.products.product.mainImage",
                        "membership_card",
                    ]),
            ],
        )
        const role = await strapi
            .query("role", "users-permissions")
            .findOne({ id: user.role.id })
        user.role = {
            id: role.id,
            name: role.name,
        }

        if (!soft) {
            const allProducts = [
                ...(user.notifications || []).map((n) => n.product),
                ...(user.favoriteProducts || []).map((fp) => fp.product),
                ...(user.requests || []).flatMap((r) => [
                    ...(r.products || []).map((rp) => rp.product),
                    ...(r.prefacture?.products || []).map((pp) => pp.product),
                ]),
                ...(user.factures || []).flatMap((f) =>
                    (f.products || []).map((fp) => fp.product),
                ),
                ...(user.prefactures || []).flatMap((p) =>
                    (p.products || []).map((pp) => pp.product),
                ),
                ...(user.buyOrders || []).flatMap((bo) =>
                    (bo.products || []).map((bp) => bp.product),
                ),
            ].filter(Boolean);
            ensureProductsVolume(allProducts);
        }

        return user
    },
    async getMembershipCard(userId) {
        const user = await strapi.plugins[
            "users-permissions"
        ].services.user.fetch(
            {
                id: userId,
            },
            ["membership_card", "membership_card.membership"],
        )
        const today = Date.now()

        if (!user?.membership_card) {
            return null
        }

        const expirationTime = user.membership_card.expirationDate
            ? new Date(user.membership_card.expirationDate).getTime()
            : null

        if (
            ["pagado", "pendiente"].includes(user.membership_card.state) &&
            (expirationTime == null || expirationTime >= today)
        ) {
            return user.membership_card
        }

        return null
    },
}
