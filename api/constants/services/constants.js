"use strict"

/**
 * Read the documentation (https://strapi.io/documentation/developer-docs/latest/development/backend-customization.html#core-services)
 * to customize this service
 */

module.exports = {
    async getActiveMembership() {
        const constants = await strapi
            .query("constants")
            .findOne({}, ["activeMembership"])

        const activeMembership = constants?.activeMembership

        if (!activeMembership) {
            throw new Error("No active membership is configured")
        }

        if (activeMembership.published_at == null) {
            throw new Error("The active membership must be published")
        }

        if (
            activeMembership.membershipType &&
            activeMembership.membershipType !== "personal"
        ) {
            throw new Error(
                "The active membership for subscriptions must be personal",
            )
        }

        return activeMembership
    },
    async getKitchenCategory() {
        const constants = await strapi
            .query("constants")
            .findOne({}, ["kitchenCategory"])

        const kitchenCategory = constants?.kitchenCategory

        if (!kitchenCategory) {
            throw new Error("No kitchen category is configured")
        }

        if (kitchenCategory.published_at == null) {
            throw new Error("The kitchen category must be published")
        }

        return kitchenCategory
    },
    async getDesignerRole() {
        const constants = await strapi
            .query("constants")
            .findOne({}, ["designerRole"])

        const designerRole = constants?.designerRole

        if (!designerRole) {
            throw new Error("No designer role is configured")
        }

        if (designerRole.published_at == null) {
            throw new Error("The designer role must be published")
        }

        return designerRole
    },
}
