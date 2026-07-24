const { sendEmail } = require("../services/send-email-service");

const statusTexts = {
  confirmationRequired: "Por confirmar",
  confirmed: "Confirmado",
  buyed: "Comprado",
  inProduction: "En fabricación",
  dispatching: "Enviando",
  inCustoms: "En aduana",
  readyToDeliver: "Listo para entregar",
  delivered: "Entregado",
};

const removeRelatedNotifications = async (clientId, code) => {
  await strapi.services.notification.delete({
    user: clientId,
    title: "Cambio de estado",
    description_contains: `El producto con código ${code} cambió de`,
  });
};

const createNewNotification = async (
  product,
  originalState,
  newState,
  client
) => {
  const administrativeEmail = (await strapi.services["website-data"].find())
    .contactInfo.email;
  await sendEmail(
    administrativeEmail,
    client.email,
    "State Change",
    "State Change"
  );

  await strapi.services.notification.create({
    title: "Cambio de estado",
    description: `El producto con código ${product.code} cambió de "${statusTexts[originalState]}" a "${statusTexts[newState]}"`,
    link: "/profile",
    user: client.id,
    product: product.id,
  });
};

module.exports = {
  notifyProductStateChange: async (original, updated) => {
    const requestId = original.prefacture.request;
    const client = (await strapi.services.request.findOne(requestId)).client;
    if (!client) {
      return;
    }

    await removeRelatedNotifications(client.id, original.product.code);
    await createNewNotification(
      original.product,
      original.state,
      updated.state,
      client
    );
  },
};
