module.exports = {
  calculateProductPrice: ({
    product: {
      externalPrice,
      weight,
      numberOfPackages,
      isMattress,
      isGrill,
      isShelf,
      isDesk,
      isBookcase,
      isComoda,
      isRepisa,
      isLamp,
      isTableware,
      isFaucet,
    },
    deliveryType,
    price,
  }) => {
    if (deliveryType === 'ship') {
      const numberOfPackagesExtra =
        numberOfPackages && numberOfPackages > 1 ? numberOfPackages * 10 : 10;
      const mattressExtra = isMattress ? 20 : 0;
      const grillExtra = isGrill ? 20 : 0;
      const shelfExtra = isShelf ? 40 : 0;
      const deskExtra = isDesk ? 20 : 0;
      const bookcaseExtra = isBookcase ? 30 : 0;
      const comodaExtra = isComoda ? 70 : 0;
      const repisaExtra = isRepisa ? 20 : 0;

      return Math.ceil(
        (externalPrice * 1.07 + weight * 4.8) * 1.8 +
          numberOfPackagesExtra +
          mattressExtra +
          grillExtra +
          shelfExtra +
          deskExtra +
          bookcaseExtra +
          comodaExtra +
          repisaExtra,
      );
    }

    if (deliveryType === 'airplane') {
      const lampExtra = isLamp ? 20 : 0;
      const tablewareExtra = isTableware ? 60 : 0;
      const faucetExtra = isFaucet ? 20 : 0;
      const mattressExtra = isMattress ? 50 : 0;
      const grillExtra = isGrill ? 50 : 0;
      const shelfExtra = isShelf ? 70 : 0;
      const deskExtra = isDesk ? 50 : 0;
      const bookcaseExtra = isBookcase ? 60 : 0;
      const comodaExtra = isComoda ? 100 : 0;
      const repisaExtra = isRepisa ? 50 : 0;

      return Math.ceil(
        (externalPrice * 1.07 + weight * 18) * 1.8 +
          lampExtra +
          mattressExtra +
          tablewareExtra +
          faucetExtra +
          grillExtra +
          shelfExtra +
          deskExtra +
          bookcaseExtra +
          comodaExtra +
          repisaExtra,
      );
    }

    return price;
  },
};
