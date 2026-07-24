"use strict"

const stripe = require("stripe")(process.env.STRIPE_SK)

module.exports = {
    async buy(id, paymentType, onStore, userId, originUrl) {
        const userMembershipCard =
            await strapi.plugins[
                "users-permissions"
            ].services.user.getMembershipCard(userId)


        if (
            userMembershipCard &&
            ["pagado", "pendiente"].includes(userMembershipCard.state)
        ) {
            throw new Error(
                "User already has an active or pending membership card",
            )
        }

        const membership = await strapi.services.constants.getActiveMembership()

        if (id && Number(id) !== membership.id) {
            strapi.log.info(
                `Ignoring requested membership ${id}; using active membership ${membership.id}`,
            )
        }



        const expirationDate = new Date()
        expirationDate.setFullYear(expirationDate.getFullYear() + 1)

        const createPendingMembershipCard = async () =>
            strapi.services["membership-card"].create({
                code: await strapi.services["membership-card"].resolveCode(),
                users_permissions_user: userId,
                membership: membership.id,
                expirationDate,
                onStore: Boolean(onStore),
                state: "pendiente",
                published_at: new Date(),
            })

        if (paymentType !== "cash") {
            // Crear membership card pendiente para pagos con tarjeta
            const pendingMembershipCard = await createPendingMembershipCard()

            // Actualizar usuario con la nueva membership card
            await strapi.plugins["users-permissions"].services.user.edit(
                { id: userId },
                {
                    membership_card: pendingMembershipCard.id,
                },
            )


            const item = {
                price_data: {
                    currency: "usd",
                    product_data: {
                        name: membership.name,
                    },
                    unit_amount: parseInt(membership.price * 100),
                },
                quantity: 1,
            }

            const user = await strapi.plugins[
                "users-permissions"
            ].services.user.fetch({
                id: userId,
            })


            const checkoutSession = await stripe.checkout.sessions.create({
                success_url: `${originUrl}/buy-success?sessionId={CHECKOUT_SESSION_ID}&type=membership`,
                cancel_url: `${originUrl}`,
                payment_method_types: ["card"],
                line_items: [item],
                mode: "payment",
                customer_email: user.email,
                metadata: {
                    userId: user.id,
                    membershipId: id,
                    membershipCardId: pendingMembershipCard.id,
                },
            })

            return {
                checkoutSession,
                membershipId: membership.id,
            }
        }
        // Para pagos en efectivo, crear membership card pendiente
        const pendingMembershipCard = await createPendingMembershipCard()
        

        // Actualizar usuario con la nueva membership card
        await strapi.plugins["users-permissions"].services.user.edit(
            { id: userId },
            {
                membership_card: pendingMembershipCard.id,
            },
        )

        return {
            membershipId: membership.id,
            message: "Membership to be pay on local store",
        }
    },

    async confirm(checkoutSession, user) {
        const { payment_status, metadata } =
            await stripe.checkout.sessions.retrieve(checkoutSession)

        if (user.id !== metadata.userId) {
            throw new Error("User does not match")
        }

        if (payment_status === "paid") {
            const membershipCardId = Number(metadata.membershipCardId)

            if (!membershipCardId) {
                throw new Error("Membership card metadata is missing")
            }

            const membershipCard = await strapi.services[
                "membership-card"
            ].findOne({ id: membershipCardId })

            if (!membershipCard) {
                throw new Error("Membership card not found")
            }

            if (membershipCard.users_permissions_user !== user.id) {
                throw new Error("Membership card does not belong to the user")
            }

            await strapi.services["membership-card"].update(
                { id: membershipCardId },
                {
                    state: "pagado",
                },
            )

            return await strapi.plugins[
                "users-permissions"
            ].services.user.edit(
                {
                    id: user.id,
                },
                {
                    membership_card: membershipCardId,
                },
            )
        }

        throw new Error("Membership payment has not been completed")
    },

    /**
     * Validar datos de negocio para membresía business
     * @param {Object} businessData - Datos del negocio
     * @returns {Boolean} - True si los datos son válidos
     */
    validateBusinessData(businessData) {
        const requiredFields = [
            "businessName",
            "businessTaxId",
            "businessAddress",
            "businessEmail",
        ]

        for (const field of requiredFields) {
            if (!businessData[field]) {
                throw new Error(
                    `El campo ${field} es requerido para membresías de negocio`,
                )
            }
        }

        return true
    },

    /**
     * Crear tarjeta de membresía de negocio
     * @param {Number} membershipId - ID de la membresía
     * @param {Number} userId - ID del usuario
     * @param {Object} businessData - Datos del negocio
     * @returns {Promise<Object>} - Tarjeta de membresía creada
     */
    async createBusinessMembershipCard(membershipId, userId, businessData) {
        const membership = await strapi.services.membership.findOne({
            id: membershipId,
        })

        if (!membership) {
            throw new Error(`Membership with id: ${membershipId} not found`)
        }

        if (membership.membershipType !== "business") {
            throw new Error("Esta membresía no es de tipo negocio")
        }

        // Validar datos de negocio
        this.validateBusinessData(businessData)

        const expirationDate = new Date()
        expirationDate.setFullYear(expirationDate.getFullYear() + 1)

        const membershipCard = await strapi.services["membership-card"].create({
            code: await strapi.services["membership-card"].resolveCode(),
            membership: membershipId,
            users_permissions_user: userId,
            expirationDate,
            state: "pendiente",
            businessName: businessData.businessName,
            businessTaxId: businessData.businessTaxId,
            businessAddress: businessData.businessAddress,
            businessPhone: businessData.businessPhone,
            businessEmail: businessData.businessEmail,
            businessWebsite: businessData.businessWebsite,
            businessType: businessData.businessType,
            businessDocuments: businessData.businessDocuments || [],
            businessLogo: businessData.businessLogo || null,
        })

        return membershipCard
    },

    /**
     * Obtener membresías por tipo
     * @param {String} type - Tipo de membresía ('personal' o 'business')
     * @returns {Promise<Array>} - Lista de membresías
     */
    async findByType(type) {
        const validTypes = ["personal", "business"]
        if (!validTypes.includes(type)) {
            throw new Error(
                `Tipo de membresía inválido. Debe ser 'personal' o 'business'`,
            )
        }

        return await strapi.services.membership.find({ membershipType: type })
    },
}
