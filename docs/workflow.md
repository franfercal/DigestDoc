# DigestDOC Flujo de Trabajo que se espera de la aplicación
 
Descripción de los principales flujos de trabajo que ocurren dentro de la aplicación, desde que un usuario entra hasta que realiza las acciones más complejas.
 
---
 
## 1. Acceso al sistema
 
```
Usuario abre la app
        │
        ▼
Introduce email y contraseña
        │
        ▼
El servidor verifica las credenciales
        │
        ├── Incorrectas → Mensaje de error. El usuario puede volver a intentarlo
        │
        └── Correctas → Se generan dos tokens JWT:
                            · Token de acceso (válido 15 minutos)
                            · Token de refresco (válido 5 días)
                        El usuario entra al sistema con su rol asignado
```
 
---
 
## 2. Subida de un documento
 
```
Usuario selecciona un archivo (drag & drop o selector)
        │
        ▼
El navegador calcula el hash SHA-256 del archivo
        │
        ▼
Se envía el archivo junto con sus metadatos al servidor
        │
        ▼
El servidor valida:
  · ¿El token JWT es válido?
  · ¿El usuario tiene permiso para subir en esa categoría?
  · ¿El tipo de archivo está permitido?
  · ¿El tamaño no supera el límite del plan?
        │
        ├── Validación fallida → Error con mensaje específico al usuario
        │
        └── Validación correcta
                │
                ▼
        ¿Ya existe un documento con ese mismo hash?
                │
                ├── Sí → Se ofrece vincularlo como nueva versión del existente
                │
                └── No → El archivo se sube a MinIO en streaming
                                │
                                ▼
                        Se guarda el registro en PostgreSQL
                        (estado: "procesando")
                                │
                                ▼
                        Se lanzan 4 workers en paralelo:
                        ┌─────────────────────────────────────────┐
                        │ Worker A: Extracción de texto            │
                        │  Apache Tika extrae el texto             │
                        │  Si no hay texto → Tesseract OCR         │
                        │  Se guarda el nivel de confianza OCR     │
                        ├─────────────────────────────────────────┤
                        │ Worker B: Vectorización                  │
                        │  El texto se divide en fragmentos        │
                        │  Se generan embeddings                   │
                        │  Se guardan en Qdrant                    │
                        ├─────────────────────────────────────────┤
                        │ Worker C: Vista previa                   │
                        │  PDFs → renderizados con PDF.js          │
                        │  DOCX → convertidos a HTML               │
                        │  Imágenes → thumbnails 200px y 600px     │
                        ├─────────────────────────────────────────┤
                        │ Worker D: Indexación                     │
                        │  El texto se indexa en Elasticsearch     │
                        │  El título tiene peso ×3 en la búsqueda  │
                        └─────────────────────────────────────────┘
                                │
                                ▼
                        Todos los workers terminan
                                │
                                ▼
                        Estado del documento → "listo"
                        Notificación en tiempo real al usuario
                        El documento ya aparece en búsquedas
```
 
---
 
## 3. Búsqueda de documentos
 
```
Usuario escribe en la barra de búsqueda
        │
        ▼
Autocompletado en <50 ms desde caché Redis
        │
        ▼
Usuario confirma la búsqueda (con filtros opcionales:
categoría, etiqueta, fecha, tipo, autor, estado...)
        │
        ▼
El servidor obtiene los documentos accesibles por ese usuario
        │
        ▼
Se lanzan dos búsquedas en paralelo:
  · Elasticsearch → resultados por palabras clave (BM25)
  · Qdrant        → resultados por significado (semántica)
        │
        ▼
Reciprocal Rank Fusion (RRF) combina y ordena ambos resultados
        │
        ▼
Se aplica el filtro de permisos:
solo se devuelven documentos a los que el usuario tiene acceso
        │
        ▼
Se muestran los resultados con fragmentos resaltados
El usuario hace clic en un documento para abrirlo
```
 
---
 
## 4. Visualización de un documento
 
```
Usuario hace clic en un documento
        │
        ▼
El servidor verifica que el usuario tiene permiso "ver"
        │
        ├── Sin permiso → Mensaje de acceso denegado
        │
        └── Con permiso
                │
                ▼
        Se genera una URL firmada con expiración de 15 minutos
                │
                ▼
        Se carga la vista previa según el tipo de archivo:
          · PDF     → PDF.js en el navegador (zoom, paginación, búsqueda interna)
          · DOCX    → HTML sanitizado en un iframe
          · Imagen  → Visor nativo con thumbnail
          · TXT/MD  → Texto con resaltado de sintaxis
                │
                ▼
        Se registra en el historial de documentos recientes del usuario
        Se actualiza el Sorted Set de recientes en Redis
```
 
---
 
## 5. Flujo de aprobación
 
