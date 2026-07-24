"use strict"

/**
 * Read the documentation (https://strapi.io/documentation/developer-docs/latest/development/backend-customization.html#core-controllers)
 * to customize this controller
 */

const { sanitizeEntity } = require("strapi-utils")

module.exports = {
    async find() {
        const barPerfils = await strapi.services[
            "grilles-and-ironworks-bar-perfil"
        ].find({
            _limit: -1,
        })
        const entity = await strapi.services["grilles-page"].find()
        entity.grilles_bar_perfils = barPerfils.map(
            ({ grilles_projects: _, ...rest }) => rest,
        )
        return sanitizeEntity(entity, { model: strapi.models["grilles-page"] })
    },
}
