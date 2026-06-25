//1- Invocamos express
const express = require("express");
const app = express();

//2- Seteamos urlencoded para capturar datos de formularios
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

//3- Invocamos a dotenv
const dotenv = require("dotenv");
dotenv.config({ path: "./env/.env" });

// 4- Directorio Public
app.use("/resources", express.static("public"));
app.use("/resources", express.static(__dirname + "/public"));

// 5- Establecemos el motor de plantillas ejs
app.set("view engine", "ejs");

// 6- Invocamos a bcryptjs
const bcryptjs = require("bcryptjs");

// 7- Var de sesion
const session = require("express-session");
app.use(
  session({
    secret: "secret",
    resave: true,
    saveUninitialized: true,
  })
);

//8 - Invocamos al modulo de conexion de la base de datos
const connection = require("./database/db");
const e = require("express");
const { title } = require("process");

//9 - Estableciendo las rutas
app.get("/login", (req, res) => {
  res.render("login");
});

app.get("/register", (req, res) => {
  res.render("register");
});

//10- Definimos la ruta /register
app.post("/register", async (req, res) => {
  const user = req.body.user;
  const name = req.body.name;
  const pass = req.body.pass;
  let passwordHaash = await bcryptjs.hash(pass, 8);
  connection.query(
    "INSERT INTO users SET ?",
    { user: user, name: name, pass: passwordHaash },
    async (error, results) => {
      if (error) {
        console.log(error);
      } else {
        res.render("register", {
          alert: true,
          alertTitle: "Registration",
          alertMessage: "Successful Registration",
          alertIcon: "success",
          showConfirmButton: false,
          timer: 1500,
          ruta: "",
        });
      }
    }
  );
});

//11- Definimmos la ruta /auth
app.post("/auth", async (req, res) => {
  const user = req.body.user;
  const pass = req.body.pass;
  let passwordHaash = await bcryptjs.hash(pass, 8);
  if (user && pass) {
    connection.query(
      "SELECT * FROM users WHERE user = ?",
      [user],
      async (error, results) => {
        if (
          results.length == 0 ||
          !(await bcryptjs.compare(pass, results[0].pass))
        ) {
          res.render("login", {
            alert: true,
            alertTitle: "Error",
            alertMessage: "Usuario y/o Password incorrectas",
            alertIcon: "error",
            showConfirmButton: true,
            timer: 1500,
            ruta: "login",
          });
        } else {
          req.session.loggedin = true;
          req.session.name = results[0].name;
          res.render("login", {
            alert: true,
            alertTitle: "Conexión exitosa",
            alertMessage: "¡LOGIN CORRECTO!",
            alertIcon: "success",
            showConfirmButton: true,
            timer: 1500,
            ruta: "dashboard",
          });
        }
      }
    );
  } else {
    res.render("login", {
      alert: true,
      alertTitle: "Advertencia",
      alertMessage: "¡Por favor ingrese un usuario y/o contraseña!",
      alertIcon: "warning",
      showConfirmButton: true,
      timer: 1500,
      ruta: "login",
    });
  }
});

//12 - Auth pages
app.get("/", (req, res) => {
  if (req.session.loggedin) {
    res.render("index", {
      login: true,
      name: req.session.name,
    });
  } else {
    res.render("login", {
      login: false,
      name: "Debe iniciar sesión",
    });
  }
});

//13 - Logout
app.get("/logout", (req, res) => {
  req.session.destroy(() => {
    res.redirect("login");
  });
});

