"use strict"

const { getCurrentDate } = require("../../../services/get-current-date")

module.exports = {
    create: async (ctx) => {
        const {
            products,
            cards,
            commercial,
            prefacture,
            membershipDiscount = 0,
            bagsExtra = 0,
            logisticExtra = 0,
            securityExtra = 0,
            transportExtra = 0,
            taxesExtra = 0,
        } = ctx.request.body

        const { avaliableProducts, backorderProducts } =
            await strapi.services.product.splitByStock(products)

        const allFactures = []

        if (avaliableProducts.length > 0) {
            const factureProducts =
                await strapi.services.facture.createFactureProducts(
                    avaliableProducts,
                )

            const factureCards =
                await strapi.services.facture.createFactureCards(cards)

            const { subtotal, finalPrice } =
                strapi.services.facture.calculateTotals({
                    products: avaliableProducts,
                    membershipDiscount,
                    bagsExtra,
                    logisticExtra,
                    securityExtra,
                    transportExtra,
                    taxesExtra,
                })

            const availableFacture = await strapi.services.facture.create({
                date: getCurrentDate(),
                type: "INMEDIATA",
                products: factureProducts,
                cards: factureCards,
                commercial,
                prefacture,
                membershipDiscount,
                bagsExtra,
                logisticExtra,
                securityExtra,
                transportExtra,
                taxesExtra,
                subtotal,
                finalPrice,
            })

            allFactures.push(availableFacture)

            await strapi.services.product.updateStock(availableProducts)
        }

        if (backorderProducts.length > 0) {
            const factureProducts =
                await strapi.services.facture.createFactureProducts(
                    backorderProducts,
                )

            const { subtotal, finalPrice } =
                strapi.services.facture.calculateTotals({
                    products: backorderProducts,
                    membershipDiscount: 0,
                    bagsExtra,
                    logisticExtra,
                    securityExtra,
                    transportExtra,
                    taxesExtra,
                })

            const backorderFacture = await strapi.services.facture.create({
                date: getCurrentDate(),
                type: "BACKORDER",
                products: factureProducts,
                cards: [],
                commercial,
                prefacture,
                bagsExtra,
                logisticExtra,
                securityExtra,
                transportExtra,
                taxesExtra,
                subtotal,
                finalPrice,
            })

            allFactures.push(backorderFacture)
        }

        return ctx.send(allFactures)
    },
}
