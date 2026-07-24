"use strict"

const { sanitizeEntity } = require("strapi-utils")

/**
 * Read the documentation (https://strapi.io/documentation/developer-docs/latest/development/backend-customization.html#core-controllers)
 * to customize this controller
 */

module.exports = {
    async create(ctx) {
        try {
            const data = {
                ...ctx.request.body,
                code: await strapi.services["membership-card"].resolveCode(
                    ctx.request.body?.code,
                ),
            }

            if (data.onStore === false) {
                data.state = "pendiente"
            }

            const entity = await strapi.services["membership-card"].create(data)

            return sanitizeEntity(entity, {
                model: strapi.models["membership-card"],
            })
        } catch (error) {
            return ctx.badRequest("Error creating membership card", {
                error: error.message,
            })
        }
    },

    /**
     * Actualizar datos de negocio de una tarjeta de membresía
     */
    async updateBusinessData(ctx) {
        const { id } = ctx.params
        const { businessData } = ctx.request.body

        if (!businessData) {
            return ctx.badRequest("businessData es requerido")
        }

        try {
            const membershipCard = await strapi.services[
                "membership-card"
            ].findOne({ id }, ["membership"])

            if (!membershipCard) {
                return ctx.notFound("Tarjeta de membresía no encontrada")
            }

            // Validar que sea una membresía de negocio
            if (membershipCard.membership?.membershipType !== "business") {
                return ctx.badRequest(
                    "Esta tarjeta no corresponde a una membresía de negocio",
                )
            }

            const updatedCard = await strapi.services["membership-card"].update(
                { id },
                {
                    businessName: businessData.businessName,
                    businessTaxId: businessData.businessTaxId,
                    businessAddress: businessData.businessAddress,
                    businessPhone: businessData.businessPhone,
                    businessEmail: businessData.businessEmail,
                    businessWebsite: businessData.businessWebsite,
                    businessType: businessData.businessType,
                    ...(businessData.businessDocuments && {
                        businessDocuments: businessData.businessDocuments,
                    }),
                    ...(businessData.businessLogo && {
                        businessLogo: businessData.businessLogo,
                    }),
                },
            )

            return ctx.send({
                message: "Datos de negocio actualizados exitosamente",
                membershipCard: updatedCard,
            })
        } catch (error) {
            return ctx.badRequest("Error actualizando datos de negocio", {
                error: error.message,
            })
        }
    },

    /**
     * Obtener datos de negocio de una tarjeta de membresía
     */
    async getBusinessData(ctx) {
        const { id } = ctx.params

        try {
            const membershipCard = await strapi.services[
                "membership-card"
            ].findOne({ id }, [
                "membership",
                "businessDocuments",
                "businessLogo",
            ])

            if (!membershipCard) {
                return ctx.notFound("Tarjeta de membresía no encontrada")
            }

            if (membershipCard.membership?.membershipType !== "business") {
                return ctx.badRequest(
                    "Esta tarjeta no corresponde a una membresía de negocio",
                )
            }

            const businessData = {
                businessName: membershipCard.businessName,
                businessTaxId: membershipCard.businessTaxId,
                businessAddress: membershipCard.businessAddress,
                businessPhone: membershipCard.businessPhone,
                businessEmail: membershipCard.businessEmail,
                businessWebsite: membershipCard.businessWebsite,
                businessType: membershipCard.businessType,
                businessDocuments: membershipCard.businessDocuments,
                businessLogo: membershipCard.businessLogo,
            }

            return ctx.send({
                membershipCardId: id,
                businessData,
            })
        } catch (error) {
            return ctx.badRequest("Error obteniendo datos de negocio", {
                error: error.message,
            })
        }
    },
}