//14 - ruta protegida para dashboard
app.get("/dashboard", (req, res) => {
  if (req.session.loggedin) {
    const query = `
      SELECT 
        m.id_mantenimiento,
        m.tipo,
        m.fecha_programada,
        m.estado,
        e.codigo AS equipo_codigo,
        e.ubicacion AS equipo_ubicacion,
        p.nombre AS piso_nombre,
        t.nombre AS tecnico_nombre
      FROM mantenimientos m
      JOIN equipos e ON m.id_equipo = e.id_equipo
      JOIN tecnicos t ON m.id_tecnico = t.id
      JOIN pisos p ON e.id_piso = p.id_piso
      ORDER BY m.fecha_programada DESC
      LIMIT 5
    `;

    const alertasQuery = `
      SELECT 
        m.id_mantenimiento,
        m.tipo,
        m.fecha_programada,
        e.codigo AS equipo_codigo,
        e.ubicacion AS equipo_ubicacion,
        t.nombre AS tecnico_nombre,
        p.nombre AS piso_nombre,
        DATEDIFF(m.fecha_programada, CURDATE()) AS dias_restantes
      FROM mantenimientos m
      JOIN equipos e ON m.id_equipo = e.id_equipo
      JOIN pisos p ON e.id_piso = p.id_piso
      JOIN tecnicos t ON m.id_tecnico = t.id
      WHERE m.estado = 0
      AND (
        DATEDIFF(m.fecha_programada, CURDATE()) <= 5
        OR DATEDIFF(CURDATE(), m.fecha_programada) > 0
      )
      ORDER BY m.fecha_programada ASC;
    `;

    const resumenQuery = `
      SELECT
        -- Costos del mes actual (solo realizados)
        COALESCE(SUM(CASE 
        WHEN m.estado = 1 
        AND MONTH(m.fecha_realizada) = MONTH(CURDATE()) 
        AND YEAR(m.fecha_realizada) = YEAR(CURDATE()) 
        THEN m.costo ELSE 0 END), 0) AS costos_mes,

        -- Costos totales solo de mantenimientos realizados
        COALESCE(SUM(CASE WHEN m.estado = 1 THEN m.costo ELSE 0 END), 0) AS costos_totales,

        -- Totales de mantenimientos
        COUNT(m.id_mantenimiento) AS mantenimientos_totales,
        SUM(m.estado = 1) AS mantenimientos_realizados,

        -- Desglose de tipos (solo los realizados)
        SUM(CASE WHEN m.estado = 1 AND m.tipo = 'Preventivo' THEN 1 ELSE 0 END) AS preventivos_realizados,
        SUM(CASE WHEN m.estado = 1 AND m.tipo = 'Correctivo' THEN 1 ELSE 0 END) AS correctivos_realizados,

        -- Técnicos activos / totales
        (SELECT COUNT(*) FROM tecnicos) AS total_tecnicos,
        (SELECT COUNT(*) FROM tecnicos WHERE disponibilidad = 1) AS tecnicos_activos,

        -- Equipos activos / totales
        (SELECT COUNT(*) FROM equipos) AS total_equipos,
        (SELECT COUNT(*) FROM equipos WHERE estado = 1) AS equipos_activos
      FROM mantenimientos m;
    `;

    const updatesQuery = `
  SELECT 
    m.id_mantenimiento,
    m.tipo,
    m.fecha_realizada,
    e.codigo AS equipo_codigo,
    e.ubicacion AS equipo_ubicacion,
    p.nombre AS piso_nombre,
    t.nombre AS tecnico_nombre
      FROM mantenimientos m
      JOIN equipos e ON m.id_equipo = e.id_equipo
      JOIN pisos p ON e.id_piso = p.id_piso
      JOIN tecnicos t ON m.id_tecnico = t.id
      WHERE m.estado = 1
      ORDER BY m.fecha_realizada DESC
      LIMIT 5;
    `;
    connection.query(query, (error, results) => {
      if (error) {
        console.log(error);
        res.render("dashboard", {
          title: "Panel de control",
          login: true,
          name: req.session.name,
          mantenimientos: [],
          alertas: [],
          updates: [],
          totalEquipos: 0,
          mantenimientosPendientes: 0,
          MantenimientosRealizados: 0,
          resumen: null,
        });
      } else {
        connection.query(alertasQuery, (errAlertas, alertas) => {
          if (errAlertas) {
            console.log(errAlertas);
            alertas = [];
          }
          connection.query(resumenQuery, (errResumen, resumenData) => {
            if (errResumen) {
              console.log(errResumen);
              resumenData = [{}];
            }

            const resumen = resumenData[0] || {};
            resumen.disponibilidad_percent =
              resumen.total_equipos > 0
                ? Math.round(
                    (resumen.equipos_activos / resumen.total_equipos) * 100
                  )
                : 0;

            // Calcular porcentajes para la barra
            const total = resumen.mantenimientos_realizados || 0;
            const prev = resumen.preventivos_realizados || 0;
            const corr = resumen.correctivos_realizados || 0;

            resumen.preventivos_percent =
              total === 0 ? 0 : Math.round((prev / total) * 100);
            resumen.correctivos_percent =
              total === 0 ? 0 : Math.round((corr / total) * 100);

            // Consulta de actualizaciones recientes
            connection.query(updatesQuery, (errUpdates, updates) => {
              if (errUpdates) {
                console.log(errUpdates);
                updates = [];
              } else {
                // Crear descripciones dinámicas
                updates = updates.map((u) => {
                  const fecha = new Date(u.fecha_realizada).toLocaleDateString(
                    "es-CO"
                  );
                  return {
                    descripcion: `Mantenimiento ${u.tipo.toLowerCase()} completado del equipo ${
                      u.equipo_codigo
                    } en ${u.equipo_ubicacion} (${u.piso_nombre})`,
                    tecnico: u.tecnico_nombre,
                    fecha,
                  };
                });
              }
              res.render("dashboard", {
                title: "Panel de control",
                login: true,
                name: req.session.name,
                mantenimientos: results,
                alertas,
                resumen,
                updates,
                totalEquipos: resumen.total_equipos || 0,
                mantenimientosPendientes:
                  (resumen.mantenimientos_totales || 0) -
                  (resumen.mantenimientos_realizados || 0),
                MantenimientosRealizados:
                  resumen.mantenimientos_realizados || 0,
              });
            });
          });
        });
      }
    });
  } else {
    res.render("dashboard", {
      login: false,
      name: "Debe iniciar sesión",
      mantenimientos: [],
      alertas: [],
      resumen: [],
      updates: [],
    });
  }
});

//14.5 - Vista de los pisos
app.get("/pisos", (req, res) => {
  if (req.session.loggedin) {
    connection.query("SELECT * FROM pisos", (error, results) => {
      if (error) throw error;
      res.render("pisos", {
        title: "Listado de Pisos",
        name: req.session.name,
        pisos: results,
      });
    });
  } else {
    res.redirect("/login");
  }
});

//14.6 - Vista de equipos por piso
app.get("/equipos/piso/:id_piso", (req, res) => {
  const id_piso = req.params.id_piso;

  if (req.session.loggedin) {
    connection.query(
      "SELECT * FROM pisos WHERE id_piso = ?",
      [id_piso],
      (err, pisoResult) => {
        if (err) throw err;
        if (pisoResult.length === 0) {
          return res.send("Piso no encontrado");
        }

        const piso = pisoResult[0];
        connection.query(
          "SELECT * FROM equipos WHERE id_piso = ?",
          [id_piso],
          (error, equiposResult) => {
            if (error) throw error;

            res.render("equipos_piso", {
              title: `Equipos del ${piso.nombre}`,
              name: req.session.name,
              piso,
              equipos: equiposResult,
            });
          }
        );
      }
    );
  } else {
    res.redirect("/login");
  }
});

