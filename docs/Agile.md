# Agile, Scrum y Kanban

## ¿Qué es Agile?

Agile es una filosofía de desarrollo de software cuyo objetivo es permitir que los equipos trabajen de forma más inteligente y adaptable. En lugar de planificar todo al detalle desde el principio, propone trabajar en ciclos cortos y ajustarse continuamente a medida que el proyecto avanza y los requisitos evolucionan.

Esta filosofía se apoya en cuatro valores fundamentales:

- Priorizar a las **personas** por encima de los procesos y las herramientas.
- Valorar el **software funcionando** por encima de la documentación exhaustiva.
- Fomentar la **colaboración con el cliente** por encima de la negociación contractual.
- Favorecer la **respuesta al cambio** por encima de seguir un plan rígido.

Dentro del ecosistema Agile, **Scrum** y **Kanban** son las dos implementaciones más populares y extendidas en equipos de desarrollo.

---

## Scrum

Scrum es el marco de trabajo Agile más utilizado en equipos de desarrollo. Su principal contribución es aportar **estructura y ritmo** a un entorno de trabajo que puede volverse caótico. Se organiza en torno a cuatro conceptos clave:

### Roles

Scrum define tres figuras dentro del equipo:

- **Product Owner:** es la persona responsable de decidir qué se construye y en qué orden. Representa los intereses del negocio y del cliente.
- **Scrum Master:** actúa como facilitador del equipo. Su misión es proteger al equipo de interrupciones externas y eliminar los obstáculos que dificultan el trabajo.
- **Equipo de desarrollo:** son quienes llevan a cabo el trabajo real. Se trata de un equipo autoorganizado, sin jerarquías internas, responsable de entregar el producto.

### Sprints

Los sprints son ciclos cortos de trabajo, habitualmente de una a cuatro semanas, al final de los cuales el equipo entrega algo funcional. Esta cadencia permite ofrecer valor de forma constante, sin esperar a que el proyecto esté completamente terminado.

### Backlog

El backlog es la lista priorizada de todo lo que hay que construir. Se distinguen dos tipos:

- **Product Backlog:** recoge todas las funcionalidades, mejoras y requisitos del producto, ordenados por prioridad.
- **Sprint Backlog:** es la selección de tareas concretas que el equipo se compromete a completar durante un sprint determinado.

### Reviews y retrospectivas

Al finalizar cada sprint se celebran dos reuniones clave:

- **Review:** el equipo presenta al cliente lo que ha construido durante el sprint y recoge su feedback.
- **Retrospectiva:** el equipo reflexiona internamente sobre cómo ha trabajado y qué puede mejorar en el siguiente ciclo.

---

## Kanban

Su premisa es tan sencilla: **hacer visible el trabajo para poder gestionarlo mejor**. A diferencia de Scrum, no impone ciclos fijos ni roles específicos; simplemente propone que las tareas fluyan de forma ordenada a través de un tablero con columnas.

### El tablero Kanban

El tablero más básico se divide en tres columnas:

1. **Por hacer:** tareas pendientes de iniciar.
2. **En progreso:** tareas que el equipo está trabajando actualmente.
3. **Hecho:** tareas completadas.

### Límites WIP (Work In Progress)

El elemento diferencial de Kanban son los **límites WIP**: cada columna tiene un número máximo de tareas que pueden estar activas al mismo tiempo. Por ejemplo, si la columna "En progreso" tiene un límite de 3, no se puede añadir una cuarta tarea hasta que alguna de las existentes avance a la siguiente columna.

### Objetivo

Kanban busca maximizar el **throughput** (cantidad de trabajo completado por unidad de tiempo) y minimizar el **lead time** (tiempo transcurrido desde que se solicita algo hasta que se entrega).

---

## Scrum vs Kanban: las diferencias clave

Aunque ambos marcos comparten el espíritu ágil, son herramientas pensadas para contextos distintos. A continuación se recogen las diferencias más relevantes:

| Dimensión | Scrum | Kanban |
|---|---|---|
| **Ritmo de trabajo** | Ciclos fijos (sprints) con duración acordada previamente | Flujo continuo, sin iteraciones definidas |
| **Roles del equipo** | Product Owner, Scrum Master y equipo de desarrollo | Sin roles obligatorios; el equipo se autogestiona |
| **Cambios mid-ciclo** | No recomendados durante el sprint activo | Se pueden incorporar en cualquier momento |
| **Métricas principales** | Velocidad del equipo (story points por sprint) | Lead time, throughput y tiempo en columna |
| **Ideal para proyectos...** | Con objetivos claros y entregas definidas | Con flujo constante de peticiones variadas |

---

## ¿Cuándo usar cada metodología?

### Scrum es la elección adecuada cuando:

- Se está construyendo un producto nuevo con un equipo dedicado y se necesita un ritmo de entrega sostenido.
- Los requisitos son relativamente estables dentro de cada ciclo, aunque puedan evolucionar entre sprints.
- Es importante que el cliente pueda ver progreso tangible cada pocas semanas.

### Kanban es la elección adecuada cuando:

- El equipo gestiona operaciones continuas más que proyectos acotados con un inicio y un fin claros.
- El trabajo llega de forma imprevisible y en distintos tamaños.
- No tiene sentido encajar el trabajo en sprints porque las prioridades cambian con frecuencia a lo largo del día o la semana.
