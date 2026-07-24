"use strict"

/**
 * Read the documentation (https://strapi.io/documentation/developer-docs/latest/development/backend-customization.html#core-controllers)
 * to customize this controller
 */

module.exports = {
	async publicGallery(ctx) {
		return ctx.send(
			await strapi.services[
				"grilles-and-ironworks-project"
			].findPublicGallery(ctx.query),
		)
	},

	async publicGalleryById(ctx) {
		const entity = await strapi.services[
			"grilles-and-ironworks-project"
		].findPublicGalleryById(ctx.params.id)

		if (!entity) {
			return ctx.notFound("Grilles project not found")
		}

		return ctx.send(entity)
	},
}
