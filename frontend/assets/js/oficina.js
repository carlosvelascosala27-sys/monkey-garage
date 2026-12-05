const token = localStorage.getItem("token");
const URL_OFICINA = "/monkey-garage/backend/oficina_sw.php";
let mecanicos = []; // Array de mecánicos, para rellenar el select de citas

// Crea un elemento con texto y lo añade al padre (copiada de cliente.js)
function crearElemento(etiqueta, texto, padre){
    const elemento = document.createElement(etiqueta);
    elemento.textContent = texto;
    padre.appendChild(elemento);
    return elemento;
}

// Pasa "2026-11-18 10:00:00" a "18/11, 10:00"
function formatearFecha(fecha){
    const partes = fecha.split(" ");
    const dia = partes[0].split("-");
    return dia[2] + "/" + dia[1] + "/" + dia[0] + ", " + partes[1].slice(0, 5);
}

// Nombre, login e iniciales de la ofiicina en el sidebar y en el saludo
function cargarDatosusuarios(){
    llamarApi("mis_datos", {}, token, URL_OFICINA)
        .then(function(respuesta){
            // Si el token no vale (sesión caducada o rol incorrecto), vuelta al login
            if(respuesta.success === false){
                window.location.href = "../personal/";
                return;
            }

            const nombre = respuesta.data.nombre;
            document.getElementById("usuario-nombre").textContent = nombre;
            document.getElementById("nombre-usuario").textContent = nombre;
            document.getElementById("usuario-login").textContent = respuesta.data.login;

            // Iniciales: primera letra de cada palabra del nombre, máximo dos
            const iniciales = nombre.split(" ").map(palabra => palabra.charAt(0)).join("").slice(0, 2);
            document.getElementById("usuario-avatar").textContent = iniciales.toUpperCase();
        });
}

// Cerrar sesión: borra el token en el servidor y en el navegador
document.querySelector(".cerrar-sesion").addEventListener("click", function(){
    llamarApi("logout", {}, token, "/monkey-garage/backend/auth_sw.php")
        .then(function(){
            localStorage.removeItem("token");
            window.location.href = "../personal/";
        });
});

// Pestañas del sidebar: cada enlace muestra su sección; "lo de resumen" muestra todo
function iniciarPestanas(){
    const enlaces = document.querySelectorAll(".sidebar nav a");
    const secciones = document.querySelectorAll("section[data-seccion]");

    function mostrarSeccion(nombre){
        secciones.forEach(seccion => {
            if(nombre === "resumen" || seccion.dataset.seccion === nombre){
                seccion.removeAttribute("hidden");
            } else {
                seccion.setAttribute("hidden", "");
            }
        });
    }

    enlaces.forEach(enlace => {
        enlace.addEventListener("click", function(evento){
            evento.preventDefault();
            enlaces.forEach(e => e.classList.remove("activo"));
            enlace.classList.add("activo");
            mostrarSeccion(enlace.dataset.seccion);
        });
    });

    mostrarSeccion("resumen");
}

cargarDatosusuarios();
iniciarPestanas();


function cargarMecanicos(){
    llamarApi("listar_mecanicos", {}, token, URL_OFICINA)
        .then(function(respuesta){
            if(respuesta.success === false){
                return;
            }
            mecanicos = respuesta.data;
            cargarCitas();
        });

        
}

cargarMecanicos();