//14.7 - Vista de los mantenimientos por piso
app.get("/mantenimientos/piso/:id_piso", (req, res) => {
  const id_piso = req.params.id_piso;

  if (req.session.loggedin) {
    const query = `
      SELECT 
        m.id_mantenimiento,
        m.tipo,
        m.fecha_programada,
        m.fecha_realizada,
        m.descripcion,
        m.costo,
        m.estado,
        e.codigo AS equipo_codigo,
        e.marca AS equipo_marca,
        e.ubicacion AS equipo_ubicacion,
        p.nombre AS piso_nombre,
        t.nombre AS tecnico_nombre
      FROM mantenimientos m
      JOIN equipos e ON m.id_equipo = e.id_equipo
      JOIN pisos p ON e.id_piso = p.id_piso
      JOIN tecnicos t ON m.id_tecnico = t.id
      WHERE p.id_piso = ?
      ORDER BY m.fecha_programada DESC
    `;

    connection.query(query, [id_piso], (error, results) => {
      if (error) {
        console.log(error);
        res.status(500).send("Error al obtener los mantenimientos.");
      } else {
        connection.query(
          "SELECT nombre FROM pisos WHERE id_piso = ?",
          [id_piso],
          (err2, piso) => {
            const nombrePiso =
              piso.length > 0 ? piso[0].nombre : "Piso desconocido";

            res.render("mantenimientos_piso", {
              title: `Mantenimientos - ${nombrePiso}`,
              name: req.session.name,
              mantenimientos: results,
              piso: nombrePiso,
            });
          }
        );
      }
    });
  } else {
    res.redirect("/login");
  }
});

//15 - Vista de los equipos
app.get("/equipos", (req, res) => {
  if (req.session.loggedin) {
    const query = `
      SELECT 
        p.id_piso, 
        p.nombre AS nombre_piso,
        e.id_equipo, 
        e.codigo, 
        e.marca, 
        e.modelo, 
        e.capacidad, 
        e.ubicacion, 
        e.estado
      FROM pisos p
      LEFT JOIN equipos e ON p.id_piso = e.id_piso
      ORDER BY p.id_piso ASC, e.codigo ASC
    `;

    connection.query(query, (error, results) => {
      if (error) throw error;
      const pisos = {};
      results.forEach((row) => {
        if (!pisos[row.nombre_piso]) pisos[row.nombre_piso] = [];
        if (row.id_equipo) pisos[row.nombre_piso].push(row);
      });

      res.render("equipos", {
        title: "Gestión de Equipos por Piso",
        name: req.session.name,
        pisos,
      });
    });
  } else {
    res.redirect("/login");
  }
});

//16 - Registrar un equipo
app.get("/equipos/crear", (req, res) => {
  if (req.session.loggedin) {
    connection.query("SELECT * FROM pisos", (err, pisos) => {
      if (err) throw err;
      res.render("crear_equipos", {
        title: "Registrar Equipos",
        name: req.session.name,
        pisos: pisos,
      });
    });
  } else {
    res.redirect("/login");
  }
});

app.post("/equipos/crear", (req, res) => {
  const codigo = req.body.codigo;
  const marca = req.body.marca;
  const modelo = req.body.modelo;
  const capacidad = req.body.capacidad;
  const ubicacion = req.body.ubicacion;
  const estado = req.body.estado;
  const id_piso = req.body.id_piso;

  if (req.session.loggedin) {
    connection.query(
      "INSERT INTO equipos SET ?",
      {
        codigo: codigo,
        marca: marca,
        modelo: modelo,
        capacidad: capacidad,
        ubicacion: ubicacion,
        estado: estado,
        id_piso: id_piso,
      },
      (error) => {
        if (error) {
          console.log(error);
        } else {
          connection.query("SELECT * FROM pisos", (err, pisos) => {
            if (err) throw err;
            res.render("crear_equipos", {
              title: "Registrar Equipos",
              name: req.session.name,
              alert: true,
              alertTitle: "Registro",
              alertMessage: "Equipo registrado exitosamente",
              alertIcon: "success",
              showConfirmButton: true,
              timer: 1500,
              ruta: "equipos",
              pisos: [],
            });
          });
        }
      }
    );
  } else {
    res.redirect("/login");
  }
});

//17 - Editar un equipo
app.get("/equipos/editar_equipos/:id_equipo", (req, res) => {
  const id_equipo = req.params.id_equipo;
  if (req.session.loggedin) {
    connection.query("SELECT * FROM pisos", (err, pisos) => {
      if (err) throw err;
      connection.query(
        "SELECT * FROM equipos WHERE id_equipo = ?",
        [id_equipo],
        (error, results) => {
          if (error) {
            console.log(error);
          } else {
            res.render("editar_equipos", {
              equipo: results[0],
              pisos: pisos,
              title: "Editar Equipo",
              name: req.session.name,
            });
          }
        }
      );
    });
  } else {
    res.redirect("/login");
  }
});

app.post("/equipos/:id_equipo/actualizar", (req, res) => {
  const id_equipo = req.params.id_equipo;
  const codigo = req.body.codigo;
  const marca = req.body.marca;
  const modelo = req.body.modelo;
  const capacidad = req.body.capacidad;
  const ubicacion = req.body.ubicacion;
  const id_piso = req.body.id_piso;
  const estado = req.body.estado;
  if (req.session.loggedin) {
    connection.query(
      "UPDATE equipos SET ? WHERE id_equipo= ?",
      [
        {
          codigo: codigo,
          marca: marca,
          modelo: modelo,
          capacidad: capacidad,
          ubicacion: ubicacion,
          id_piso: id_piso,
          estado: estado,
        },
        id_equipo,
      ],
      (error, results) => {
        if (error) {
          console.log(error);
        } else {
          connection.query("SELECT * FROM pisos", (err, pisos) => {
            if (err) throw err;
            res.render("editar_equipos", {
              title: "Editar Equipo",
              name: req.session.name,
              alert: true,
              alertTitle: "Actualización",
              alertMessage: "Equipo actualizado exitosamente",
              alertIcon: "success",
              showConfirmButton: true,
              timer: 1500,
              ruta: "equipos",
              equipo: {
                id_equipo: id_equipo,
                codigo,
                marca,
                modelo,
                capacidad,
                ubicacion,
                id_piso,
                estado,
              },

              pisos: pisos,
            });
          });
        }
      }
    );
  } else {
    res.redirect("/login");
  }
});

