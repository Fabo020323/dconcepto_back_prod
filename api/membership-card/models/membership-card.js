"use strict"

/**
 * Read the documentation (https://strapi.io/documentation/developer-docs/latest/development/backend-customization.html#lifecycle-hooks)
 * to customize this model
 */

module.exports = {
    async create(ctx) {
    try {
      const { body } = ctx.request;
      const data = { ...body };

      if (data.onStore === false) {
        data.state = "pendiente";
      }

      const entity = await strapi.services['membership-card'].create(data);
    
      return {
        data: {
          id: entity.id,
          attributes: entity
        }
      };
      
    } catch (error) {
      return ctx.badRequest("Error creating membership card", {
        error: error.message
      });
    }
  }
}
