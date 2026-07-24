"use strict"

const { z } = require("zod")
const {
    notifyKitchenAppointmentCancelled,
} = require("../../../services/notify-kitchen-appointment-cancelled")
const {
    notifyKitchenAppointmentCreated,
} = require("../../../services/notify-kitchen-appointment-created")

const timeRegex = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const dateRegex = /^\d{4}-\d{2}-\d{2}$/
const BUSINESS_TIME_ZONE =
    process.env.KITCHEN_APPOINTMENT_TIME_ZONE || "America/Havana"

const createAppointmentSchema = z
    .object({
        projectId: z
            .union([z.coerce.number().int().positive(), z.null()])
            .optional(),
        projectName: z.string().trim().min(1).optional().nullable(),
        clientName: z.string().trim().min(1).optional().nullable(),
        clientEmail: z.string().trim().email().optional().nullable(),
        clientPhone: z.string().trim().min(1).optional().nullable(),
        projectSummarySnapshot: z.any().optional().nullable(),
        origin: z
            .enum(["frontend_wizard", "backoffice", "legacy"])
            .default("frontend_wizard"),
        originMeta: z.record(z.any()).optional().nullable(),
        day: z.string().regex(dateRegex, "day must have YYYY-MM-DD format"),
        startTime: z.string().regex(timeRegex, "startTime must have HH:mm format"),
        note: z.string().trim().max(1000).optional().nullable(),
    })
    .superRefine((payload, ctx) => {
        if (payload.projectId) {
            return
        }

        const missingFields = [
            ["projectName", payload.projectName],
            ["clientName", payload.clientName],
            ["clientEmail", payload.clientEmail],
            ["clientPhone", payload.clientPhone],
        ].filter(([, value]) => !value)

        if (missingFields.length) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: [missingFields[0][0]],
                message: "Standalone appointment requires basic project and client data.",
            })
        }
    })

function pad(value) {
    return String(value).padStart(2, "0")
}

function getBusinessNowParts() {
    const formatter = new Intl.DateTimeFormat("en-CA", {
        timeZone: BUSINESS_TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
    })

    const parts = formatter.formatToParts(new Date())
    const values = Object.fromEntries(
        parts
            .filter((part) => part.type !== "literal")
            .map((part) => [part.type, part.value]),
    )

    return {
        year: values.year,
        month: values.month,
        day: values.day,
        hour: Number(values.hour || 0),
        minute: Number(values.minute || 0),
    }
}

function getTodayString() {
    const now = getBusinessNowParts()
    return `${now.year}-${now.month}-${now.day}`
}

function getCurrentMinutes() {
    const now = getBusinessNowParts()
    return now.hour * 60 + now.minute
}

function compareDayStrings(leftDay, rightDay) {
    if (leftDay === rightDay) {
        return 0
    }

    return leftDay < rightDay ? -1 : 1
}

function parseTimeToMinutes(value) {
    const [hours, minutes] = value.split(":").map(Number)
    return hours * 60 + minutes
}

function formatMinutesToTime(value) {
    const hours = Math.floor(value / 60)
    const minutes = value % 60
    return `${pad(hours)}:${pad(minutes)}`
}

function combineDayAndTime(day, time) {
    return new Date(`${day}T${time}:00`)
}

async function getRoleClaims(user) {
    const roleId =
        typeof user?.role === "object" ? user?.role?.id || null : user?.role || null

    if (!roleId) {
        return []
    }

    const role = await strapi
        .query("role", "users-permissions")
        .findOne({ id: roleId }, ["claims"])

    return Array.isArray(role?.claims) ? role.claims : []
}

async function hasKitchenProjectAction(user, allowedActions) {
    if (!user) {
        return false
    }

    const claims = await getRoleClaims(user)

    return claims.some(
        (claim) =>
            claim?.module === "kitchen-projects" &&
            Array.isArray(claim?.actions) &&
            claim.actions.some((action) => allowedActions.includes(action?.name)),
    )
}