//18- Deshabilitar un equipo
app.get("/equipos/:id_equipo/deshabilitar", (req, res) => {
  const id_equipo = req.params.id_equipo;

  const sqlUpdate = "UPDATE equipos SET estado = 0 WHERE id_equipo = ?";
  connection.query(sqlUpdate, [id_equipo], (err) => {
    if (err) throw err;

    const sql = `
      SELECT e.*, p.nombre AS piso_nombre, p.id_piso
      FROM equipos e
      JOIN pisos p ON e.id_piso = p.id_piso
      ORDER BY p.id_piso ASC
    `;

    connection.query(sql, (err, equipos) => {
      if (err) throw err;

      const pisos = {};
      equipos.forEach((eq) => {
        if (!pisos[eq.piso_nombre]) pisos[eq.piso_nombre] = [];
        pisos[eq.piso_nombre].push(eq);
      });

      res.render("equipos", {
        title: "Gestión de Equipos",
        name: req.session.name,
        equipos,
        pisos,
        alert: true,
        alertTitle: "Deshabilitado",
        alertMessage: "El equipo fue deshabilitado correctamente",
        alertIcon: "success",
        showConfirmButton: true,
        timer: 1500,
        ruta: "equipos",
      });
    });
  });
});

//19- Habilitar un equipo
app.get("/equipos/:id_equipo/habilitar", (req, res) => {
  const id_equipo = req.params.id_equipo;

  const sqlUpdate = "UPDATE equipos SET estado = 1 WHERE id_equipo = ?";
  connection.query(sqlUpdate, [id_equipo], (err) => {
    if (err) throw err;

    const sql = `
      SELECT e.*, p.nombre AS piso_nombre, p.id_piso
      FROM equipos e
      JOIN pisos p ON e.id_piso = p.id_piso
      ORDER BY p.id_piso ASC
    `;

    connection.query(sql, (err, equipos) => {
      if (err) throw err;

      const pisos = {};
      equipos.forEach((eq) => {
        if (!pisos[eq.piso_nombre]) pisos[eq.piso_nombre] = [];
        pisos[eq.piso_nombre].push(eq);
      });

      res.render("equipos", {
        title: "Gestión de Equipos",
        name: req.session.name,
        equipos,
        pisos,
        alert: true,
        alertTitle: "Habilitado",
        alertMessage: "El equipo fue habilitado correctamente",
        alertIcon: "success",
        showConfirmButton: true,
        timer: 1500,
        ruta: "equipos",
      });
    });
  });
});

//20 - Vista de los tecnicos
app.get("/tecnicos", (req, res) => {
  if (req.session.loggedin) {
    connection.query("SELECT * FROM tecnicos", (error, results) => {
      if (error) throw error;
      res.render("tecnicos", {
        title: "Listado de Técnicos",
        name: req.session.name,
        tecnicos: results,
      });
    });
  } else {
    res.redirect("/login");
  }
});

//21- Crear un tecnico
app.get("/tecnicos/crear", (req, res) => {
  if (req.session.loggedin) {
    res.render("crear_tecnicos", {
      title: "Registrar Técnicos",
      name: req.session.name,
    });
  } else {
    res.redirect("/login");
  }
});

app.post("/tecnicos/crear", (req, res) => {
  const nombre = req.body.nombre;
  const telefono = req.body.telefono;
  const disponibilidad = req.body.disponibilidad;
  const contrato = req.body.contrato;
  if (req.session.loggedin) {
    connection.query(
      "INSERT INTO tecnicos SET ?",
      {
        nombre: nombre,
        telefono: telefono,
        disponibilidad: disponibilidad,
        contrato: contrato,
      },
      (error, results) => {
        if (error) {
          console.log(error);
        } else {
          res.render("crear_tecnicos", {
            title: "Registrar Técnicos",
            name: req.session.name,
            alert: true,
            alertTitle: "Registro",
            alertMessage: "Técnico registrado exitosamente",
            alertIcon: "success",
            showConfirmButton: true,
            timer: 1500,
            ruta: "tecnicos",
          });
        }
      }
    );
  } else {
    res.redirect("/login");
  }
});

//22 - Editar un tecnico
app.get("/tecnicos/editar_tecnicos/:id", (req, res) => {
  const id = req.params.id;
  if (req.session.loggedin) {
    connection.query(
      "SELECT * FROM tecnicos WHERE id = ?",
      [id],
      (error, results) => {
        if (error) {
          console.log(error);
        } else {
          res.render("editar_tecnicos", {
            tecnico: results[0],
            title: "Editar Técnico",
            name: req.session.name,
          });
        }
      }
    );
  } else {
    res.redirect("/login");
  }
});

app.post("/tecnicos/:id/actualizar", (req, res) => {
  const id = req.params.id;
  const nombre = req.body.nombre;
  const telefono = req.body.telefono;
  const disponibilidad = req.body.disponibilidad;
  const contrato = req.body.contrato;
  if (req.session.loggedin) {
    connection.query(
      "UPDATE tecnicos SET ? WHERE id= ?",
      [
        {
          nombre: nombre,
          telefono: telefono,
          disponibilidad: disponibilidad,
          contrato: contrato,
        },
        id,
      ],
      (error, results) => {
        if (error) {
          console.log(error);
        } else {
          res.render("editar_tecnicos", {
            title: "Editar Técnico",
            name: req.session.name,
            alert: true,
            alertTitle: "Actualización",
            alertMessage: "Técnico actualizado exitosamente",
            alertIcon: "success",
            showConfirmButton: true,
            timer: 1500,
            tecnico: {
              id: id,
              nombre,
              telefono,
              disponibilidad,
              contrato,
            },
            ruta: "tecnicos",
          });
        }
      }
    );
  } else {
    res.redirect("/login");
  }
});

