"use strict"

const cron = require("node-cron")
const { DateTime } = require("luxon")

module.exports = {
    updateIsRecent: () => {
        cron.schedule("50 23 * * 0", async () => {
            try {
                const constants = await strapi.services.constants.find()
                const recentDays = constants?.recentDays || 30

                const recentDateLimit = DateTime.now().minus({
                    days: recentDays,
                })

                const productsRecents = await strapi.services.product.find({
                    isRecent: true,
                })

                let productsToUpdate = []

                productsRecents.forEach((product) => {
                    let productCreatedDateTime = new DateTime(
                        product.created_at,
                    )
                    if (productCreatedDateTime > recentDateLimit) {
                        productsToUpdate.push(product)
                    }
                })

                if (productsToUpdate.length !== 0) {
                    const idsToUpdate = productsToUpdate.map(
                        (product) => product.id,
                    )
                    await strapi.services.product.updateMany(idsToUpdate, {
                        isRecent: false,
                    })
                }
            } catch (err) {
                return { message: err }
            }
        })
    },
}
