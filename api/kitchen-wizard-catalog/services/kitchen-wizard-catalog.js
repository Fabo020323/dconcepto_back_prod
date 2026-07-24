'use strict';

const FURNITURE_SECTIONS = [
	'wall_cabinets',
	'base_cabinets',
	'tower_cabinets',
];

const APPLIANCE_FAMILIES = ['stove', 'hood', 'oven', 'microwave'];

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);

const buildGeneratedId = value => {
	if (typeof value !== 'string') {
		return null;
	}

	const generatedId = value
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.replace(/-{2,}/g, '-');

	return generatedId || null;
};

const readString = value => {
	if (typeof value !== 'string') {
		return null;
	}

	const trimmedValue = value.trim();
	return trimmedValue.length > 0 ? trimmedValue : null;
};

const pickString = (value, keys) => {
	if (!isRecord(value)) {
		return null;
	}

	for (const key of keys) {
		const currentValue = readString(value[key]);
		if (currentValue) {
			return currentValue;
		}
	}

	return null;
};

const serializeOption = value => {
	const label = pickString(value, ['label', 'name']);
	const optionId = pickString(value, ['optionId', 'id']) || buildGeneratedId(label);

	if (!optionId || !label) {
		return null;
	}

	return {
		id: optionId,
		label,
		type: pickString(value, ['type']),
		description: pickString(value, ['description']),
		imageUrl: pickString(value, ['imageUrl', 'image_url']),
		code: pickString(value, ['code']),
		series: pickString(value, ['series']),
		color: pickString(value, ['color']),
		group: pickString(value, ['group']),
		previewColor: pickString(value, ['previewColor', 'preview_color']),
		previewStyle: pickString(value, ['previewStyle', 'preview_style']),
	};
};

const serializeOptionArray = value => {
	if (!Array.isArray(value)) {
		return [];
	}

	return value
		.map(serializeOption)
		.filter(Boolean);
};

const serializeFrontOption = value => {
	const label = pickString(value, ['label', 'name']);
	const optionId = pickString(value, ['optionId', 'id']) || buildGeneratedId(label);

	if (!optionId || !label) {
		return null;
	}

	return {
		id: optionId,
		label,
		color: pickString(value, ['color']),
		imageUrl: pickString(value, ['imageUrl', 'image_url']),
	};
};

const serializeFrontOptionArray = value => {
	if (!Array.isArray(value)) {
		return [];
	}

	return value
		.map(serializeFrontOption)
		.filter(Boolean);
};

const deserializeOption = (value, fallbackGroup) => {
	const label = pickString(value, ['label', 'name']);
	const optionId = pickString(value, ['id', 'optionId']) || buildGeneratedId(label);

	if (!optionId || !label) {
		return null;
	}

	const option = {
		optionId,
		label,
	};

	const type = pickString(value, ['type']) || fallbackGroup;
	const description = pickString(value, ['description']);
	const imageUrl = pickString(value, ['imageUrl', 'image_url']);
	const code = pickString(value, ['code']);
	const series = pickString(value, ['series']);
	const color = pickString(value, ['color']);
	const group = pickString(value, ['group']) || fallbackGroup;
	const previewColor = pickString(value, ['previewColor', 'preview_color']);
	const previewStyle = pickString(value, ['previewStyle', 'preview_style']);

	if (type) {
		option.type = type;
	}
	if (description) {
		option.description = description;
	}
	if (imageUrl) {
		option.imageUrl = imageUrl;
	}
	if (code) {
		option.code = code;
	}
	if (series) {
		option.series = series;
	}
	if (color) {
		option.color = color;
	}
	if (group) {
		option.group = group;
	}
	if (previewColor) {
		option.previewColor = previewColor;
	}
	if (previewStyle) {
		option.previewStyle = previewStyle;
	}

	return option;
};

const deserializeOptionArray = (value, fallbackGroup) => {
	if (!Array.isArray(value)) {
		return [];
	}

	return value
		.map(option => deserializeOption(option, fallbackGroup))
		.filter(Boolean);
};