async function userCanManageProject(project, user) {
    if (!user) {
        return false
    }

    if (project.user && Number(project.user.id) === Number(user.id)) {
        return true
    }

    return hasKitchenProjectAction(user, ["update"])
}

function userIsProjectOwner(project, user) {
    return Boolean(
        project?.user && Number(project.user.id) === Number(user?.id),
    )
}

function getUtcWeekday(day) {
    return new Date(`${day}T00:00:00.000Z`).getUTCDay()
}

function isWeekend(day) {
    const weekday = getUtcWeekday(day)
    return weekday === 0 || weekday === 6
}

function assertBusinessDay(day) {
    if (!dateRegex.test(day)) {
        throw new Error("La fecha seleccionada no es valida.")
    }

    if (day < getTodayString()) {
        throw new Error("No se pueden agendar citas en fechas pasadas.")
    }

    if (isWeekend(day)) {
        throw new Error("Las citas solo se aceptan de lunes a viernes.")
    }
}

function buildSlotStatus(day, settings, appointments) {
    const duration = Number(settings.appointment_duration_minutes || 0)
    const breakMinutes = Number(settings.break_minutes || 0)
    const workdayStart = parseTimeToMinutes(settings.workday_start_time)
    const workdayEnd = parseTimeToMinutes(settings.workday_end_time)
    const latestSlotStart = workdayEnd - duration
    const step = duration + breakMinutes
    const today = getTodayString()
    const currentMinutes = getCurrentMinutes()

    if (duration <= 0) {
        throw new Error("La duracion de la cita debe ser mayor que cero.")
    }

    if (workdayStart >= workdayEnd) {
        throw new Error("La jornada laboral configurada no es valida.")
    }

    const busyRanges = appointments
        .filter((appointment) => appointment.status !== "cancelado")
        .map((appointment) => {
        const start = parseTimeToMinutes(appointment.start_time)
        const appointmentDuration = Number(appointment.duration_minutes || duration)

        return {
            start,
            end: start + appointmentDuration,
        }
        })

    const isToday = day === today

    const slots = []
    for (let current = workdayStart; current <= latestSlotStart; current += step) {
        const slotEnd = current + duration
        const overlapsAppointment = busyRanges.some(
            (range) => current < range.end && slotEnd > range.start,
        )
        const isPastTime = isToday && current < currentMinutes

        slots.push({
            startTime: formatMinutesToTime(current),
            endTime: formatMinutesToTime(slotEnd),
            available: !overlapsAppointment && !isPastTime,
            disabledReason: isPastTime || overlapsAppointment ? "occupied" : null,
        })
    }

    return slots
}

function resolveCurrentStatus(entity) {
    if (entity?.status === "cancelado") {
        return "cancelado"
    }

    const today = getTodayString()
    const dayComparison = compareDayStrings(entity?.day, today)

    if (dayComparison > 0) {
        return "pendiente"
    }

    if (dayComparison < 0) {
        return "completada"
    }

    const durationMinutes = Number(entity?.duration_minutes || 0)
    const currentMinutes = getCurrentMinutes()
    const startMinutes = parseTimeToMinutes(entity.start_time)
    const endMinutes = startMinutes + durationMinutes

    if (currentMinutes < startMinutes) {
        return "pendiente"
    }

    if (currentMinutes >= endMinutes) {
        return "completada"
    }

    return "en_proceso"
}

function formatResponse(entity) {
    if (!entity) {
        return null
    }

    const project = entity?.kitchen_project

    return {
        id: entity.id,
        day: entity.day,
        startTime: entity.start_time,
        durationMinutes: Number(entity.duration_minutes || 0),
        note: entity.additional_note || "",
        status: entity.status || null,
        currentStatus: resolveCurrentStatus(entity),
        projectId:
            typeof project === "object" ? project?.id || null : project || null,
        projectName:
            entity.project_name || project?.name || project?.projectName || null,
        projectSummarySnapshot:
            entity.project_summary_snapshot || project?.summary_snapshot || null,
        clientName:
            entity.external_client_name ||
            project?.client_name ||
            project?.client?.name ||
            null,
        clientEmail:
            entity.external_client_email ||
            project?.client_email ||
            project?.client?.email ||
            null,
        clientPhone:
            entity.external_client_phone ||
            project?.client_phone ||
            project?.client?.phone ||
            null,
        origin: entity.origin || null,
        originMeta: entity.origin_meta || null,
        requestedByUserId: Number(entity.requested_by_id || 0) || null,
        isStandalone: !project,
        createdAt: entity.created_at,
        updatedAt: entity.updated_at,
    }
}