```
Editor termina un documento (estado: borrador)
        │
        ▼
Pulsa "Enviar a revisión" y selecciona los revisores
        │
        ▼
El sistema crea el flujo de aprobación en PostgreSQL
Estado del documento → "en revisión"
Se concede permiso temporal a los revisores ("ver" + "aprobar")
        │
        ▼
Los revisores reciben notificación por WebSocket y email
        │
        ▼
Cada revisor abre el documento y toma una decisión:
 
  ┌─────────────────────────────────────────────────────┐
  │ APRUEBA                                             │
  │  Se registra la decisión                            │
  │  ¿Modo "cualquier revisor"? → Aprobado              │
  │  ¿Modo "todos"? → Espera al resto                   │
  │  Al completarse → estado "aprobado"                 │
  │  Notificación al autor                              │
  └─────────────────────────────────────────────────────┘
 
  ┌─────────────────────────────────────────────────────┐
  │ RECHAZA (comentario obligatorio)                    │
  │  Estado del documento → "rechazado"                 │
  │  Notificación al autor con el comentario            │
  │  El autor corrige y puede volver a enviar           │
  └─────────────────────────────────────────────────────┘
        │
        ▼
Una vez aprobado, el autor o el administrador publica el documento
Estado final → "publicado"
Los permisos temporales de los revisores expiran automáticamente
```
 
---
 
## 6. Chatbot con IA (RAG)
 
```
Usuario escribe una pregunta en lenguaje natural
        │
        ▼
La pregunta se convierte en un embedding (vector numérico)
        │
        ▼
Búsqueda en paralelo:
  · Qdrant        → top 20 fragmentos más similares semánticamente
  · Elasticsearch → top 10 resultados por palabras clave
  (solo dentro de documentos accesibles por el usuario)
        │
        ▼
RRF combina y re-rankea ambos resultados
Se seleccionan los 5 fragmentos más relevantes
        │
        ▼
Se construye el mensaje para Claude API:
  · Instrucciones del sistema
  · Los 5 fragmentos como contexto
  · Las últimas 10 preguntas de la sesión (historial)
  · La pregunta del usuario
        │
        ▼
Claude genera la respuesta en streaming
(el texto aparece en pantalla mientras se genera)
        │
        ▼
La respuesta incluye citas a los documentos fuente
Se guarda en el historial de sesión (Redis, TTL 1 hora)
Se registra en audit_logs
```
 
---
 
## 7. Gestión de permisos
 
```
Propietario de un documento abre el panel de permisos
        │
        ▼
Busca a un usuario por nombre o email
Selecciona las acciones que quiere conceder:
  ver / descargar / editar / comentar / compartir...
        │
        ▼
El servidor valida:
  · ¿El propietario tiene permiso "compartir"?
  · ¿Las acciones que concede no superan las suyas propias?
        │
        ├── Intento de escalar privilegios → Error 403
        │
        └── Válido → Se guarda el permiso en document_permissions
                │
                ▼
        Se invalida la caché de permisos del usuario en Redis
        Se notifica al usuario que ha recibido acceso
        Se registra en audit_logs quién concedió qué y cuándo
```
 
---
 
## 8. Exportación masiva
 
```
Usuario selecciona documentos o una categoría completa
Pulsa "Exportar como ZIP"
        │
        ▼
Se crea un job asíncrono en BullMQ
La interfaz muestra que la exportación está en proceso
        │
        ▼
El worker descarga los archivos de MinIO en streaming
(sin cargar todo en memoria)
        │
        ▼
¿El usuario tiene permiso de descarga sobre cada archivo?
  · Sí → se incluye en el ZIP
  · No → se anota en report.txt dentro del ZIP
        │
        ▼
Se genera el ZIP (límite 2 GB)
Se sube el ZIP a MinIO con una URL firmada (expira en 2 horas)
        │
        ▼
Notificación en tiempo real al usuario con el enlace de descarga
El ZIP se elimina automáticamente a las 24 horas
```
 
---
 
## 9. Caducidad de documentos
 
```
Cron job diario a las 08:00
        │
        ▼
Busca en PostgreSQL documentos cuya fecha de caducidad
esté entre hoy y los próximos 30 días
        │
        ▼
Para cada documento próximo a caducar:
  · Notificación al propietario y a los administradores
  · Badge naranja visible en la interfaz
 
Cuando un documento caduca:
  · Estado → "expirado"
  · Queda excluido de las búsquedas normales
  · Badge rojo en la interfaz
  · El chatbot no lo usa como fuente
 
El propietario (si tiene permiso de edición) puede renovarlo
en cualquier momento
```
 
---
 
## Resumen visual del ciclo de vida de un documento
 
```
  [Subida]
     │
     ▼
[Procesando] ──► Workers: OCR · Vectorización · Preview · Indexación
     │
     ▼
 [Borrador]
     │
     ▼
[En revisión] ──► Revisores aprueban o rechazan
     │
     ├── Rechazado ──► Vuelve a [Borrador]
     │
     └── Aprobado
              │
              ▼
         [Publicado] ──► Visible · Buscable · Disponible en chatbot
              │
              ▼
         [Expirado] ──► Excluido de búsquedas (si tiene fecha de caducidad)
```
 