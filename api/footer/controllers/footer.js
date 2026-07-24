"use strict"

/**
 * Read the documentation (https://strapi.io/documentation/developer-docs/latest/development/backend-customization.html#core-controllers)
 * to customize this controller
 */

module.exports = {
    find: async (ctx) => {
        try {
            const footerData = await strapi.query("footer").findOne({})

            if (!footerData) {
                return ctx.notFound("Footer configuration is not founded")
            }

            return {
                email: footerData.email,
                phone: footerData.phone,
                address: footerData.address,
            }
        } catch (err) {
            return ctx.internalServerError("Error fetching footer data")
        }
    },
}
