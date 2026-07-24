'use strict';

const _ = require('lodash');

module.exports = {
	async updatePermissions() {
		const { primaryKey } = strapi.query('permission', 'users-permissions');
		const roles = await strapi.query('role', 'users-permissions').find({}, []);

		const dbPermissions = await strapi
			.query('permission', 'users-permissions')
			.find({ _limit: -1 });
		let permissionsFoundInDB = dbPermissions.map(
			permission =>
				`${permission.type}.${permission.controller}.${permission.action}.${permission.role[primaryKey]}`
		);
		permissionsFoundInDB = _.uniq(permissionsFoundInDB);

		const appActions = Object.keys(strapi.api || {}).reduce((acc, api) => {
			Object.keys(_.get(strapi.api[api], 'controllers', {})).forEach(controller => {
				const actions = Object.keys(strapi.api[api].controllers[controller])
					.filter(action => _.isFunction(strapi.api[api].controllers[controller][action]))
					.map(action => `application.${controller}.${action.toLowerCase()}`);

				acc = acc.concat(actions);
			});

			return acc;
		}, []);

		const pluginsActions = Object.keys(strapi.plugins).reduce((acc, plugin) => {
			Object.keys(strapi.plugins[plugin].controllers).forEach(controller => {
				const actions = Object.keys(strapi.plugins[plugin].controllers[controller])
					.filter(action => _.isFunction(strapi.plugins[plugin].controllers[controller][action]))
					.map(action => `${plugin}.${controller}.${action.toLowerCase()}`);

				acc = acc.concat(actions);
			});

			return acc;
		}, []);

		const actionsFoundInFiles = appActions.concat(pluginsActions);
		let permissionsFoundInFiles = actionsFoundInFiles.reduce(
			(acc, action) => [...acc, ...roles.map(role => `${action}.${role[primaryKey]}`)],
			[]
		);
		permissionsFoundInFiles = _.uniq(permissionsFoundInFiles);

		if (!_.isEqual(permissionsFoundInDB.sort(), permissionsFoundInFiles.sort())) {
			const splitPermissionKey = value => {
				const [type, controller, action, roleId] = value.split('.');

				return { type, controller, action, roleId };
			};

			const toRemove = _.difference(permissionsFoundInDB, permissionsFoundInFiles).map(
				splitPermissionKey
			);
			const toAdd = _.difference(permissionsFoundInFiles, permissionsFoundInDB).map(
				splitPermissionKey
			);

			const query = strapi.query('permission', 'users-permissions');

			await Promise.all(
				toAdd.map(permission =>
					query.create({
						type: permission.type,
						controller: permission.controller,
						action: permission.action,
						enabled: true,
						policy: '',
						role: permission.roleId,
					})
				)
			);

			await Promise.all(
				toRemove.map(permission => {
					const { type, controller, action, roleId: role } = permission;
					return query.delete({ type, controller, action, role });
				})
			);
		}
	},
};