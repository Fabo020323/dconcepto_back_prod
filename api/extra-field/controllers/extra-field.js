"use strict"

module.exports = {
    find: async (ctx) => {
        let extraFields

        if (ctx.query._q)
            extraFields = await strapi.services["extra-field"].search(
                ctx.query,
                [],
            )
        else extraFields = await strapi.services["extra-field"].find(ctx.query, [])

        return ctx.send(extraFields)
    },
}