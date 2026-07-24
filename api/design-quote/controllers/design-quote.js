"use strict"
const fs = require("fs")
const Handlebars = require("handlebars")

/**
 * Read the documentation (https://strapi.io/documentation/developer-docs/latest/development/backend-customization.html#core-controllers)
 * to customize this controller
 */
const { sendEmail } = require("../../../services/send-email-service")
const {
    calculateDesignPrice,
    resolveLabels,
} = require("../../../services/calculate-design-price")

module.exports = {
    async calculate(ctx) {
        const { user } = ctx.state
        if (!user) {
            return ctx.unauthorized("You must be authenticated")
        }
        try {
            const price = calculateDesignPrice(ctx.request.body)
            ctx.send({ price })
        } catch (error) {
            ctx.throw(400, error.message)
        }
    },
    async create(ctx) {
        const { user } = ctx.state
        if (!user) {
            return ctx.unauthorized("You must be authenticated")
        }
        const body = ctx.request.body
        const price = calculateDesignPrice(body)
        const labels = resolveLabels(body)
        const data = {
            ...labels,
            Price: price,
            user: user.id,
        }
        const entity = await strapi.services["design-quote"].create(data)
        ctx.send(entity)
    },
    async sendFacture(ctx) {
        const { user } = ctx.state
        const { id } = ctx.params

        const requestData = await strapi.services["design-quote"].findOne({
            id,
        })

        if (!requestData) return ctx.throw(404, "Quote not found")

        const { support } = await strapi.services.email.find()

        const templateSource = fs.readFileSync(
            "./extensions/users-permissions/email_templates/quotetemplate.html",
            "utf8",
        )
        const adminTemplateSource = fs.readFileSync(
            "./extensions/users-permissions/email_templates/quotetemplate_admin.html",
            "utf8",
        )

        // Compilar templates con Handlebars
        const template = Handlebars.compile(templateSource)
        const adminTemplate = Handlebars.compile(adminTemplateSource)

        const clientData = {
            CustomerName: user.username || user.fullName || "",
            CustomerEmail: user.email || "",
            CustomerPhone: user.phone || "",
        }
        // Datos de la solicitud (ajustar según modelo)
        const quoteData = {
            Topic: requestData.Topic || "No especificado",
            Place: requestData.Place || "No especificado",
            LocalsCount: requestData.LocalsCount || "No especificado",
            Spaces: requestData.Spaces || "No especificado",
            Location: requestData.Location || "No especificado",
            ArchitecturalStyle:
                requestData.ArchitecturalStyle || "No especificado",
            SpecialtysToHire: requestData.SpecialtysToHire || [],
            ProjectStages: requestData.ProjectStages || [],
            Price: requestData.Price || "0",
            InvoiceUrl: requestData.Facturas?.[0].url || "",
        }
        const templateHtml = template({ ...clientData, ...quoteData })
        const adminTemplateHtml = adminTemplate({ ...clientData, ...quoteData })

        try {
            await Promise.all([
                sendEmail(
                    process.env.EMAIL_USER,
                    user.email,
                    "Nueva cotización",
                    templateHtml,
                ),
                sendEmail(
                    process.env.EMAIL_USER,
                    support,
                    "Nueva Solicitud de Cotización (Administración)",
                    adminTemplateHtml,
                ),
            ])
        } catch (error) {
            ctx.throw(500, error)
        }
        ctx.send({})
    },
}
