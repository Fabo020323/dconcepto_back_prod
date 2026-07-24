"use strict"

const MARKUP = 1.2

const thematics = [
	{
		key: "externalAreas",
		label: "Áreas Exteriores",
		areas: [
			{ key: "ranchones", label: "Ranchones" },
			{ key: "gardens", label: "Jardines" },
			{ key: "patios", label: "Patios" },
			{ key: "terraces", label: "Terrazas" },
			{ key: "pools", label: "Piscinas" },
		],
		locals: [
			{ key: "hasta_2", label: "Hasta 2" },
			{ key: "entre_2_y_4", label: "Entre 2 y 4" },
			{ key: "mas_de_4", label: "Más de 4 espacios" },
		],
		spaces: [
			{ key: "menor_25m2", label: "Menor de 25m2", min: 100, max: 150 },
			{ key: "entre_25_50m2", label: "Entre 25-50m2", min: 100, max: 180 },
			{ key: "entre_50_100m2", label: "Entre 50-100m2", min: 180, max: 220 },
			{ key: "mayor_100m2", label: "Mayor de 100m2", min: 200, max: 300 },
		],
	},
	{
		key: "house",
		label: "Vivienda",
		areas: [
			{ key: "detachedHouse", label: "Casa independiente" },
			{ key: "apartment", label: "Apartamento" },
			{ key: "studioLoft", label: "Studio/Loft" },
		],
		locals: [
			{ key: "hasta_5", label: "Hasta 5" },
			{ key: "entre_5_y_7", label: "Entre 5 y 7" },
			{ key: "entre_7_y_9", label: "Entre 7 y 9" },
			{ key: "mas_de_9", label: "Más de 9 espacios" },
		],
		spaces: [
			{ key: "menor_60m2", label: "Menor de 60m2", min: 250, max: 350 },
			{ key: "entre_60_80m2", label: "Entre 60-80m2", min: 300, max: 400 },
			{ key: "entre_80_100m2", label: "Entre 80-100m2", min: 400, max: 550 },
			{ key: "entre_100_150m2", label: "Entre 100-150m2", min: 500, max: 650 },
			{ key: "mayor_150m2", label: "Mayor de 150m2", min: 650, max: 1200 },
		],
	},
	{
		key: "gastronomy",
		label: "Gastronomía",
		areas: [
			{ key: "cafeteriaSnack", label: "Cafetería/Snack" },
			{ key: "bar", label: "Bar" },
			{ key: "restaurant", label: "Restaurante" },
			{ key: "skybar", label: "Skybar" },
			{ key: "iceCreamShopBakery", label: "Heladería/Dulcería" },
		],
		locals: [
			{ key: "hasta_4", label: "Hasta 4" },
			{ key: "entre_4_y_6", label: "Entre 4 y 6" },
			{ key: "mas_de_6", label: "Más de 6 espacios" },
		],
		spaces: [
			{ key: "menor_30m2", label: "Menor de 30m2", min: 100, max: 200 },
			{ key: "entre_30_70m2", label: "Entre 30-70m2", min: 200, max: 350 },
			{ key: "entre_70_100m2", label: "Entre 70-100m2", min: 350, max: 600 },
			{ key: "mayor_100m2", label: "Mayor de 100m2", min: 600, max: 1200 },
		],
	},
	{
		key: "docent",
		label: "Docente",
		areas: [
			{ key: "classroom", label: "Aula" },
			{ key: "workshop", label: "Taller" },
			{ key: "laboratory", label: "Laboratorio" },
			{ key: "garden", label: "Jardín" },
		],
		locals: [
			{ key: "hasta_4", label: "Hasta 4" },
			{ key: "entre_4_y_6", label: "Entre 4 y 6" },
			{ key: "mas_de_6", label: "Más de 6 espacios" },
		],
		spaces: [
			{ key: "menor_20m2", label: "Menor de 20m2", min: 80, max: 150 },
			{ key: "entre_20_60m2", label: "Entre 20-60m2", min: 80, max: 240 },
			{ key: "entre_60_100m2", label: "Entre 60-100m2", min: 240, max: 400 },
			{ key: "mayor_100m2", label: "Mayor de 100m2", min: 400, max: 850 },
		],
	},
]

