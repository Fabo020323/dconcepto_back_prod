'use strict';

const publicGalleryPopulateFields = [
	'user',
	'grilles_project_items',
	'grilles_project_items.grilles_component',
	'grilles_project_items.dimensions',
];

const grillesColorLabels = {
	white: 'Blanco',
	gray: 'Gris',
	black: 'Negro',
};

function normalizeImage(image) {
	if (!image || !image.url) {
		return null;
	}

	return {
		id: image.id,
		url: image.url,
		name: image.name || null,
		alternativeText: image.alternativeText || null,
	};
}

function normalizeDimensionValue(value) {
	const normalized = Number(value || 0);
	return Number.isFinite(normalized) ? normalized : 0;
}

function formatMeters(value) {
	if (!Number.isFinite(value) || value <= 0) {
		return null;
	}

	return `${value.toFixed(value % 1 === 0 ? 0 : 2)} m`;
}

function formatArea(value) {
	if (!Number.isFinite(value) || value <= 0) {
		return null;
	}

	return `${value.toFixed(value % 1 === 0 ? 0 : 2)} m2`;
}

function uniqueValues(values) {
	return [...new Set(values.filter(Boolean))];
}

function buildProjectTitle(entity, items) {
	const componentNames = uniqueValues(
		items.map((item) => item?.componentName).filter(Boolean),
	);

	if (componentNames.length === 1) {
		return componentNames[0];
	}

	if (componentNames.length > 1) {
		return `Proyecto de rejas ${entity.id}`;
	}

	return `Proyecto de rejas ${entity.id}`;
}

function buildProjectExcerpt(items, metrics) {
	const parts = [];

	if (metrics.solutionCount > 0) {
		parts.push(
			`${metrics.solutionCount} ${
				metrics.solutionCount === 1 ? 'solución' : 'soluciones'
			}`,
		);
	}

	if (metrics.totalModules > 0) {
		parts.push(
			`${metrics.totalModules} ${
				metrics.totalModules === 1 ? 'módulo' : 'módulos'
			}`,
		);
	}

	if (metrics.hasMotorized) {
		parts.push('opción motorizada');
	}

	if (metrics.colorVariants.length > 0) {
		parts.push(`acabados ${metrics.colorVariants.join(', ').toLowerCase()}`);
	}

	if (parts.length > 0) {
		return `Composición de rejas con ${parts.join(', ')}.`;
	}

	const firstComponentName = items[0]?.componentName;
	if (firstComponentName) {
		return `Proyecto de rejas diseñado alrededor de ${firstComponentName}.`;
	}

	return 'Proyecto de rejas diseñado por Conceptos.';
}

function formatProjectItem(item, index) {
	const component = item?.grilles_component;
	const dimensions = item?.dimensions || {};
	const width = normalizeDimensionValue(dimensions.width);
	const height = normalizeDimensionValue(dimensions.height);
	const area = width > 0 && height > 0 ? width * height : 0;
	const colorLabel = item?.color ? grillesColorLabels[item.color] || item.color : null;

	return {
		id: Number(item?.id || index + 1),
		title: component?.name || `Solución ${index + 1}`,
		componentName: component?.name || null,
		image: normalizeImage(component?.image),
		modules: Number(item?.modules || 0),
		motorized: Boolean(item?.motorized),
		color: item?.color || null,
		colorLabel,
		dimensions: {
			width,
			height,
			area,
			widthLabel: formatMeters(width),
			heightLabel: formatMeters(height),
			areaLabel: formatArea(area),
		},
		bullets: [
			Number(item?.modules || 0) > 0
				? `${Number(item.modules)} ${Number(item.modules) === 1 ? 'módulo' : 'módulos'}`
				: null,
			width > 0 && height > 0 ? `${formatMeters(width)} x ${formatMeters(height)}` : null,
			item?.motorized ? 'Motorizado' : null,
			colorLabel ? `Acabado ${colorLabel.toLowerCase()}` : null,
		].filter(Boolean),
	};
}