function formatPendingAppointmentResponse(entity) {
    const appointment = formatResponse(entity)
    const project = entity?.kitchen_project
    const standaloneProject = !project
        ? {
              id: null,
              name: appointment.projectName || "Proyecto sin nombre",
              clientName:
                  appointment.clientName ||
                  appointment.clientEmail ||
                  "Cliente no disponible",
              clientEmail: appointment.clientEmail || null,
              clientPhone: appointment.clientPhone || null,
              status: null,
              summarySnapshot: appointment.projectSummarySnapshot || null,
          }
        : null

    return {
        ...appointment,
        project:
            project && typeof project === "object"
                ? {
                      id: project.id,
                      name: project.projectName || project.name || "Proyecto sin nombre",
                      clientName:
                          project.client_name ||
                          project.client?.name ||
                          project.client_email ||
                          "Cliente no disponible",
                      clientEmail:
                          project.client_email || project.client?.email || null,
                      clientPhone:
                          project.client_phone || project.client?.phone || null,
                      status: project.status || null,
                      summarySnapshot: project.summary_snapshot || null,
                  }
                : standaloneProject,
    }
}

function hasStandaloneAppointmentAccess(appointment, user) {
    if (!user) {
        return false
    }

    if (Number(appointment?.requested_by_id || 0) === Number(user.id)) {
        return true
    }

    return hasKitchenProjectAction(user, ["update"])
}