//23- Deshabilitar un tecnico
app.get("/tecnicos/:id/deshabilitar", (req, res) => {
  const id = req.params.id;

  if (req.session.loggedin) {
    connection.query(
      "UPDATE tecnicos SET disponibilidad = 0 WHERE id = ?",
      [id],
      (error, results) => {
        if (error) {
          console.log(error);
        } else {
          connection.query("SELECT * FROM tecnicos", (err, tecnicos) => {
            if (err) throw err;

            res.render("tecnicos", {
              title: "Listado de Técnicos",
              name: req.session.name,
              tecnicos: tecnicos,
              alert: true,
              alertTitle: "Deshabilitado",
              alertMessage: "El técnico fue deshabilitado correctamente",
              alertIcon: "success",
              showConfirmButton: true,
              timer: 1500,
              ruta: "tecnicos",
            });
          });
        }
      }
    );
  } else {
    res.redirect("/login");
  }
});

//24- Habilitar un tecnico
app.get("/tecnicos/:id/habilitar", (req, res) => {
  const id = req.params.id;

  if (req.session.loggedin) {
    connection.query(
      "UPDATE tecnicos SET disponibilidad = 1 WHERE id = ?",
      [id],
      (error, results) => {
        if (error) {
          console.log(error);
        } else {
          connection.query("SELECT * FROM tecnicos", (err, tecnicos) => {
            if (err) throw err;
            res.render("tecnicos", {
              title: "Listado de Técnicos",
              name: req.session.name,
              tecnicos: tecnicos,
              alert: true,
              alertTitle: "Habilitado",
              alertMessage: "El técnico fue habilitado correctamente",
              alertIcon: "success",
              showConfirmButton: true,
              timer: 1500,
              ruta: "tecnicos",
            });
          });
        }
      }
    );
  } else {
    res.redirect("/login");
  }
});

//25 - Vista de los mantenimientos
app.get("/mantenimientos", (req, res) => {
  if (req.session.loggedin) {
    const query = `
      SELECT 
      m.id_mantenimiento,
      m.tipo,
      m.fecha_programada,
      m.fecha_realizada,
      m.descripcion,
      m.costo,
      m.estado,
      e.codigo AS equipo_codigo,
      e.marca AS equipo_marca,
      e.ubicacion AS equipo_ubicacion,
      t.nombre AS tecnico_nombre,
      t.contrato AS tecnico_contrato
      FROM mantenimientos m
      JOIN equipos e ON m.id_equipo = e.id_equipo
      JOIN tecnicos t ON m.id_tecnico = t.id
      ORDER BY m.fecha_programada DESC
 
    `;

    connection.query(query, (error, results) => {
      if (error) {
        console.log(error);
      } else {
        res.render("mantenimientos", {
          title: "Gestión de Mantenimientos",
          name: req.session.name,
          mantenimientos: results,
        });
      }
    });
  } else {
    res.redirect("/login");
  }
});

// 26 - Crear un mantenimiento
app.get("/mantenimientos/crear", (req, res) => {
  if (req.session.loggedin) {
    connection.query(
      "SELECT id_equipo, codigo, marca, ubicacion FROM equipos WHERE estado = 1",
      (err, equipos) => {
        if (err) throw err;
        connection.query(
          "SELECT id, nombre, contrato FROM tecnicos WHERE disponibilidad = 1",
          (err2, tecnicos) => {
            if (err2) throw err2;

            res.render("crear_mantenimientos", {
              title: "Registrar Mantenimiento",
              name: req.session.name,
              equipos,
              tecnicos,
            });
          }
        );
      }
    );
  } else {
    res.redirect("/login");
  }
});

app.post("/mantenimientos/crear", (req, res) => {
  const { tipo, id_equipo, id_tecnico, fecha_programada, descripcion, costo } =
    req.body;
  const estado = 0;

  if (req.session.loggedin) {
    connection.query(
      "INSERT INTO mantenimientos SET ?",
      {
        tipo,
        id_equipo,
        id_tecnico,
        fecha_programada,
        descripcion,
        costo,
        estado,
      },
      (error, results) => {
        if (error) {
          console.log("Error al registrar el mantenimiento:", error);
          connection.query(
            "SELECT id_equipo, codigo, marca, ubicacion FROM equipos WHERE estado = 1",
            (err, equipos) => {
              if (err) equipos = [];
              connection.query(
                "SELECT id, nombre, contrato FROM tecnicos WHERE disponibilidad = 1",
                (err2, tecnicos) => {
                  if (err2) tecnicos = [];

                  res.render("crear_mantenimientos", {
                    title: "Registrar Mantenimiento",
                    name: req.session.name,
                    alert: true,
                    alertTitle: "Error",
                    alertMessage:
                      "Hubo un error al registrar el mantenimiento. Intente nuevamente.",
                    alertIcon: "error",
                    showConfirmButton: true,
                    timer: 1500,
                    ruta: "mantenimientos",
                    equipos,
                    tecnicos,
                  });
                }
              );
            }
          );
        } else {
          connection.query(
            "SELECT id_equipo, codigo, marca, ubicacion FROM equipos WHERE estado = 1",
            (err, equipos) => {
              if (err) equipos = [];
              connection.query(
                "SELECT id, nombre, contrato FROM tecnicos WHERE disponibilidad = 1",
                (err2, tecnicos) => {
                  if (err2) tecnicos = [];

                  res.render("crear_mantenimientos", {
                    title: "Registrar Mantenimiento",
                    name: req.session.name,
                    alert: true,
                    alertTitle: "Registro Exitoso",
                    alertMessage: "Mantenimiento registrado exitosamente",
                    alertIcon: "success",
                    showConfirmButton: true,
                    timer: 1500,
                    ruta: "mantenimientos",
                    equipos,
                    tecnicos,
                  });
                }
              );
            }
          );
        }
      }
    );
  } else {
    res.redirect("/login");
  }
});

