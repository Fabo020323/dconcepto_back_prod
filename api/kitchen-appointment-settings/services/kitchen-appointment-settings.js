"use strict"

const { z } = require("zod")

const timeRegex = /^(?:[01]\d|2[0-3]):[0-5]\d$/

const settingsSchema = z
    .object({
        appointment_duration_minutes: z.coerce.number().int().positive(),
        break_minutes: z.coerce.number().int().min(0),
        workday_start_time: z.string().regex(timeRegex),
        workday_end_time: z.string().regex(timeRegex),
    })
    .superRefine((value, ctx) => {
        const [startHour, startMinute] = value.workday_start_time
            .split(":")
            .map(Number)
        const [endHour, endMinute] = value.workday_end_time
            .split(":")
            .map(Number)
        const start = startHour * 60 + startMinute
        const end = endHour * 60 + endMinute

        if (start >= end) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "workday_end_time must be later than workday_start_time",
                path: ["workday_end_time"],
            })
        }
    })

const DEFAULT_SETTINGS = {
    appointment_duration_minutes: 60,
    break_minutes: 0,
    workday_start_time: "09:00",
    workday_end_time: "17:00",
}

function normalizeSettings(entity) {
    return settingsSchema.parse({
        appointment_duration_minutes:
            entity?.appointment_duration_minutes ??
            DEFAULT_SETTINGS.appointment_duration_minutes,
        break_minutes: entity?.break_minutes ?? DEFAULT_SETTINGS.break_minutes,
        workday_start_time:
            entity?.workday_start_time ?? DEFAULT_SETTINGS.workday_start_time,
        workday_end_time:
            entity?.workday_end_time ?? DEFAULT_SETTINGS.workday_end_time,
    })
}

module.exports = {
    validatePayload(payload) {
        return settingsSchema.parse(payload)
    },

    async getSettingsEntity() {
        const query = strapi.query("kitchen-appointment-settings")
        let entity = await query.findOne({})

        if (!entity) {
            entity = await query.create(DEFAULT_SETTINGS)
        }

        return entity
    },

    async getSettings() {
        const entity = await this.getSettingsEntity()
        return normalizeSettings(entity)
    },

    async updateSettings(payload) {
        const data = settingsSchema.parse(payload)
        const entity = await this.getSettingsEntity()

        const updatedEntity = await strapi
            .query("kitchen-appointment-settings")
            .update({ id: entity.id }, data)

        return normalizeSettings(updatedEntity)
    },
}