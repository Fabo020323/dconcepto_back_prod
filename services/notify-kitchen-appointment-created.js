const { sendEmail } = require("./send-email-service")

function formatAppointmentDay(day) {
    return new Intl.DateTimeFormat("es-ES", {
        timeZone: "UTC",
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
    }).format(new Date(`${day}T00:00:00.000Z`))
}

function getAppointmentSource(appointment) {
    const project = appointment?.kitchen_project

    if (project && typeof project === "object") {
        return {
            projectName: project.name || project.projectName || `Proyecto #${project.id}`,
            clientName:
                project.client_name ||
                project.client?.name ||
                project.client_email ||
                "cliente",
            clientEmail: project.client_email || project.client?.email || null,
            clientPhone: project.client_phone || project.client?.phone || null,
            summarySnapshot: project.summary_snapshot || null,
        }
    }

    return {
        projectName: appointment?.project_name || "Proyecto de cocina",
        clientName:
            appointment?.external_client_name || appointment?.client_name || "cliente",
        clientEmail:
            appointment?.external_client_email || appointment?.client_email || null,
        clientPhone:
            appointment?.external_client_phone || appointment?.client_phone || null,
        summarySnapshot: appointment?.project_summary_snapshot || null,
    }
}

function buildEmailHtml({ clientName, projectName, dayLabel, startTime, summarySnapshot }) {
    const summarySections = Array.isArray(summarySnapshot?.sections)
        ? summarySnapshot.sections
        : []

    const sectionsHtml = summarySections.length
        ? `
            <h3 style="margin: 20px 0 8px;">Resumen</h3>
            <ul style="padding-left: 18px; margin: 0;">
                ${summarySections
                    .map(
                        (section) => `
                            <li style="margin-bottom: 10px;">
                                <strong>${section.title || "Sección"}</strong>
                                ${Array.isArray(section.bullets) && section.bullets.length
                                    ? `<ul style="padding-left: 18px; margin: 6px 0 0;">${section.bullets
                                          .map((bullet) => `<li>${bullet}</li>`)
                                          .join("")}</ul>`
                                    : ""}
                            </li>
                        `,
                    )
                    .join("")}
            </ul>
        `
        : ""

    return `
        <div style="font-family: Arial, sans-serif; color: #111827; line-height: 1.6;">
            <h2 style="margin-bottom: 16px;">Nueva cita de cocina</h2>
            <p>Hola,</p>
            <p>
                Se programó cita para <strong>${projectName}</strong> de <strong>${clientName}</strong>
                el <strong>${dayLabel}</strong> a las <strong>${startTime}</strong>.
            </p>
            ${sectionsHtml}
            <p>Equipo de D'Conceptos.</p>
        </div>
    `
}

async function getDesignerUsers(designerRoleId) {
    return strapi.query("user", "users-permissions").find({
        role: designerRoleId,
        _limit: -1,
    })
}

module.exports = {
    async notifyKitchenAppointmentCreated(appointment) {
        try {
            if (!appointment) {
                return
            }

            let designerRole = null

            try {
                designerRole = await strapi.services.constants.getDesignerRole()
            } catch (error) {
                strapi.log.warn(
                    `Skipping kitchen appointment creation notification: ${error.message}`,
                )
                return
            }

            if (!designerRole?.id) {
                strapi.log.warn(
                    "Skipping kitchen appointment creation notification: designer role is not configured.",
                )
                return
            }

            const designers = await getDesignerUsers(designerRole.id)
            const source = getAppointmentSource(appointment)
            const dayLabel = formatAppointmentDay(appointment.day)
            const sender = process.env.EMAIL_USER
            const creatorId = Number(appointment.requested_by_id || 0) || null

            const recipients = (Array.isArray(designers) ? designers : []).filter(
                (designer) => Number(designer.id) !== creatorId,
            )

            if (!recipients.length) {
                return
            }

            const description = `Nueva cita para ${source.projectName} programada el ${dayLabel} a las ${appointment.start_time}.`
            const html = buildEmailHtml({
                clientName: source.clientName,
                projectName: source.projectName,
                dayLabel,
                startTime: appointment.start_time,
                summarySnapshot: source.summarySnapshot,
            })

            const notificationPromises = recipients.map((designer) =>
                strapi.services.notification.create({
                    title: "Nueva cita de cocina",
                    description,
                    link: "/services/kitchen-projects/appointments",
                    user: designer.id,
                }),
            )

            const emailPromises = sender
                ? recipients
                      .filter((designer) => Boolean(designer.email))
                      .map((designer) =>
                          sendEmail(
                              sender,
                              designer.email,
                              "Nueva cita de cocina",
                              html,
                          ),
                      )
                : []

            const results = await Promise.allSettled([
                ...notificationPromises,
                ...emailPromises,
            ])

            results.forEach((result) => {
                if (result.status === "rejected") {
                    strapi.log.error(
                        "Failed to notify kitchen appointment creation",
                        result.reason,
                    )
                }
            })
        } catch (error) {
            strapi.log.error("Failed to build kitchen appointment creation notification", error)
        }
    },
}