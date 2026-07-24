"use strict"

/**
 * Read the documentation (https://strapi.io/documentation/developer-docs/latest/development/backend-customization.html#core-controllers)
 * to customize this controller
 */

const { handleError } = require("../../../services/koa")
const { buySchema, confirmSchema } = require("../services/schemas")

function validateBuySchema(ctx) {
    const buyObj = {
        id: ctx.params.id,
    }
    return buySchema.safeParse(buyObj)
}

function validateConfirmSchema(ctx) {
    const buyObj = {
        checkoutSession: ctx.request.body.checkoutSession,
    }
    return confirmSchema.safeParse(buyObj)
}

module.exports = {
    async buy(ctx) {
        try {
            const { user } = ctx.state
            const { error, data } = validateBuySchema(ctx)
            const { paymentType, onStore = false } = ctx.request.body
            if (!data) return handleError({ ctx, error })
            const { id } = data
            const originUrl =
                ctx.request.headers.origin || "https://dconceptos.com"

            const result = await strapi.services.membership.buy(
                id,
                paymentType,
                onStore,
                user.id,
                originUrl,
            )


            return ctx.send(result)
        } catch (err) {
            console.error("Error in membership buy:", err)
            return ctx.badRequest(
                err.message || "Error processing membership purchase",
            )
        }
    },

    async confirm(ctx) {
        const { user } = ctx.state
        const { error, data } = validateConfirmSchema(ctx)
        if (!data) return handleError({ ctx, error })
        const { checkoutSession } = data
        await strapi.services.membership.confirm(checkoutSession, user)
        ctx.send({
            message: "success",
        })
    },

    /**
     * Obtener membresías por tipo
     */
    async findByType(ctx) {
        const { type } = ctx.params

        try {
            const memberships =
                await strapi.services.membership.findByType(type)
            return ctx.send(memberships)
        } catch (error) {
            return ctx.badRequest(error.message)
        }
    },

    /**
     * Crear tarjeta de membresía de negocio
     */
    async createBusinessCard(ctx) {
        const { user } = ctx.state
        const { membershipId, businessData } = ctx.request.body

        if (!membershipId) {
            return ctx.badRequest("membershipId es requerido")
        }

        if (!businessData) {
            return ctx.badRequest(
                "businessData es requerido para membresías de negocio",
            )
        }

        try {
            const membershipCard =
                await strapi.services.membership.createBusinessMembershipCard(
                    membershipId,
                    user.id,
                    businessData,
                )

            return ctx.send({
                message: "Tarjeta de membresía de negocio creada exitosamente",
                membershipCard,
            })
        } catch (error) {
            return ctx.badRequest(error.message)
        }
    },
}
