const token = localStorage.getItem("token");
const URL_OFICINA = "/monkey-garage/backend/oficina_sw.php";
let mecanicos = []; // Array de mecánicos, para rellenar el select de citas
let paginaVehiculos = 1; // Página actual de la lista de vehículos
let matriculaEditando = null; // Matrícula del vehículo que se está editando, si hay alguno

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
cargarVehiculos();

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


function cargarVehiculos(){
    const texto = document.getElementById("buscar-vehiculo").value.trim();

    const mensajeVehiculos = document.getElementById("mensaje-vehiculos");
    mensajeVehiculos.innerHTML = "";

    llamarApi("listar_vehiculos", {pagina: paginaVehiculos, texto: texto}, token, URL_OFICINA)
        .then(function(respuesta){
            if(respuesta.success === false){
                mensajeVehiculos.textContent = respuesta.msg;
                return;
            }

            const tablaVehiculos = document.getElementById("tabla-vehiculos");
            tablaVehiculos.innerHTML = "";

            if(respuesta.data.vehiculos.length === 0){
                mensajeVehiculos.textContent = "No hay vehículos que coincidan con la búsqueda.";
            }

            respuesta.data.vehiculos.forEach(vehiculo => {
                const tr = crearElemento("tr", "", tablaVehiculos);
                crearElemento("td", vehiculo.matricula, tr);
                crearElemento("td", vehiculo.marca + " " + vehiculo.modelo, tr);
                crearElemento("td", vehiculo.nombre + " " + vehiculo.apellidos, tr);
                crearElemento("td", vehiculo.combustible, tr).className = "col-extra";
                crearElemento("td", vehiculo.kilometros + " km", tr).className = "numero col-extra";

                const acciones = crearElemento("td", "", tr);
                
                const editar = crearElemento("button", "Editar", acciones);
                editar.className = "btn-texto";
                editar.type = "button";
                editar.addEventListener("click", function(){
                    document.getElementById("fv-matricula").readOnly = true;
                    document.getElementById("fv-matricula").value = vehiculo.matricula;
                    document.getElementById("fv-dni").readOnly = true;
                    document.getElementById("fv-dni").value = vehiculo.cliente_dni;
                    document.getElementById("fv-marca").value = vehiculo.marca;
                    document.getElementById("fv-modelo").value = vehiculo.modelo;
                    document.getElementById("fv-anio").value = vehiculo.anio;
                    document.getElementById("fv-color").value = vehiculo.color;
                    document.getElementById("fv-combustible").value = vehiculo.combustible;
                    document.getElementById("fv-transmision").value = vehiculo.transmision;
                    document.getElementById("fv-kilometros").value = vehiculo.kilometros;
                    matriculaEditando = vehiculo.matricula;

                    const tituloModal = document.getElementById("titulo-form-vehiculo");
                    tituloModal.textContent = "Editar vehículo";
                    modalOficina.style.display = "flex";
                })

                const borrar = crearElemento("button", "Borrar", acciones);
                borrar.className = "btn-texto";
                borrar.type = "button";
                borrar.addEventListener("click", function(){
                    if(!confirm("¿Seguro que quieres borrar el vehículo " + vehiculo.matricula + "?")){
                        return;
                    }

                    llamarApi("borrar_vehiculos", {matricula: vehiculo.matricula}, token, URL_OFICINA)
                        .then(function(respuesta){
                            if(respuesta.success === false){
                                mensajeVehiculos.textContent = respuesta.msg;
                                return;
                            }
                            cargarVehiculos();
                        })
                })



            })
            pintarPaginadorVehiculos(respuesta.data.total, respuesta.data.tamano);

        })
            
}

function pintarPaginadorVehiculos(total, tamano){
    const paginador = document.getElementById("paginador-vehiculos");
    paginador.innerHTML = "";
    const anterior = document.createElement("button");
    anterior.textContent = "Anterior";
    if(paginaVehiculos === 1){
        anterior.disabled = true;
    }
    paginador.appendChild(anterior);

    anterior.addEventListener("click", function(){
        paginaVehiculos--;
        cargarVehiculos();
    });

    

    const totalPaginas = Math.ceil(total / tamano);

    for (let i = 1; i <= totalPaginas; i++){
        const botonPagina = document.createElement("button");
        botonPagina.textContent = i;
        botonPagina.addEventListener("click", function(){
            paginaVehiculos = i;
            cargarVehiculos();
        });
        if (i === paginaVehiculos){
            botonPagina.className = "activo";
        }
        paginador.appendChild(botonPagina);
    }

    const siguiente = document.createElement("button");
    siguiente.textContent = "Siguiente";
    if(paginaVehiculos >= totalPaginas){
        siguiente.disabled = true;
    }
    paginador.appendChild(siguiente);
    siguiente.addEventListener("click", function(){
        paginaVehiculos++;
        cargarVehiculos();
    });

}

const buscarVehiculoInput = document.getElementById("buscar-vehiculo");
buscarVehiculoInput.addEventListener("input", function(){
    paginaVehiculos = 1;
    cargarVehiculos();
});


const oficinaForm = document.getElementById("form-vehiculo");
const modalOficina = document.getElementById("modal-oficina");

const abrirModalBtn = document.getElementById("btn-nuevo-vehiculo");
abrirModalBtn.addEventListener("click", function(){
    oficinaForm.reset();
    const mensaje = document.getElementById("mensaje-form-vehiculo");
    mensaje.innerHTML = "";

    const tituloModal = document.getElementById("titulo-form-vehiculo");
    tituloModal.textContent = "Añadir vehículo";
    modalOficina.style.display = "flex";

    matriculaEditando = null;
    document.getElementById("fv-matricula").readOnly = false;
    document.getElementById("fv-dni").readOnly = false;
})

const cerrarModalBtn = document.getElementById("cerrar-modal-oficina");
cerrarModalBtn.addEventListener("click", function(){
    modalOficina.style.display = "none";
})


oficinaForm.addEventListener("submit", function(e){
    e.preventDefault();
    const datosVehiculo = {
        matricula: document.getElementById("fv-matricula").value.trim(),
        cliente_dni: document.getElementById("fv-dni").value.trim(),
        marca: document.getElementById("fv-marca").value.trim(),
        modelo: document.getElementById("fv-modelo").value.trim(),
        anio: document.getElementById("fv-anio").value,
        color: document.getElementById("fv-color").value.trim(),
        combustible: document.getElementById("fv-combustible").value,
        transmision: document.getElementById("fv-transmision").value,
        kilometros: document.getElementById("fv-kilometros").value
    };
    let accion = "crear_vehiculos";


    if(matriculaEditando !== null){
        accion = "editar_vehiculos";
    }

    llamarApi(accion, datosVehiculo, token, URL_OFICINA)
        .then(function(respuesta){
            const mensaje = document.getElementById("mensaje-form-vehiculo");
            if(respuesta.success === false){
                mensaje.textContent = respuesta.msg;
                return;
            }
            modalOficina.style.display = "none";
            cargarVehiculos();
        })

})



