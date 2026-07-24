module.exports = {
  calculateProductPrice: ({ price, offers }) => {
    if (offers?.length > 0) {
      return price - (price * offers[0].percent) / 100;
    }

    return price;
  },
};