function cargarCitas(){
    llamarApi("listar_citas", {}, token, URL_OFICINA)
        .then(function(respuesta){
            if(respuesta.success === false){
                return;
            }

            const citas = respuesta.data;
            const citasPendientes = citas.filter(cita => cita.estado === "pendiente");

            const listaPendientes = document.querySelector("#lista-pendientes");
            listaPendientes.innerHTML = "";

            const mensajePendientes = document.querySelector("#mensaje-pendientes");
            if (citasPendientes.length === 0){
                mensajePendientes.textContent = "No hay citas por confirmar.";


            }else{
                mensajePendientes.textContent = "";
            }

            citasPendientes.forEach(cita => {
                const tarjeta = crearElemento("article", "", listaPendientes);
                tarjeta.className = "cita-pendiente";

                // Fecha y hora: "2026-11-18 10:00:00" → "18/11" y "10:00"
                const partes = cita.fecha.split(" ");
                const dia = partes[0].split("-");
                const fecha = crearElemento("div", "", tarjeta);
                crearElemento("strong", dia[2] + "/" + dia[1] + "/" + dia[0], fecha);
                crearElemento("span", partes[1].slice(0, 5), fecha).className = "secundario";

                // Vehículo y cliente
                const vehiculo = crearElemento("div", "", tarjeta);
                vehiculo.className = "con-matricula";
                crearElemento("span", cita.vehiculo_matricula, vehiculo).className = "matricula";
                const datos = crearElemento("div", "", vehiculo);
                crearElemento("strong", cita.marca + " " + cita.modelo, datos);
                crearElemento("span", cita.nombre + " " + cita.apellidos, datos).className = "secundario";

                // Motivo
                crearElemento("p", cita.motivo, tarjeta);

                const desplegable = document.createElement("select");
                desplegable.className = "selector-mecanico";
                tarjeta.appendChild(desplegable);

                const opcion1 = document.createElement("option");
                opcion1.textContent = "Elegir mecánico";
                opcion1.value = "";
                desplegable.appendChild(opcion1);

                mecanicos.forEach(mecanico => {
                    const opciones = crearElemento("option", mecanico.nombre, desplegable);
                    opciones.value = mecanico.login;
                });

                const divBotones = crearElemento("div", "", tarjeta);
                divBotones.className = "acciones";

                const confirmar = crearElemento("button", "Confirmar", divBotones);
                confirmar.className = "btn btn-principal btn-pequeno";
                

                const cancelar = crearElemento("button", "Cancelar", divBotones);
                cancelar.className = "btn-texto";

                confirmar.type = "button";
                cancelar.type = "button";

                confirmar.addEventListener("click", function(){
                    if (desplegable.value === ""){
                        mensajePendientes.textContent = "Debes elegir un mecánico para confirmar la cita.";
                        return;
                    }

                    llamarApi("asignar_mecanico", {id_cita: cita.id_cita, mecanico_login: desplegable.value}, token, URL_OFICINA)
                        .then(function(respuesta){
                            if(respuesta.success === false){
                                mensajePendientes.textContent = respuesta.msg;
                                return;
                            }

                            llamarApi("cambiar_estado", {id_cita: cita.id_cita, estado: "confirmada"}, token, URL_OFICINA)
                                .then(function(respuesta){
                                    if(respuesta.success === false){
                                            mensajePendientes.textContent = respuesta.msg;
                                        return;
                                    }
                                    cargarCitas();
                                })


                        })
                })

                cancelar.addEventListener("click", function(){
                    llamarApi("cambiar_estado", {id_cita: cita.id_cita, estado: "cancelada"}, token, URL_OFICINA)
                        .then(function(respuesta){
                            if(respuesta.success === false){
                                mensajePendientes.textContent = respuesta.msg;
                                return;
                            }
                            cargarCitas();
                        })

                })
                

            })

            // Tarjetas del resumen y contador del menú
            const citasConfirmadas = citas.filter(cita => cita.estado === "confirmada");
            const citasTaller = citas.filter(cita => cita.estado === "en_reparacion");

            document.getElementById("resumen-por-confirmar").textContent = citasPendientes.length;
            document.getElementById("contador-citas").textContent = citasPendientes.length;
            document.getElementById("resumen-confirmadas").textContent = citasConfirmadas.length;
            document.getElementById("resumen-taller").textContent = citasTaller.length;

                        // En el taller ahora: las citas en reparación
            const listaTaller = document.getElementById("lista-taller");
            const mensajeTaller = document.getElementById("mensaje-taller");
            listaTaller.innerHTML = "";

            if (citasTaller.length === 0){
                mensajeTaller.textContent = "No hay vehículos en el taller.";
            } else {
                mensajeTaller.textContent = "";
            }

            const estados = ["pendiente", "confirmada", "en_reparacion", "finalizada"];

            citasTaller.forEach(cita => {
                const li = crearElemento("li", "", listaTaller);

                // Matrícula, vehículo y motivo, cliente y horas
                const vehiculo = crearElemento("div", "", li);
                vehiculo.className = "con-matricula";
                crearElemento("span", cita.vehiculo_matricula, vehiculo).className = "matricula";
                const datos = crearElemento("div", "", vehiculo);
                crearElemento("strong", cita.marca + " " + cita.modelo + ", " + cita.motivo, datos);
                const horas = Number(cita.horas_trabajadas ?? 0);
                crearElemento("span", cita.nombre + " " + cita.apellidos + ", " + horas + " h trabajadas", datos).className = "secundario";

                // Barra de 4 pasos, como en el panel del mecánico
                const pasos = crearElemento("div", "", li);
                pasos.className = "pasos";
                const posicion = estados.indexOf(cita.estado);
                for (let i = 0; i < estados.length; i++){
                    const paso = crearElemento("span", "", pasos);
                    if (i <= posicion){
                        paso.className = "hecho";
                    }
                }
            });

        });
}
