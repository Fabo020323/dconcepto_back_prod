'use strict';

module.exports = async () => {
	const pluginStore = strapi.store({
		type: 'plugin',
		name: 'upload',
		key: 'settings',
	});

	const settings = (await pluginStore.get()) || {};

	if (settings.autoOrientation !== true) {
		await pluginStore.set({
			value: {
				...settings,
				autoOrientation: true,
			},
		});
	}
};