// 27 - Editar un mantenimiento
app.get("/mantenimientos/:id/editar", (req, res) => {
  const id = req.params.id;

  if (req.session.loggedin) {
    connection.query(
      "SELECT * FROM mantenimientos WHERE id_mantenimiento = ?",
      [id],
      (error, results) => {
        if (error) {
          console.log(error);
          res.redirect("/mantenimientos");
        } else if (results.length === 0) {
          res.redirect("/mantenimientos");
        } else {
          const mantenimiento = results[0];

          connection.query(
            "SELECT id_equipo, codigo, marca, ubicacion FROM equipos WHERE estado = 1",
            (err, equipos) => {
              if (err) throw err;
              connection.query(
                "SELECT id, nombre, contrato FROM tecnicos WHERE disponibilidad = 1",
                (err2, tecnicos) => {
                  if (err2) throw err2;

                  res.render("editar_mantenimientos", {
                    title: "Editar Mantenimiento",
                    name: req.session.name,
                    mantenimiento,
                    equipos,
                    tecnicos,
                  });
                }
              );
            }
          );
        }
      }
    );
  } else {
    res.redirect("/login");
  }
});

app.post("/mantenimientos/:id/actualizar", (req, res) => {
  const id = req.params.id;
  const { tipo, id_equipo, id_tecnico, fecha_programada, descripcion, costo } =
    req.body;

  if (req.session.loggedin) {
    connection.query(
      "UPDATE mantenimientos SET ? WHERE id_mantenimiento = ?",
      [
        {
          tipo,
          id_equipo,
          id_tecnico,
          fecha_programada,
          descripcion,
          costo,
        },
        id,
      ],
      (error, results) => {
        if (error) {
          console.log("Error al actualizar mantenimiento:", error);
          res.render("editar_mantenimientos", {
            title: "Editar Mantenimiento",
            name: req.session.name,
            alert: true,
            alertTitle: "Error",
            alertMessage:
              "No se pudo actualizar el mantenimiento. Intente nuevamente.",
            alertIcon: "error",
            showConfirmButton: true,
            timer: 1500,
            mantenimiento: req.body,
            equipos: [],
            tecnicos: [],
            ruta: "mantenimientos",
          });
        } else {
          res.render("editar_mantenimientos", {
            title: "Editar Mantenimiento",
            name: req.session.name,
            alert: true,
            alertTitle: "Actualización exitosa",
            alertMessage: "El mantenimiento fue actualizado correctamente.",
            alertIcon: "success",
            showConfirmButton: true,
            timer: 1500,
            mantenimiento: {
              id_mantenimiento: id,
              tipo,
              id_equipo,
              id_tecnico,
              fecha_programada,
              descripcion,
              costo,
            },
            equipos: [],
            tecnicos: [],
            ruta: "mantenimientos",
          });
        }
      }
    );
  } else {
    res.redirect("/login");
  }
});

// 28 - Marcar mantenimiento realizado
app.get("/mantenimientos/:id/realizar", (req, res) => {
  const id = req.params.id;
  const fecha = req.query.fecha || new Date();

  if (req.session.loggedin) {
    connection.query(
      "UPDATE mantenimientos SET estado = 1, fecha_realizada = ? WHERE id_mantenimiento = ?",
      [fecha, id],
      (error, results) => {
        if (error) {
          console.log(error);
        } else {
          connection.query(
            `SELECT 
              m.id_mantenimiento,
              m.tipo,
              m.fecha_programada,
              m.fecha_realizada,
              m.descripcion,
              m.costo,
              m.estado,
              e.codigo AS equipo_codigo,
              e.marca AS equipo_marca,
              e.ubicacion AS equipo_ubicacion,
              t.nombre AS tecnico_nombre
            FROM mantenimientos m
            JOIN equipos e ON m.id_equipo = e.id_equipo
            JOIN tecnicos t ON m.id_tecnico = t.id
            ORDER BY m.fecha_programada DESC`,
            (err, mantenimientos) => {
              if (err) throw err;
              res.render("mantenimientos", {
                title: "Gestión de Mantenimientos",
                name: req.session.name,
                mantenimientos,
                alert: true,
                alertTitle: "Completado",
                alertMessage: "El mantenimiento fue marcado como realizado",
                alertIcon: "success",
                showConfirmButton: true,
                timer: 1500,
                ruta: "mantenimientos",
              });
            }
          );
        }
      }
    );
  } else {
    res.redirect("/login");
  }
});