function buildProjectMetrics(items) {
	const totalModules = items.reduce(
		(sum, item) => sum + Number(item?.modules || 0),
		0,
	);
	const widthValues = items.map((item) => item?.dimensions?.width || 0);
	const heightValues = items.map((item) => item?.dimensions?.height || 0);
	const totalArea = items.reduce(
		(sum, item) => {
			const width = normalizeDimensionValue(item?.dimensions?.width);
			const height = normalizeDimensionValue(item?.dimensions?.height);

			return sum + (width > 0 && height > 0 ? width * height : 0);
		},
		0,
	);
	const motorizedCount = items.filter((item) => item?.motorized).length;
	const colorVariants = uniqueValues(items.map((item) => item?.colorLabel));

	return {
		solutionCount: items.length,
		totalModules,
		motorizedCount,
		hasMotorized: motorizedCount > 0,
		colorVariants,
		maxWidth: Math.max(0, ...widthValues),
		maxHeight: Math.max(0, ...heightValues),
		totalArea,
		maxWidthLabel: formatMeters(Math.max(0, ...widthValues)),
		maxHeightLabel: formatMeters(Math.max(0, ...heightValues)),
		totalAreaLabel: formatArea(totalArea),
	};
}

function buildProjectDescription(items, metrics) {
	const summary = [
		metrics.solutionCount > 0
			? `${metrics.solutionCount} ${
					metrics.solutionCount === 1 ? 'solución' : 'soluciones'
				} principales`
			: null,
		metrics.totalModules > 0
			? `${metrics.totalModules} ${
					metrics.totalModules === 1 ? 'módulo' : 'módulos'
				} instalados`
			: null,
		metrics.totalAreaLabel ? `${metrics.totalAreaLabel} aproximados de cobertura` : null,
		metrics.hasMotorized ? 'Incluye configuraciones motorizadas' : null,
	].filter(Boolean);

	if (summary.length === 0) {
		return 'Proyecto de rejas configurado con soluciones personalizadas.';
	}

	return `Proyecto configurado con ${summary.join(', ')}.`;
}

function formatPublicGalleryProject(entity) {
	if (!entity) {
		return entity;
	}

	const items = (entity.grilles_project_items || []).map((item, index) =>
		formatProjectItem(item, index),
	);
	const metrics = buildProjectMetrics(items);
	const gallery = uniqueValues(
		items.map((item) => item?.image?.url).filter(Boolean),
	)
		.map((url) => items.find((item) => item?.image?.url === url)?.image)
		.filter(Boolean);
	const mainImage = gallery[0] || null;
	const tags = uniqueValues(items.map((item) => item?.componentName)).slice(0, 5);

	return {
		id: entity.id,
		title: buildProjectTitle(entity, items),
		excerpt: buildProjectExcerpt(items, metrics),
		description: buildProjectDescription(items, metrics),
		created_at: entity.created_at,
		updated_at: entity.updated_at,
		mainImage,
		gallery,
		tags,
		metrics,
		items,
	};
}

async function findPublishedProjectById(id) {
	const entity = await strapi.query('grilles-and-ironworks-project').findOne(
		{
			id,
			published_at_null: false,
		},
		publicGalleryPopulateFields,
	);

	return formatPublicGalleryProject(entity);
}

async function findPublishedProjects(query = {}) {
	const entities = await strapi.query('grilles-and-ironworks-project').find(
		{
			...query,
			_sort: query._sort || 'created_at:DESC',
			published_at_null: false,
		},
		publicGalleryPopulateFields,
	);

	return entities.map(formatPublicGalleryProject);
}

module.exports = {
	getPublicGalleryPopulateFields() {
		return publicGalleryPopulateFields;
	},

	formatPublicGalleryProject,

	async findPublicGallery(query = {}) {
		return findPublishedProjects(query);
	},

	async findPublicGalleryById(id) {
		return findPublishedProjectById(id);
	},
};