const deserializeFrontOption = value => {
	const label = pickString(value, ['label', 'name']);
	const optionId = pickString(value, ['id', 'optionId']) || buildGeneratedId(label);

	if (!optionId || !label) {
		return null;
	}

	const option = {
		optionId,
		label,
	};

	const color = pickString(value, ['color']);
	const imageUrl = pickString(value, ['imageUrl', 'image_url']);
	if (color) {
		option.color = color;
	}
	if (imageUrl) {
		option.imageUrl = imageUrl;
	}

	return option;
};

const deserializeFrontOptionArray = value => {
	if (!Array.isArray(value)) {
		return [];
	}

	return value
		.map(deserializeFrontOption)
		.filter(Boolean);
};

const serializeDepthOptions = value => {
	if (!Array.isArray(value)) {
		return [];
	}

	return value
		.map(item => (isRecord(item) && Number.isFinite(item.value) ? item.value : null))
		.filter(Number.isFinite);
};

const deserializeDepthOptions = value => {
	if (!Array.isArray(value)) {
		return [];
	}

	return value
		.map(item => {
			if (typeof item === 'number' && Number.isFinite(item)) {
				return { value: item };
			}

			if (isRecord(item) && typeof item.value === 'number' && Number.isFinite(item.value)) {
				return { value: item.value };
			}

			return null;
		})
		.filter(Boolean);
};

const serializeExtraOptionGroup = value => {
	const slot = pickString(value, ['slot']);
	if (!slot) {
		return null;
	}

	return {
		slot,
		title: pickString(value, ['title']),
		options: serializeOptionArray(value.options),
	};
};

const serializeExtraOptionGroups = value => {
	if (!Array.isArray(value)) {
		return [];
	}

	return value
		.map(serializeExtraOptionGroup)
		.filter(Boolean);
};

const deserializeExtraOptionGroup = value => {
	const slot = pickString(value, ['slot']);
	if (!slot) {
		return null;
	}

	const group = {
		slot,
		options: deserializeOptionArray(isRecord(value) ? value.options : null, slot),
	};

	const title = pickString(value, ['title']);
	if (title) {
		group.title = title;
	}

	return group;
};

const deserializeExtraOptionGroups = value => {
	if (!Array.isArray(value)) {
		return [];
	}

	return value
		.map(deserializeExtraOptionGroup)
		.filter(Boolean);
};

const serializeShapeCatalog = value => {
	if (!isRecord(value)) {
		return null;
	}

	return {
		title: pickString(value, ['title']),
		description: pickString(value, ['description']),
		shapeOptions: serializeOptionArray(value.shapeOptions),
	};
};

const deserializeShapeCatalog = value => {
	if (!isRecord(value)) {
		return null;
	}

	return {
		title: pickString(value, ['title']),
		description: pickString(value, ['description']),
		shapeOptions: deserializeOptionArray(value.shapeOptions, 'shape'),
	};
};

const serializeFurnitureSection = value => {
	if (!isRecord(value)) {
		return null;
	}

	return {
		title: pickString(value, ['title']),
		description: pickString(value, ['description']),
		depthOptions: serializeDepthOptions(value.depthOptions),
		layoutOptions: serializeOptionArray(value.layoutOptions),
		lightingOptions: serializeOptionArray(value.lightingOptions),
		extraOptionGroups: serializeExtraOptionGroups(value.extraOptionGroups),
	};
};

const deserializeFurnitureSection = value => {
	if (!isRecord(value)) {
		return null;
	}

	const section = {
		depthOptions: deserializeDepthOptions(value.depthOptions),
		layoutOptions: deserializeOptionArray(value.layoutOptions, 'layout'),
		lightingOptions: deserializeOptionArray(value.lightingOptions, 'lighting'),
		extraOptionGroups: deserializeExtraOptionGroups(value.extraOptionGroups),
	};

	const title = pickString(value, ['title']);
	const description = pickString(value, ['description']);

	if (title) {
		section.title = title;
	}
	if (description) {
		section.description = description;
	}

	return section;
};

