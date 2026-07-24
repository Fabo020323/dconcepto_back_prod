"use strict"

const { ZodError } = require("zod")

function toBadRequest(ctx, error) {
    if (error instanceof ZodError) {
        return ctx.badRequest("Invalid kitchen appointment payload", {
            issues: error.flatten(),
        })
    }

    return ctx.badRequest(error.message || "Kitchen appointment request failed", {
        error: error.message,
    })
}

module.exports = {
    async find(ctx) {
        const { user } = ctx.state

        if (!user) {
            return ctx.unauthorized("You must be authenticated")
        }

        try {
            const appointments = await strapi.services[
                "kitchen-appointment"
            ].listAppointments(user)

            return ctx.send(appointments)
        } catch (error) {
            return ctx.forbidden(
                error.message || "Kitchen appointments cannot be listed",
            )
        }
    },

    async pending(ctx) {
        const { user } = ctx.state

        if (!user) {
            return ctx.unauthorized("You must be authenticated")
        }

        try {
            const appointments = await strapi.services[
                "kitchen-appointment"
            ].listPendingAppointments(user)

            return ctx.send(appointments)
        } catch (error) {
            return ctx.forbidden(
                error.message || "Kitchen appointments cannot be listed",
            )
        }
    },

    async availability(ctx) {
        const { day } = ctx.query

        if (!day) {
            return ctx.badRequest("day is required")
        }

        try {
            const availability = await strapi.services[
                "kitchen-appointment"
            ].getAvailabilityByDay(day)

            return ctx.send(availability)
        } catch (error) {
            return toBadRequest(ctx, error)
        }
    },

    async create(ctx) {
        const { user } = ctx.state

        if (!user) {
            return ctx.unauthorized("You must be authenticated")
        }

        try {
            const appointment = await strapi.services[
                "kitchen-appointment"
            ].createAppointment(ctx.request.body, user)

            return ctx.send(appointment)
        } catch (error) {
            return toBadRequest(ctx, error)
        }
    },

    async cancel(ctx) {
        const { user } = ctx.state
        const { id } = ctx.params

        if (!user) {
            return ctx.unauthorized("You must be authenticated")
        }

        try {
            const appointment = await strapi.services[
                "kitchen-appointment"
            ].cancelAppointment(id, user)

            return ctx.send(appointment)
        } catch (error) {
            return toBadRequest(ctx, error)
        }
    },
}