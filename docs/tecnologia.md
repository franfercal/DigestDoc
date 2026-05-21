# DigestDOC — Tecnologías que se van a Usar.
 
Listado de todas las tecnologías y programas usados en el proyecto, con una breve descripción de qué son y para qué se usan concretamente.
 
---
 
## Frontend (Interfaz de usuario)
 
### React + Vite + TypeScript
React es una biblioteca de JavaScript para construir interfaces web. Vite es una herramienta que hace que el desarrollo sea más rápido. TypeScript añade tipado al código para evitar errores.
**Uso:** Aplicación web principal accesible desde cualquier navegador.
 
### React Native + Expo
React Native permite crear apps móviles nativas usando el mismo código de React. Expo simplifica el proceso de compilación y las actualizaciones.
**Uso:** Aplicación móvil para Android e iOS. Comparte el 70% del código con la versión web.
 
### Tauri + React
Tauri es un framework para crear aplicaciones de escritorio nativas usando tecnología web. Usa mucho menos memoria que alternativas como Electron.
**Uso:** Aplicación de escritorio para Windows, macOS y Linux, con el mismo código React de la web.
 
### TailwindCSS 
Framework de estilos CSS que permite diseñar interfaces directamente en el código mediante clases de utilidad.
**Uso:** Sistema de diseño visual con 8 temas (claros y oscuros). Todos los componentes usan el mismo conjunto de variables de color.
 
### shadcn/ui
Colección de componentes de interfaz accesibles y listos para usar, construidos sobre TailwindCSS.
**Uso:** Componentes de la interfaz como botones, modales, menús y formularios.
 
### Zustand
Librería ligera para gestionar el estado global de la aplicación en React.
**Uso:** Estado compartido entre componentes (usuario activo, preferencias, documentos cargados).
 
### TanStack Query 
Librería para gestionar las peticiones al servidor y la caché de datos en el frontend.
**Uso:** Carga, actualización y sincronización de datos entre la interfaz y la API.
 
### React Hook Form + Zod
React Hook Form gestiona formularios en React. Zod valida los datos introducidos por el usuario.
**Uso:** Formularios de subida de documentos, inicio de sesión, configuración de permisos, etc.
 
---
 
## Backend (Servidor y API)
 
### Node.js
Entorno de ejecución de JavaScript en el servidor.
**Uso:** Base de todos los microservicios y workers del sistema.
 
### Fastify
Framework web para Node.js, más rápido que alternativas como Express. Genera documentación OpenAPI de forma automática.
**Uso:** API REST principal que recibe todas las peticiones de los clientes (web, móvil, escritorio).
 
### BullMQ
Sistema de colas de tareas asíncronas para Node.js, usando Redis como base.
**Uso:** Gestiona las tareas que se ejecutan en segundo plano: OCR, vectorización, generación de previews, envío de emails y exportación de ZIPs.
 
### Socket.io
Librería para comunicación en tiempo real entre servidor y cliente mediante WebSockets.
**Uso:** Notificaciones instantáneas, comentarios en vivo, estado de la subida de archivos y alertas de flujos de aprobación.
 
### node-cron
Librería para programar tareas automáticas en Node.js.
**Uso:** Hacer tareas automáticamente.
 
---
 
## Base de datos y almacenamiento
 
### PostgreSQL
Sistema de base de datos relacional y muy utilizado en entornos empresariales.
**Uso:** Almacena todos los metadatos: usuarios, documentos, permisos, categorías, etiquetas, comentarios, flujos de aprobación y registros de auditoría.
 
### MinIO / AWS S3
MinIO es un sistema de almacenamiento de archivos compatible con la API de Amazon S3.
**Uso:** Guarda los archivos originales, las versiones anteriores, los thumbnails, las previews HTML y los ZIPs temporales de exportación.
 
### Redis 
Base de datos en memoria, muy rápida, usada para caché y colas.
**Uso:** Caché de sesiones y búsquedas frecuentes, lista de documentos recientes y favoritos por usuario, y como motor de colas para BullMQ.
 
---
 
## Búsqueda
 
### Elasticsearch 
Motor de búsqueda de texto completo basado en Apache Lucene.
**Uso:** Búsqueda por palabras clave en títulos, contenido, metadatos y comentarios. Soporta corrección de errores tipográficos, sinónimos y resaltado de fragmentos relevantes.
 