const serializeFurnitureCatalog = value => {
	if (!isRecord(value)) {
		return null;
	}

	return FURNITURE_SECTIONS.reduce((catalog, sectionKey) => {
		catalog[sectionKey] = serializeFurnitureSection(value[sectionKey]);
		return catalog;
	}, {});
};

const deserializeFurnitureCatalog = value => {
	if (!isRecord(value)) {
		return null;
	}

	return FURNITURE_SECTIONS.reduce((catalog, sectionKey) => {
		catalog[sectionKey] = deserializeFurnitureSection(value[sectionKey]);
		return catalog;
	}, {});
};

const serializeApplianceCatalog = value => {
	if (!isRecord(value)) {
		return null;
	}

	return APPLIANCE_FAMILIES.reduce((catalog, family) => {
		catalog[family] = serializeOptionArray(value[family]);
		return catalog;
	}, {});
};

const deserializeApplianceCatalog = value => {
	if (!isRecord(value)) {
		return null;
	}

	return APPLIANCE_FAMILIES.reduce((catalog, family) => {
		catalog[family] = deserializeOptionArray(value[family], 'appliance');
		return catalog;
	}, {});
};

const serializeCountertopCatalog = value => {
	if (!isRecord(value)) {
		return null;
	}

	const optionsByMaterial = Array.isArray(value.optionsByMaterial)
		? value.optionsByMaterial.reduce((entries, entry) => {
			const materialId = pickString(entry, ['materialId']);
			if (materialId) {
				entries[materialId] = serializeOptionArray(entry.options);
			}
			return entries;
		}, {})
		: {};

	return {
		materials: serializeOptionArray(value.materials),
		optionsByMaterial,
	};
};

const deserializeCountertopCatalog = value => {
	if (!isRecord(value)) {
		return null;
	}

	const rawOptionsByMaterial = isRecord(value.optionsByMaterial)
		? value.optionsByMaterial
		: {};

	return {
		materials: deserializeOptionArray(value.materials, 'material'),
		optionsByMaterial: Object.entries(rawOptionsByMaterial)
			.map(([materialId, options]) => ({
				materialId,
				options: deserializeOptionArray(options, 'countertop'),
			}))
			.filter(entry => entry.options.length > 0),
	};
};

const serializeSinkCatalog = value => {
	if (!isRecord(value)) {
		return null;
	}

	return {
		sinkOptions: serializeOptionArray(value.sinkOptions),
		faucetOptions: serializeOptionArray(value.faucetOptions),
	};
};

const deserializeSinkCatalog = value => {
	if (!isRecord(value)) {
		return null;
	}

	return {
		sinkOptions: deserializeOptionArray(value.sinkOptions, 'sink'),
		faucetOptions: deserializeOptionArray(value.faucetOptions, 'faucet'),
	};
};

module.exports = {
	serializeCatalog(entity) {
		if (!entity) {
			return {
				furniture_catalog: null,
				appliance_catalog: null,
				countertop_catalog: null,
				shape_catalog: null,
				sink_catalog: null,
			};
		}

		return {
			id: entity.id,
			created_at: entity.created_at,
			updated_at: entity.updated_at,
			published_at: entity.published_at,
			furniture_catalog: serializeFurnitureCatalog(entity.furniture_catalog),
			appliance_catalog: serializeApplianceCatalog(entity.appliance_catalog),
			countertop_catalog: serializeCountertopCatalog(entity.countertop_catalog),
			shape_catalog: serializeShapeCatalog(entity.shape_catalog),
			sink_catalog: serializeSinkCatalog(entity.sink_catalog),
		};
	},

	deserializeCatalog(data = {}) {
		return {
			furniture_catalog: deserializeFurnitureCatalog(data.furniture_catalog),
			appliance_catalog: deserializeApplianceCatalog(data.appliance_catalog),
			countertop_catalog: deserializeCountertopCatalog(data.countertop_catalog),
				shape_catalog: deserializeShapeCatalog(data.shape_catalog),
			sink_catalog: deserializeSinkCatalog(data.sink_catalog),
		};
	},
};