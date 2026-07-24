module.exports = {
  notifyOrderCreated: async (productCode, productCount, userId) => {
    await strapi.services.notification.create({
      title: 'Nueva orden',
      description: `Se creo una orden de ${productCount} productos (${productCode})`,
      user: userId,
      link: '/my-shop/orders',
    });
  },
};
