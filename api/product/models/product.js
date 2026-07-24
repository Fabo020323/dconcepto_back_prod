'use strict';

const { calculateProductVolume } = require("../../../services/new-calculate-product-price");

module.exports = {
	lifecycles: {
		async beforeCreate(data) {
			await strapi.services.product.assignCalculatedPrices(data, {
				requireValidInput: true,
			})

			if (!data.volume) {
				const volume = calculateProductVolume(
					data.width,
					data.deep || data.long,
					data.height,
				)
				if (volume !== null) data.volume = volume
			}
		},
		async beforeUpdate(params, data) {
			const existingProduct = params.id
				? await strapi.services.product.findOne({ id: params.id })
				: null

			await strapi.services.product.assignCalculatedPrices(data, {
				existingProduct,
			})

			const effectiveVolume  = data.volume  ?? existingProduct?.volume
			const effectiveWidth   = data.width   ?? existingProduct?.width
			const effectiveDeep    = data.deep    ?? existingProduct?.deep
			const effectiveLong    = data.long    ?? existingProduct?.long
			const effectiveHeight  = data.height  ?? existingProduct?.height

			if (!effectiveVolume) {
				const volume = calculateProductVolume(
					effectiveWidth,
					effectiveDeep || effectiveLong,
					effectiveHeight,
				)
				if (volume !== null) data.volume = volume
			}
		},
	},
};
