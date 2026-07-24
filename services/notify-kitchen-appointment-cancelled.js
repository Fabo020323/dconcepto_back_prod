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

function getClientData(project) {
    const owner =
        project?.user && typeof project.user === "object" ? project.user : null

    return {
        userId: owner?.id || null,
        name:
            project?.client_name ||
            owner?.fullName ||
            owner?.name ||
            owner?.username ||
            "cliente",
        email: project?.client_email || owner?.email || null,
    }
}

function buildHtml({ clientName, projectName, dayLabel, startTime }) {
    return `
        <div style="font-family: Arial, sans-serif; color: #111827; line-height: 1.6;">
            <h2 style="margin-bottom: 16px;">Tu cita de cocina fue cancelada</h2>
            <p>Hola ${clientName},</p>
            <p>
                Queremos informarte que la cita del proyecto <strong>${projectName}</strong>
                programada para el <strong>${dayLabel}</strong> a las
                <strong>${startTime}</strong> fue cancelada.
            </p>
            <p>
                Si necesitas coordinar una nueva fecha, puedes volver a gestionar
                tu cita desde tu perfil o comunicarte con nuestro equipo.
            </p>
            <p>Equipo de D'Conceptos.</p>
        </div>
    `
}

async function createInternalNotification(project, description) {
    const client = getClientData(project)

    if (!client.userId) {
        return
    }

    await strapi.services.notification.create({
        title: "Cita de cocina cancelada",
        description,
        link: "/profile",
        user: client.userId,
    })
}

async function sendCancellationEmail(project, subject, html) {
    const client = getClientData(project)

    if (!client.email) {
        return
    }

    const sender = process.env.EMAIL_USER
    if (!sender) {
        strapi.log.warn(
            "Kitchen appointment cancellation email skipped because EMAIL_USER is missing.",
        )
        return
    }

    const emailError = await sendEmail(sender, client.email, subject, html)
    if (emailError) {
        throw emailError
    }
}

module.exports = {
    async notifyKitchenAppointmentCancelled(appointment) {
        const project = appointment?.kitchen_project
        if (!project) {
            return
        }

        const client = getClientData(project)
        if (!client.userId && !client.email) {
            return
        }

        const projectName = project.name || `Proyecto #${project.id}`
        const dayLabel = formatAppointmentDay(appointment.day)
        const description = `La cita de tu proyecto ${projectName} programada para el ${dayLabel} a las ${appointment.start_time} fue cancelada.`
        const html = buildHtml({
            clientName: client.name,
            projectName,
            dayLabel,
            startTime: appointment.start_time,
        })

        const results = await Promise.allSettled([
            createInternalNotification(project, description),
            sendCancellationEmail(
                project,
                "Tu cita de cocina fue cancelada",
                html,
            ),
        ])

        results.forEach((result) => {
            if (result.status === "rejected") {
                strapi.log.error(
                    "Failed to notify kitchen appointment cancellation",
                    result.reason,
                )
            }
        })
    },
}