// 29 - Reportes
app.get("/reportes", (req, res) => {
  if (req.session.loggedin) {
    const tipo = req.query.tipo;
    const tecnico = req.query.tecnico;
    const estado = req.query.estado;
    const desde = req.query.desde;
    const hasta = req.query.hasta;

    // Esto sirve para construir una consulta dinámica que se hace en tiempo real
    let query = `
      SELECT 
        m.id_mantenimiento,
        m.tipo,
        m.fecha_programada,
        m.fecha_realizada,
        m.descripcion,
        m.costo,
        m.estado,
        e.codigo AS equipo_codigo,
        e.marca AS equipo_marca,
        e.ubicacion AS equipo_ubicacion,
        t.nombre AS tecnico_nombre
      FROM mantenimientos m
      JOIN equipos e ON m.id_equipo = e.id_equipo
      JOIN tecnicos t ON m.id_tecnico = t.id
      WHERE 1=1
    `;

    const params = [];

    if (tipo && tipo !== "") {
      query += " AND m.tipo = ?";
      params.push(tipo);
    }

    if (tecnico && tecnico !== "") {
      query += " AND t.id = ?";
      params.push(tecnico);
    }

    if (estado && estado !== "") {
      query += " AND m.estado = ?";
      params.push(estado);
    }

    if (desde && hasta) {
      query += " AND m.fecha_programada BETWEEN ? AND ?";
      params.push(desde, hasta);
    }

    query += " ORDER BY m.fecha_programada DESC";

    // Obtener los técnicos para el filtro
    connection.query("SELECT id, nombre FROM tecnicos", (err, tecnicos) => {
      if (err) throw err;

      connection.query(query, params, (error, resultados) => {
        if (error) {
          console.log(error);
        } else {
          res.render("reportes", {
            title: "Reportes de Mantenimientos",
            name: req.session.name,
            mantenimientos: resultados,
            tecnicos,
            filtros: { tipo, tecnico, estado, desde, hasta },
          });
        }
      });
    });
  } else {
    res.redirect("/login");
  }
});

// 30 - Exportar reportes a Excel
app.get("/reportes/exportar_excel", (req, res) => {
  // Aqui se exporta a excel
  if (req.session.loggedin) {
    const excel = require("exceljs");

    // Consulta de los mantenimientos
    connection.query(
      `
    SELECT 
      m.id_mantenimiento,
        m.tipo,
        m.fecha_programada,
        m.fecha_realizada,
        m.descripcion,
        m.costo,
        m.estado,
        e.codigo AS equipo_codigo,
        e.marca AS equipo_marca,
        e.ubicacion AS equipo_ubicacion,
        t.nombre AS tecnico_nombre
      FROM mantenimientos m
      JOIN equipos e ON m.id_equipo = e.id_equipo
      JOIN tecnicos t ON m.id_tecnico = t.id
    `,
      async (error, results) => {
        if (error) throw error;

        //Crear el excel
        const workbook = new excel.Workbook();
        const worksheet = workbook.addWorksheet("Mantenimientos");

        // Encabezados
        worksheet.columns = [
          { header: "ID", key: "id_mantenimiento", width: 10 },
          { header: "Tipo", key: "tipo", width: 15 },
          { header: "Fecha Programada", key: "fecha_programada", width: 20 },
          { header: "Fecha Realizada", key: "fecha_realizada", width: 20 },
          { header: "Descripción", key: "descripcion", width: 30 },
          { header: "Costo", key: "costo", width: 10 },
          { header: "Estado", key: "estado", width: 15 },
          { header: "Código Equipo", key: "equipo_codigo", width: 20 },
          { header: "Marca", key: "equipo_marca", width: 15 },
          { header: "Ubicación", key: "equipo_ubicacion", width: 25 },
          { header: "Técnico", key: "tecnico_nombre", width: 20 },
        ];

        // Agregar datos
        results.forEach((r) => worksheet.addRow(r));

        // Estilo de encabezado
        worksheet.getRow(1).eachCell((cell) => {
          cell.font = { bold: true, color: { argb: "FFFFFF" } };
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FF1F4E78" },
          };
          cell.alignment = { horizontal: "center" };
        });

        // Enviar  el archivo
        res.setHeader(
          "Content-Type",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        );
        res.setHeader(
          "Content-Disposition",
          "attachment; filename=reporte_mantenimientos.xlsx"
        );

        await workbook.xlsx.write(res);
        res.end();
      }
    );
  } else {
    res.redirect("/login");
  }
});

// 31 - Exportar reportes a PDF
const PDFDocument = require("pdfkit");