### Qdrant
Base de datos vectorial escrita en Rust, diseñada para búsqueda semántica.
**Uso:** Almacena los embeddings de los documentos para encontrar resultados relacionados por significado, aunque no compartan palabras exactas. Es la base del chatbot con RAG.
 
---
 
## Procesamiento de documentos
 
### Apache Tika 
Servidor Java capaz de extraer texto de más de 1.000 formatos de archivo.
**Uso:** Primera fase del procesamiento: extrae el texto de PDFs, Word, Excel, PowerPoint y otros formatos al subir un documento.
 
### Tesseract OCR
Motor de reconocimiento óptico de caracteres (OCR) de código abierto.
**Uso:** Se activa cuando Tika no encuentra texto (documentos escaneados). Convierte imágenes de páginas en texto legible y buscable. Soporta más de 100 idiomas.
 
### pdf-poppler
Herramienta para convertir páginas de PDF en imágenes.
**Uso:** Prepara las páginas PDF a 300 DPI para que Tesseract pueda procesarlas correctamente.
 
### LibreOffice (headless)
Suite ofimática de código abierto que puede ejecutarse sin interfaz gráfica.
**Uso:** Convierte documentos Word (DOCX/DOC) a HTML para mostrar la vista previa en el navegador.
 
### Sharp
Librería de Node.js para procesar imágenes de forma muy rápida.
**Uso:** Genera thumbnails de imágenes en dos tamaños (200px y 600px) para las vistas previas.
 
### PDF.js
Librería de Mozilla para mostrar PDFs directamente en el navegador.
**Uso:** Vista previa de PDFs con paginación, zoom y búsqueda de texto dentro del documento.
 
### archiver
Librería de Node.js para crear archivos ZIP.
**Uso:** Genera los ZIPs de exportación masiva en modo streaming, sin cargar todos los archivos en memoria.
 
### ExcelJS
Librería para crear y leer archivos Excel en Node.js.
**Uso:** Exportación de metadatos de documentos en formato Excel (.xlsx).
 
---
 
## Inteligencia Artificial
 
### Claude API (Anthropic)
API del modelo de lenguaje Claude, desarrollado por Anthropic.
**Uso:** Motor del chatbot conversacional. Recibe las preguntas del usuario junto con fragmentos relevantes de documentos (RAG) y genera respuestas fundamentadas en el contenido real del sistema.

### Alternativas gratuitas ejecutadas en local
**Ollama**
**Gemma**
**Deepseek**

---
 
## Comunicaciones y notificaciones
 
### Resend
Servicio de envío de correos electrónicos para desarrolladores.
**Uso:** Envío de notificaciones por email: nuevas revisiones, rechazos, documentos próximos a caducar y resúmenes diarios.
 
### Expo Notifications (FCM + APNs)
Sistema de notificaciones push de Expo, que usa Firebase Cloud Messaging (Android) y Apple Push Notification Service (iOS).
**Uso:** Notificaciones nativas en el móvil para eventos urgentes como menciones o cambios en flujos de aprobación.
 
---
 
## Infraestructura y despliegue
 
### Docker + Docker Compose
Docker empaqueta cada servicio en un contenedor aislado. Docker Compose orquesta todos los contenedores juntos.
**Uso:** Entorno de desarrollo local con un solo comando. En producción, permite escalar cada servicio de forma independiente.
 
### Kubernetes (K8s)
Sistema de orquestación de contenedores para entornos de producción a gran escala.
**Uso:** Despliegue en alta disponibilidad con escalado automático para más de 50 usuarios concurrentes.
 
---
 
## Seguridad
 
### JWT (JSON Web Tokens)
Estándar para transmitir información de autenticación de forma segura entre cliente y servidor.
**Uso:** Tokens de acceso (duración 15 minutos) y de refresco (duración 7 días) para autenticar a los usuarios.
 
### Helmet.js
Librería de seguridad para Fastify/Express que configura cabeceras HTTP de protección.
**Uso:** Protección contra ataques comunes: CSP, HSTS, clickjacking y sniffing de contenido.
 
### bcrypt
Algoritmo de cifrado para contraseñas.
**Uso:** Almacenamiento seguro de contraseñas de usuarios y contraseñas opcionales en enlaces externos.
 
### Web Crypto API
API nativa del navegador para operaciones criptográficas.
**Uso:** Cálculo del hash SHA-256 de los archivos en el cliente antes de subirlos, para detectar duplicados y verificar integridad.