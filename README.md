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

1. Ingresa como propietario, crea un espacio y envía una solicitud a un implementador desde **Solicitudes de instalación**.
2. Ingresa como ese implementador y acepta la solicitud. Space Management registra la instalación asociada al cliente y al espacio.
3. Abre el monitoreo de la instalación. Los dispositivos, lecturas y alertas se consultan en IoT Monitoring con el mismo `spaceId`.