app.get("/reportes/exportar_pdf", (req, res) => {
  connection.query(
    `
      SELECT 
        m.id_mantenimiento, m.tipo, m.fecha_programada, m.fecha_realizada,
        m.descripcion, m.costo, m.estado,
        e.codigo AS equipo_codigo, e.marca AS equipo_marca, e.ubicacion AS equipo_ubicacion,
        p.nombre AS piso_nombre, t.nombre AS tecnico_nombre
      FROM mantenimientos m
      JOIN equipos e ON m.id_equipo = e.id_equipo
      JOIN tecnicos t ON m.id_tecnico = t.id
      LEFT JOIN pisos p ON e.id_piso = p.id_piso
    `,
    (error, results) => {
      if (error) {
        console.error("Error SQL:", error);
        return res.status(500).send("Error al generar el reporte.");
      }

      // --- Configuración del documento PDF ---
      const margin = 30;
      const doc = new PDFDocument({ margin, size: "A4", layout: "portrait" });
      const tableStart = doc.x;
      const tableWidth = doc.page.width - 2 * margin;
      const rowHeight = 15;

      // --- Definición de columnas (ajustadas) ---
      const columns = [
        { label: "ID", prop: "id", width: 25, align: "center" },
        { label: "Tipo", prop: "tipo", width: 55 },
        { label: "F. Prog.", prop: "f_prog", width: 55, align: "center" },
        { label: "F. Real.", prop: "f_real", width: 55, align: "center" },
        { label: "Equipo (Marca)", prop: "equipo", width: 85 },
        { label: "Ubicación / Piso", prop: "ubicacion", width: 85 },
        { label: "Técnico", prop: "tecnico", width: 65 },
        { label: "Costo", prop: "costo", width: 45, align: "right" },
        { label: "Estado", prop: "estado", width: 45, align: "center" },
      ];

      // --- Cabeceras HTTP ---
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        "attachment; filename=reporte_mantenimientos.pdf"
      );
      doc.pipe(res);

      // --- Título principal ---
      doc
        .fontSize(18)
        .fillColor("#1F4E78")
        .text("Reporte de Mantenimientos", { align: "center" })
        .moveDown(0.3);

      // --- Fecha de generación ---
      const fechaActual = new Date().toLocaleDateString("es-CO", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
      doc
        .fontSize(9)
        .fillColor("#555555")
        .text(`Generado el: ${fechaActual}`, { align: "center" })
        .moveDown(1);

      // --- Dibuja una fila (encabezado o dato) ---
      const drawTableRow = (data, isHeader = false) => {
        const startY = doc.y;
        let currentX = tableStart;

        // Fondo y fuente
        if (isHeader) {
          doc
            .fillColor("#284666")
            .rect(tableStart, startY, tableWidth, rowHeight)
            .fill();
          doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(8.5);
        } else {
          doc.fillColor("#000000").font("Helvetica").fontSize(7.5);
        }

        // Columnas
        columns.forEach((col) => {
          const text = data[col.prop] ? String(data[col.prop]) : "-";
          doc.text(text, currentX + 3, startY + 4, {
            width: col.width - 4,
            align: col.align || "left",
            ellipsis: true,
          });

          // Borde derecho de cada celda
          doc
            .strokeColor("#DDDDDD")
            .lineWidth(0.5)
            .moveTo(currentX + col.width, startY)
            .lineTo(currentX + col.width, startY + rowHeight)
            .stroke();

          currentX += col.width;
        });

        // Borde inferior
        doc
          .strokeColor("#DDDDDD")
          .lineWidth(0.5)
          .moveTo(tableStart, startY + rowHeight)
          .lineTo(tableStart + tableWidth, startY + rowHeight)
          .stroke();

        doc.moveDown(0.2);
      };

      // --- Cabecera de la tabla ---
      const headerData = Object.fromEntries(
        columns.map((c) => [c.prop, c.label])
      );
      drawTableRow(headerData, true);

      // --- Filas de datos ---
      const dataRows = results.map((r) => ({
        id: r.id_mantenimiento,
        tipo: r.tipo,
        f_prog: r.fecha_programada
          ? new Date(r.fecha_programada).toLocaleDateString()
          : "-",
        f_real: r.fecha_realizada
          ? new Date(r.fecha_realizada).toLocaleDateString()
          : "-",
        equipo: `${r.equipo_codigo} (${r.equipo_marca})`,
        ubicacion: `${r.equipo_ubicacion} / Piso: ${r.piso_nombre || "N/A"}`,
        tecnico: r.tecnico_nombre,
        costo: `$${(r.costo || 0).toLocaleString("es-CO")}`, // 👈 formato con puntos
        estado: r.estado == 1 ? "Realizado" : "Pendiente",
      }));

      // --- Renderizado de filas ---
      dataRows.forEach((row, i) => {
        if (doc.y + rowHeight > doc.page.height - margin) {
          doc.addPage();
          drawTableRow(headerData, true);
        }

        // Fondo alterno (gris claro)
        if (i % 2 !== 0) {
          doc
            .fillColor("#F5F5F5")
            .rect(tableStart, doc.y, tableWidth, rowHeight)
            .fill();
        }

        drawTableRow(row, false);
      });

      // --- Finalizar documento ---
      doc.end();
    }
  );
});

//32 - Reporte de costos
app.get("/reportes/costos/", (req, res) => {
  if (req.session.loggedin) {
    connection.query(
      ` 
      SELECT 
      p.id_piso,
      p.nombre AS piso_nombre,
      COUNT(m.id_mantenimiento) AS total_mantenimientos,
      SUM(m.costo) AS total_pisos,
      GROUP_CONCAT(DISTINCT m.tipo SEPARATOR ', ') AS tipos_mantenimientos,
      GROUP_CONCAT(DISTINCT t.nombre SEPARATOR ', ') AS tecnicos_involucrados
      FROM mantenimientos m
      JOIN equipos e ON m.id_equipo = e.id_equipo
      JOIN pisos p ON e.id_piso = p.id_piso
      JOIN tecnicos t ON m.id_tecnico = t.id
      WHERE m.estado = 1
      GROUP BY p.id_piso, p.nombre
      ORDER BY p.id_piso;
    `,
      (error, results) => {
        if (error) throw error;

        res.render("reporte_costos", {
          title: "Reporte de Costos de Mantenimiento",
          name: req.session.name,
          costos: results,
        });
      }
    );
  } else {
    res.redirect("/login");
  }
});

//33 - Detalle de costos por piso
app.get("/reportes/costos/detalle/:id_piso", (req, res) => {
  if (req.session.loggedin) {
    const id_piso = req.params.id_piso;
    connection.query(
      `
      SELECT 
        p.nombre AS piso_nombre,
        e.codigo AS equipo_codigo,
        e.marca AS equipo_marca,
        e.ubicacion AS equipo_ubicacion,
        m.descripcion,
        m.costo,
        m.fecha_realizada
      FROM mantenimientos m
      JOIN equipos e ON m.id_equipo = e.id_equipo
      JOIN pisos p ON e.id_piso = p.id_piso
      JOIN tecnicos t ON m.id_tecnico = t.id
      WHERE p.id_piso = ?
      AND m.estado = 1
      ORDER BY m.fecha_realizada DESC;
    `,
      [id_piso],
      (error, results) => {
        if (error) throw error;

        if (results.length === 0) {
          return res.render("reporte_costos_detalle", {
            title: "Detalle de Costos",
            name: req.session.name,
            piso: "Piso sin registros",
            detalles: [],
          });
        }

        res.render("reporte_costos_detalle", {
          title: "Detalle de Costos",
          name: req.session.name,
          piso: results[0].piso_nombre,
          detalles: results,
        });
      }
    );
  } else {
    res.redirect("/login");
  }
});

// Ultimo - Abrimos el servidor en el puerto 3000
app.listen(3000, (req, res) => {
  console.log("SERVER RUNNING IN http://localhost:3000");
});