module.exports = {
    validateCreatePayload(payload) {
        return createAppointmentSchema.parse(payload)
    },

    formatResponse,

    async listAppointments(user) {
        const canReadAll = await hasKitchenProjectAction(user, ["read", "update"])

        if (!canReadAll) {
            throw new Error("No puedes listar las citas de cocina.")
        }

        const entities = await strapi.query("kitchen-appointment").find(
            {
                _limit: -1,
                _sort: "day:ASC,start_time:ASC",
            },
            ["kitchen_project"],
        )

        return entities.map((entity) => formatPendingAppointmentResponse(entity))
    },

    async findByProjectId(projectId) {
        const entity = await strapi.query("kitchen-appointment").findOne(
            { kitchen_project: projectId },
            ["kitchen_project"],
        )

        return formatResponse(entity)
    },

    async listPendingAppointments(user) {
        const entities = await this.listAppointments(user)

        return entities
            .filter((entity) => {
                return (
                    entity.currentStatus === "pendiente" ||
                    entity.currentStatus === "en_proceso"
                )
            })
    },

    async getAvailabilityByDay(day) {
        assertBusinessDay(day)

        const settings = await strapi.services[
            "kitchen-appointment-settings"
        ].getSettings()

        const appointments = await strapi.query("kitchen-appointment").find(
            {
                day,
                _limit: -1,
                _sort: "start_time:ASC",
            },
            ["kitchen_project"],
        )

        const slots = buildSlotStatus(day, settings, appointments)

        return {
            day,
            settings,
            slots,
            appointments: appointments.map((appointment) => formatResponse(appointment)),
        }
    },

    async createAppointment(payload, user) {
        const input = createAppointmentSchema.parse(payload)
        assertBusinessDay(input.day)

        const hasProjectId = Number(input.projectId || 0) > 0
        const project = hasProjectId
            ? await strapi.services["kitchen-project"].findOne(
                  { id: input.projectId },
                  ["user"],
              )
            : null

        if (hasProjectId) {
            if (!project) {
                throw new Error("El proyecto de cocina no existe.")
            }

            if (!(await userCanManageProject(project, user))) {
                throw new Error("No puedes agendar una cita para este proyecto.")
            }
        }

        const existingAppointment = hasProjectId
            ? await strapi.query("kitchen-appointment").findOne(
                  { kitchen_project: input.projectId },
                  ["kitchen_project"],
              )
            : null

        if (existingAppointment && existingAppointment.status !== "cancelado") {
            throw new Error("Este proyecto ya tiene una cita programada.")
        }

        const availability = await this.getAvailabilityByDay(input.day)
        const selectedSlot = availability.slots.find(
            (slot) => slot.startTime === input.startTime,
        )

        if (!selectedSlot || !selectedSlot.available) {
            throw new Error("La hora seleccionada ya no esta disponible.")
        }

        let entity

        if (existingAppointment?.status === "cancelado") {
            entity = await strapi.query("kitchen-appointment").update(
                { id: existingAppointment.id },
                {
                    kitchen_project: hasProjectId ? input.projectId : null,
                    project_name: hasProjectId ? null : input.projectName?.trim() || null,
                    project_summary_snapshot: hasProjectId
                        ? null
                        : input.projectSummarySnapshot || null,
                    external_client_name: hasProjectId
                        ? null
                        : input.clientName?.trim() || null,
                    external_client_email: hasProjectId
                        ? null
                        : input.clientEmail?.trim() || null,
                    external_client_phone: hasProjectId
                        ? null
                        : input.clientPhone?.trim() || null,
                    origin: input.origin,
                    origin_meta: input.originMeta || null,
                    requested_by_id: user.id,
                    day: input.day,
                    start_time: input.startTime,
                    duration_minutes: Number(
                        availability.settings.appointment_duration_minutes,
                    ),
                    additional_note: input.note?.trim() || null,
                    status: null,
                },
            )
        } else {
            entity = await strapi.query("kitchen-appointment").create({
                kitchen_project: hasProjectId ? input.projectId : null,
                project_name: hasProjectId ? null : input.projectName?.trim() || null,
                project_summary_snapshot: hasProjectId
                    ? null
                    : input.projectSummarySnapshot || null,
                external_client_name: hasProjectId
                    ? null
                    : input.clientName?.trim() || null,
                external_client_email: hasProjectId
                    ? null
                    : input.clientEmail?.trim() || null,
                external_client_phone: hasProjectId
                    ? null
                    : input.clientPhone?.trim() || null,
                origin: input.origin,
                origin_meta: input.originMeta || null,
                requested_by_id: user.id,
                day: input.day,
                start_time: input.startTime,
                duration_minutes: Number(
                    availability.settings.appointment_duration_minutes,
                ),
                additional_note: input.note?.trim() || null,
                status: null,
            })
        }

        const populatedEntity = await strapi.query("kitchen-appointment").findOne(
            { id: entity.id },
            ["kitchen_project"],
        )

        await notifyKitchenAppointmentCreated(populatedEntity)

        return formatResponse(populatedEntity)
    },

    async cancelAppointment(appointmentId, user) {
        const entity = await strapi.query("kitchen-appointment").findOne(
            { id: appointmentId },
            ["kitchen_project", "kitchen_project.user"],
        )

        if (!entity) {
            throw new Error("La cita no existe.")
        }

        if (
            entity.kitchen_project
                ? !(await userCanManageProject(entity.kitchen_project, user))
                : !hasStandaloneAppointmentAccess(entity, user)
        ) {
            throw new Error("No puedes gestionar esta cita.")
        }

        if (resolveCurrentStatus(entity) === "completada") {
            throw new Error("No se puede cancelar una cita completada.")
        }

        const cancelledByClient = userIsProjectOwner(entity.kitchen_project, user)

        const updated = await strapi.query("kitchen-appointment").update(
            { id: appointmentId },
            { status: "cancelado" },
        )

        if (!cancelledByClient) {
            await notifyKitchenAppointmentCancelled(entity)
        }

        const populatedEntity = await strapi.query("kitchen-appointment").findOne(
            { id: updated.id },
            ["kitchen_project"],
        )

        return formatResponse(populatedEntity)
    },
}