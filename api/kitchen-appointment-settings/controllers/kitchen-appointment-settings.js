"use strict"

const { ZodError } = require("zod")

function toBadRequest(ctx, error) {
    if (error instanceof ZodError) {
        return ctx.badRequest("Invalid kitchen appointment settings payload", {
            issues: error.flatten(),
        })
    }

    return ctx.badRequest(
        error.message || "Kitchen appointment settings request failed",
        {
            error: error.message,
        },
    )
}

module.exports = {
    async find(ctx) {
        try {
            const settings = await strapi.services[
                "kitchen-appointment-settings"
            ].getSettings()

            return ctx.send(settings)
        } catch (error) {
            return toBadRequest(ctx, error)
        }
    },

    async update(ctx) {
        const { user } = ctx.state

        if (!user) {
            return ctx.unauthorized("You must be authenticated")
        }

        try {
            const settings = await strapi.services[
                "kitchen-appointment-settings"
            ].updateSettings(ctx.request.body)

            return ctx.send(settings)
        } catch (error) {
            return toBadRequest(ctx, error)
        }
    },
}