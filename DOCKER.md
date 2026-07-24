# Docker Setup - PostgreSQL

## 🚀 Inicio Rápido

### 1. Iniciar la base de datos PostgreSQL

```powershell
docker-compose up -d
```

Este comando:
- Descarga la imagen de PostgreSQL 14 (Alpine - versión ligera)
- Crea un contenedor llamado `conceptos-postgres`
- Configura la base de datos con las credenciales del archivo `.env`
- Expone el puerto 5432 en tu máquina local
- Crea un volumen persistente para los datos

### 2. Verificar que PostgreSQL está corriendo

```powershell
docker-compose ps
```

Deberías ver:

```
NAME                 IMAGE                COMMAND                  SERVICE    STATUS
conceptos-postgres   postgres:14-alpine   "docker-entrypoint.s…"   postgres   Up (healthy)
```

### 3. Ejecutar Strapi en desarrollo

```powershell
npm run dev
# o
yarn dev
```

## 📋 Comandos Útiles

### Ver logs de PostgreSQL

```powershell
docker-compose logs -f postgres
```

### Detener la base de datos

```powershell
docker-compose stop
```

### Detener y eliminar contenedores (los datos persisten)

```powershell
docker-compose down
```

### Eliminar TODO incluyendo volúmenes (⚠️ BORRA LOS DATOS)

```powershell
docker-compose down -v
```

### Reiniciar la base de datos

```powershell
docker-compose restart
```

### Conectarse a PostgreSQL desde la terminal

```powershell
docker exec -it conceptos-postgres psql -U conceptos -d conceptos_db
```

Comandos PostgreSQL útiles:
- `\l` - Listar bases de datos
- `\dt` - Listar tablas
- `\q` - Salir
- `SELECT * FROM users;` - Ver usuarios

## 🔧 Configuración

Las credenciales de la base de datos están en el archivo `.env`:

```env
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_NAME=conceptos_db
DATABASE_USERNAME=conceptos
DATABASE_PASSWORD=conceptos123
DATABASE_SSL=false
```

**⚠️ IMPORTANTE para producción:**
- Cambia `DATABASE_PASSWORD` por una contraseña segura
- Actualiza `ADMIN_JWT_SECRET` y `JWT_SECRET`

## 🐛 Troubleshooting

### Error: "port is already allocated"

Otro servicio está usando el puerto 5432. Opciones:

1. **Detener el PostgreSQL local:**
   ```powershell
   Stop-Service -Name "postgresql*"
   ```

2. **Cambiar el puerto en `.env`:**
   ```env
   DATABASE_PORT=5433
   ```
   
   Y en `docker-compose.yml`:
   ```yaml
   ports:
     - "5433:5432"
   ```

### Error: "connection refused"

Asegúrate que el contenedor esté corriendo:
```powershell
docker-compose up -d
docker-compose ps
```

### Error: "database does not exist"

El contenedor creará automáticamente la BD. Si no existe:
```powershell
docker exec -it conceptos-postgres createdb -U conceptos conceptos_db
```

## 📦 Backup y Restore

### Hacer backup

```powershell
docker exec -t conceptos-postgres pg_dump -U conceptos conceptos_db > backup.sql
```

### Restaurar backup

```powershell
cat backup.sql | docker exec -i conceptos-postgres psql -U conceptos -d conceptos_db
```

## 🌐 Acceso desde herramientas externas

Puedes conectarte con **pgAdmin**, **DBeaver**, o cualquier cliente PostgreSQL:

- **Host:** localhost
- **Port:** 5432
- **Database:** conceptos_db
- **Username:** conceptos
- **Password:** conceptos123
