"use strict"

/**
 * Read the documentation (https://strapi.io/documentation/developer-docs/latest/development/backend-customization.html#core-controllers)
 * to customize this controller
 */
const fs = require("fs")
const Handlebars = require("handlebars")
const { ZodError } = require("zod")
const { sendEmail } = require("../../../services/send-email-service")

function toBadRequest(ctx, error) {
    if (error instanceof ZodError) {
        return ctx.badRequest("Invalid kitchen project payload", {
            issues: error.flatten(),
        })
    }

    return ctx.badRequest(error.message || "Kitchen project request failed", {
        error: error.message,
    })
}

module.exports = {
    async find(ctx) {
        const populateFields = strapi.services[
            "kitchen-project"
        ].getPopulateFields()
        const entities = ctx.query._q
            ? await strapi.services["kitchen-project"].search(
                  ctx.query,
                  populateFields,
              )
            : await strapi.services["kitchen-project"].find(
                  ctx.query,
                  populateFields,
              )

        return ctx.send(
            await strapi.services["kitchen-project"].formatManyWithAppointments(
                entities,
            ),
        )
    },

    async publicGallery(ctx) {
        return ctx.send(
            await strapi.services["kitchen-project"].findPublicGallery(
                ctx.query,
            ),
        )
    },

    async publicGalleryById(ctx) {
        const entity = await strapi.services[
            "kitchen-project"
        ].findPublicGalleryById(ctx.params.id)

        if (!entity) {
            return ctx.notFound("Kitchen project not found")
        }

        return ctx.send(entity)
    },

    async findOne(ctx) {
        const { id } = ctx.params
        const entity = await strapi.services["kitchen-project"].findOne(
            { id },
            strapi.services["kitchen-project"].getPopulateFields(),
        )

        if (!entity) {
            return ctx.notFound("Kitchen project not found")
        }

        return ctx.send(
            await strapi.services["kitchen-project"].formatResponseWithAppointment(
                entity,
            ),
        )
    },

    async create(ctx) {
        const { user } = ctx.state

        if (!user) {
            return ctx.unauthorized("You must be authenticated")
        }

        try {
            const isQuickCreate = [
                "clientId",
                "clientName",
                "clientEmail",
                "clientPhone",
            ].some((key) =>
                Object.prototype.hasOwnProperty.call(ctx.request.body, key),
            )
            const payload = isQuickCreate
                ? await strapi.services[
                      "kitchen-project"
                  ].validateQuickCreatePayload(ctx.request.body)
                : strapi.services["kitchen-project"].validateSubmission(
                      ctx.request.body,
                  )
            const entity = await strapi.services["kitchen-project"].create(
                isQuickCreate
                    ? await strapi.services[
                          "kitchen-project"
                      ].prepareQuickCreateData(payload)
                    : await strapi.services[
                          "kitchen-project"
                      ].prepareCreateData(payload, user.id),
            )
            const populatedEntity = await strapi.services[
                "kitchen-project"
            ].findOne(
                { id: entity.id },
                strapi.services["kitchen-project"].getPopulateFields(),
            )

            return ctx.send(
                await strapi.services[
                    "kitchen-project"
                ].formatResponseWithAppointment(populatedEntity),
            )
        } catch (error) {
            return toBadRequest(ctx, error)
        }
    },

    async createFromAppointment(ctx) {
        const { user } = ctx.state
        const { appointmentId } = ctx.params

        if (!user) {
            return ctx.unauthorized("You must be authenticated")
        }

        try {
            return ctx.send(
                await strapi.services["kitchen-project"].createFromAppointment(
                    appointmentId,
                    user,
                ),
            )
        } catch (error) {
            return toBadRequest(ctx, error)
        }
    },

    async sendSummary(ctx) {
        const { user } = ctx.state
        const { id } = ctx.params

        if (!user) {
            return ctx.unauthorized("You must be authenticated")
        }

        const project = await strapi.services["kitchen-project"].findOne(
            { id },
            strapi.services["kitchen-project"].getPopulateFields(),
        )

        if (!project) {
            return ctx.notFound("Kitchen project not found")
        }

        const { support } = await strapi.services.email.find()
        const templateSource = fs.readFileSync(
            "./extensions/users-permissions/email_templates/kitchen-project-summary.html",
            "utf8",
        )
        const adminTemplateSource = fs.readFileSync(
            "./extensions/users-permissions/email_templates/kitchen-project-summary-admin.html",
            "utf8",
        )

        const template = Handlebars.compile(templateSource)
        const adminTemplate = Handlebars.compile(adminTemplateSource)
        const emailData = await strapi.services["kitchen-project"].buildEmailData(
            project,
        )

        try {
            await Promise.all([
                sendEmail(
                    process.env.EMAIL_USER,
                    project.client_email || user.email,
                    "Resumen de proyecto de cocina",
                    template(emailData),
                ),
                sendEmail(
                    process.env.EMAIL_USER,
                    support,
                    "Nuevo proyecto de cocina (Administración)",
                    adminTemplate(emailData),
                ),
            ])
        } catch (error) {
            ctx.throw(500, error)
        }

        return ctx.send({})
    },

    async sendFacture(ctx) {
        return ctx.badRequest(
            "Kitchen projects no longer expose a standalone facture; use the associated product order invoice.",
        )
    },

    async addProduct(ctx) {
        const { id } = ctx.params
        const {
            productId,
            count = 1,
            deliveryType = "ship",
            withAssemble = false,
        } = ctx.request.body
        const { user } = ctx.state

        if (!productId) {
            return ctx.badRequest("productId is required")
        }

        if (!user) {
            return ctx.unauthorized("You must be authenticated")
        }

        try {
            const updatedProject = await strapi.services[
                "kitchen-project"
            ].addProductToProject({
                projectId: id,
                productId,
                user,
                count,
                deliveryType,
                withAssemble,
            })

            return ctx.send(
                await strapi.services[
                    "kitchen-project"
                ].formatResponseWithAppointment(updatedProject),
            )
        } catch (error) {
            return ctx.badRequest("Error adding product to kitchen project", {
                error: error.message,
            })
        }
    },

    async removeProduct(ctx) {
        const { id } = ctx.params
        const { productId } = ctx.request.body

        if (!productId) {
            return ctx.badRequest("productId is required")
        }

        try {
            const project = await strapi.services["kitchen-project"].findOne(
                { id },
                ["shop_cart_products", "shop_cart_products.product"],
            )

            if (!project) {
                return ctx.notFound("Kitchen project not found")
            }

            const normalizedProductId = Number(productId)
            const productItemsToDelete = (project.shop_cart_products || []).filter(
                (shopCartProduct) => {
                    const projectProduct = shopCartProduct?.product

                    return Number(projectProduct?.id || projectProduct || 0) === normalizedProductId
                },
            )

            await Promise.all(
                productItemsToDelete.map((shopCartProduct) =>
                    strapi.services["shop-cart-product"].delete({
                        id: shopCartProduct.id,
                    }),
                ),
            )

            await strapi.services["kitchen-project"].calculateTotal(id)

            const updatedProject = await strapi.services[
                "kitchen-project"
            ].findOne(
                { id },
                strapi.services["kitchen-project"].getPopulateFields(),
            )

            return ctx.send(
                await strapi.services[
                    "kitchen-project"
                ].formatResponseWithAppointment(updatedProject),
            )
        } catch (error) {
            return ctx.badRequest(
                "Error removing product from kitchen project",
                { error: error.message },
            )
        }
    },

    async calculateTotal(ctx) {
        const { id } = ctx.params

        try {
            const totalPrice =
                await strapi.services["kitchen-project"].calculateTotal(id)

            return ctx.send({
                kitchenProjectId: id,
                totalPrice,
            })
        } catch (error) {
            return ctx.badRequest("Error calculating total", {
                error: error.message,
            })
        }
    },

    async createRequest(ctx) {
        const { id } = ctx.params
        const { user } = ctx.state

        if (!user) {
            return ctx.unauthorized("You must be authenticated")
        }

        try {
            const originUrl =
                ctx.request.headers.origin || "https://dconceptos.com"
            const requests = await strapi.services[
                "kitchen-project"
            ].createRequestFromProject(id, user, ctx.request.body, originUrl)

            return ctx.send(requests)
        } catch (error) {
            return ctx.badRequest(
                "Error creating request for kitchen project",
                {
                    error: error.message,
                },
            )
        }
    },

    /**
     * Obtener productos del proyecto clasificados por tipo
     */
    async getProductsByType(ctx) {
        const { id } = ctx.params

        try {
            const grouped =
                await strapi.services["kitchen-project"].getProductsByType(id)

            return ctx.send({
                kitchenProjectId: id,
                productsByType: grouped,
                summary: {
                    totalOffers: grouped.offers.length,
                    totalNew: grouped.new.length,
                    totalMembership: grouped.membership.length,
                    totalRegular: grouped.regular.length,
                    total:
                        grouped.offers.length +
                        grouped.new.length +
                        grouped.membership.length +
                        grouped.regular.length,
                },
            })
        } catch (error) {
            return ctx.badRequest("Error getting products by type", {
                error: error.message,
            })
        }
    },

    /**
     * Obtener productos del proyecto de un tipo específico
     */
    async getProductsBySpecificType(ctx) {
        const { id, type } = ctx.params

        const normalizedType = type === "offer" ? "offers" : type
        const validTypes = ["offer", "offers", "new", "membership", "regular"]
        if (!validTypes.includes(type)) {
            return ctx.badRequest(
                `Invalid product type. Must be one of: ${validTypes.join(", ")}`,
            )
        }

        try {
            const products = await strapi.services[
                "kitchen-project"
            ].getProductsBySpecificType(id, normalizedType)

            return ctx.send({
                kitchenProjectId: id,
                productType: normalizedType,
                products,
                count: products.length,
            })
        } catch (error) {
            return ctx.badRequest("Error getting products by specific type", {
                error: error.message,
            })
        }
    },
}