const locations = [
	{ key: "centro_ciudad", label: "Centro Ciudad", value: 10 },
	{ key: "habana_este", label: "Habana del este", value: 20 },
	{
		key: "oeste_capital",
		label: "Oeste de la capital (Bauta, Santa Fe)",
		value: 15,
	},
]

const styles = [
	{ key: "colonial", label: "Colonial", value: 1.5 },
	{ key: "moderno", label: "Moderno", value: 1.1 },
	{ key: "contemporaneo", label: "Contemporáneo", value: 1.3 },
]

const specialties = [
	{ key: "diseno_interiores", label: "Diseño de interiores", value: 1.3 },
	{ key: "arquitectura", label: "Arquitectura", value: 1 },
	{ key: "ingenieria_civil", label: "Ingeniería civil", value: 1.2 },
	{
		key: "ingenieria_hidraulica",
		label: "Ingeniería hidráulica/Sanitaria",
		value: 1.2,
	},
	{ key: "ingenieria_electrica", label: "Ingeniería eléctrica", value: 1.3 },
	{ key: "otras", label: "Otras", value: 1.3 },
]

const phases = [
	{ key: "levantamiento", label: "Levantamiento", value: 1 },
	{ key: "idea_conceptual", label: "Idea conceptual", value: 1 },
	{
		key: "proyecto_tecnico",
		label: "Proyecto técnico ejecutivo",
		value: 1.03,
	},
	{ key: "presupuesto_obra", label: "Presupuesto de obra", value: 1.02 },
	{ key: "asistencia_tecnica", label: "Asistencia técnica", value: 1.02 },
]

function calculateDesignPrice({
	thematic,
	space,
	location,
	style,
	specialties: specKeys,
	phases: phaseKeys,
}) {
	const thematicConfig = thematics.find((t) => t.key === thematic)
	const spaceConfig = thematicConfig?.spaces.find((s) => s.key === space)
	if (!spaceConfig) throw new Error("Invalid thematic/space")

	const spacesAverage = (spaceConfig.min + spaceConfig.max) / 2

	const specConst = (specKeys || []).reduce((prev, key) => {
		const s = specialties.find((x) => x.key === key)
		return prev * (s?.value ?? 1)
	}, 1)

	const phaseConst = (phaseKeys || []).reduce((prev, key) => {
		const p = phases.find((x) => x.key === key)
		return prev * (p?.value ?? 1)
	}, 1)

	const styleValue = styles.find((s) => s.key === style)?.value ?? 0
	const locationValue = locations.find((l) => l.key === location)?.value ?? 0

	const calc =
		spacesAverage * specConst * phaseConst * styleValue + locationValue
	return Number(calc * MARKUP).toFixed(2)
}

function resolveLabels({
	thematic,
	area,
	local,
	space,
	location,
	style,
	specialties: specKeys,
	phases: phaseKeys,
}) {
	const t = thematics.find((x) => x.key === thematic)
	return {
		Topic: t?.label ?? thematic,
		Place: t?.areas?.find((a) => a.key === area)?.label ?? area,
		LocalsCount: t?.locals?.find((l) => l.key === local)?.label ?? local,
		Spaces: t?.spaces?.find((s) => s.key === space)?.label ?? space,
		Location: locations.find((l) => l.key === location)?.label ?? location,
		ArchitecturalStyle:
			styles.find((s) => s.key === style)?.label ?? style,
		SpecialtysToHire: (specKeys || []).map((k) => ({
			Specialty: specialties.find((s) => s.key === k)?.label ?? k,
		})),
		ProjectStages: (phaseKeys || []).map((k) => ({
			Stage: phases.find((p) => p.key === k)?.label ?? k,
		})),
	}
}

module.exports = {
	calculateDesignPrice,
	resolveLabels,
	thematics,
	locations,
	styles,
	specialties,
	phases,
}
