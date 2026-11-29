# Setrya-Frontend

## Despliegue web

Vercel enruta las llamadas del frontend a las cinco APIs en Render desde el mismo origen de la aplicación. Los destinos de producción están en `vercel.json`. El edge corre en la red de la maqueta y publica lecturas para IoT Monitoring, que es el servicio que consulta el frontend.

## Desarrollo local

Ejecuta `npm ci` y `npm start`. La aplicación web abre en `http://localhost:4200`.

| Servicio | Puerto local |
| --- | --- |
| IAM | 8080 |
| Space Management | 8081 |
| IoT Monitoring | 8082 |
| Payment Management | 8083 |
| Report Management | 3000 |

Payment Management publica el puerto `8082` en su Compose. Si IoT Monitoring ya ocupa ese puerto, desde el repo de Payment puedes ejecutar `docker compose run --rm -p 127.0.0.1:8083:8080 payments-api` con el entorno del servicio configurado y el simulador de pagos activo. Payment utiliza el JWT de IAM y, en modo Space HTTP, valida el identificador del espacio con `/api/v1/projects/{projectId}`.

Report Management debe usar el mismo secreto JWT que IAM. Para obtener lecturas reales en los reportes de historial, configura `IOT_MONITORING_URL` en Report Management con la URL de IoT Monitoring accesible desde el servicio.

### Probar una instalación

1. En **Crear cuenta**, registra una cuenta de propietario y otra de implementador. Ingresa como propietario, crea un espacio y envía una solicitud desde **Solicitudes de instalación**.
2. Ingresa como ese implementador y acepta la solicitud. Space Management registra la instalación asociada al cliente y al espacio.
3. Abre el monitoreo de la instalación. Los dispositivos, lecturas y alertas se consultan en IoT Monitoring con el mismo `spaceId`.

### Rutas de uso interno

- Las rutas de diagnóstico y documentación se consultan en cada servicio. El Edge envía la telemetría por MQTT, e IoT Monitoring conserva su endpoint HTTP de ingestión para integraciones.
- Space Management ofrece la ruta de compatibilidad de proyectos para Payment. La interfaz consulta las facturas del usuario autenticado y el historial por espacio.
- La UI deja los comandos de actuadores, la validación que dispara acciones en el Edge y los cambios de umbrales fuera de los flujos de usuario. IoT Monitoring todavía requiere autorización por espacio para esas operaciones. El Edge aplica su perfil local.
