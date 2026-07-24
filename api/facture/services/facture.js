"use strict"

module.exports = {
    createFactureProducts: async (products) => {
        const factureProducts = []
        for (let i = 0; i < products.length; i++) {
            const product = products[i]
            const factureProduct = await strapi.services[
                "facture-product"
            ].create({
                count: product.count,
                price: product.price,
                product: product.product.id,
            })
            factureProducts.push(factureProduct)
        }
        return factureProducts
    },
    createFactureCards: async (cards) => {
        const factureCards = []
        for (let i = 0; i < cards.length; i++) {
            const product = cards[i]
            const factureCard = await strapi.services["facture-card"].create({
                count: product.count,
                card: product.card.id,
            })
            factureCards.push(factureCard)
        }
        return factureCards
    },
    calculateTotals({ products, ...extras }) {
        const subtotal = products.reduce(
            (sum, p) => sum + p.price * p.quantity,
            0,
        )
        const totalExtras = Object.values(extras).reduce(
            (sum, val) => sum + val,
            0,
        )

        return {
            subtotal,
            finalPrice: (subtotal + totalExtras).toFixed(2),
        }
    },
}
