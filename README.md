
# Sistema de Gestión de Mantenimiento de Aires Acondicionados

El Sistema de Gestión de Mantenimiento de Aires Acondicionados es una plataforma web desarrollada con Node.js, Express, MySQL y EJS, que permite registrar, organizar y controlar los mantenimientos preventivos y correctivos de los aires acondicionados ubicados en diferentes pisos de la UCC.

El sistema proporciona funcionalidades para administrar equipos, gestionar técnicos, programar mantenimientos, registrar costos y generar reportes en PDF, ofreciendo una solución completa a la problemática de desorden y falta de seguimiento.

## Objetivo del Proyecto
Desarrollar un sistema web que centralice y automatice la gestión del mantenimiento de aires acondicionados, permitiendo:

* Registrar y controlar mantenimientos preventivos y correctivos.

* Asignar técnicos.

* Tener control sobre los gastos de los sistemas de aire acondicionado.

## Problemática Identificada
La universidad al depender de un método tradicional, como el uso de hojas de cálculo en Excel, ha demostrado ser muy limitado a la hora de tener control, trazabilidad y seguridad de los mantenimientos que se realizan, y así generando dificultades a la hora de tener un control de la información y la organización de esta.




## Tecnologías Utilizadas

_Lenguaje:_
* **JavaScript**

_Backend:_
* **node.js**
* **Express.js**
* **MySQL**

_Frontend:_

* **EJS (plantillas dinámicas)**
* **HTML5**
* **CSS3**

## Estructura de la Base de datos
El sistema utiliza tablas como:
- tecnicos
- pisos
- equipos
- mantenimientos

Cada mantenimiento está asociado a un equipo, un técnico y un piso.

## Instalación y Configuración

Clonar repositorio

```bash
  git clone https://github.com/JaderTremendo16/Gestion-de-Mantenimientos-UCC.git
```

Go to the project directory

```bash
  cd Gestion-de-Mantenimientos-UCC
```

Instalar dependencias

```bash
  npm install
```

Importar la base de datos en WorkBench

Importar el archivo .sql incluido en el repositorio.

Iniciar el servidor

```bash
  npm start
```

## Funcionalidades del Sistema
#### Gestión de Usuarios
-  Inicio de sesión.

#### Gestión de Pisos
- Ver equipos y mantenimientos por piso.

#### Gestión de Equipos

- CRUD completo de equipos.

- Asociar un equipo a un piso.

- Mostrar estado (Activo o Inactivo).

#### Gestión de Técnicos
- Registrar y administrar técnicos.

#### Gestión de Mantenimientos

- Registrar mantenimientos preventivos y correctivos.

- Asignar técnico, fecha programada y fecha de realización.

#### Gestión de Costos

- Filtrar costos de cada mantenimiento realizado por piso.

- Gráfica de costos por piso

#### Reportes en PDF

- Generar un reporte general de mantenimientos realizados en Excel o PDF.

## Flujo General del Sistema

- El usuario inicia sesión.

- Accede al dashboard con métricas principales.

- Consulta o registra equipos por piso.

- Administra los mantenimientos asignando fecha, técnico y estado.

- Muestra costos por cada piso y puede filtrarlos.

- Genera reportes en PDF.
## Conclusión

Este proyecto proporciona una solución completa, profesional y escalable para la gestión de mantenimiento de aires acondicionados. Permite organizar equipos, técnicos, y reportes, mejorando la eficiencia institucional y la trazabilidad de los procesos.


## Autores

- Mateo Arroyo
- Sebastián Rivero
- Jader Torres

Proyecto académico – Gestión de Mantenimiento UCC
2025
