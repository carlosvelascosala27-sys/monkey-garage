const token = localStorage.getItem("token");
const URL_OFICINA = "/monkey-garage/backend/oficina_sw.php";
let mecanicos = []; // Array de mecánicos, para rellenar el select de citas
let paginaVehiculos = 1; // Página actual de la lista de vehículos
let matriculaEditando = null; // Matrícula del vehículo que se está editando, si hay alguno
let citaFacturando = null; // Cita que se está facturando, si hay alguna
const modalFactura = document.getElementById("modal-factura");
let paginaFacturas = 1;
const modalFacturas = document.getElementById("modal-facturas");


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
cargarResumenFacturas();

// Pasa 12.5 a "12,50 €" (copiada de cliente.js)
function formatearDinero(valor){
    return Number(valor).toFixed(2).replace(".", ",") + " €";
}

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


            const citasPorFacturar = citas.filter(cita => cita.estado === "finalizada" && cita.numero_factura === null);
            const listaFacturas = document.getElementById("lista-facturas");
            listaFacturas.innerHTML = ""; 
            const avisoFacturas = document.getElementById("aviso-por-facturar");
            avisoFacturas.innerHTML = "";
            if(citasPorFacturar.length !== 0){
                avisoFacturas.textContent = "Hay " + citasPorFacturar.length + " cita(s) finalizada(s) sin facturar.";
            }else{
                avisoFacturas.textContent = "No hay citas finalizadas sin facturar.";
            }

            citasPorFacturar.forEach(cita => {
                const li = crearElemento("li", "", listaFacturas);

                // Datos de la cita: número, vehículo, cliente y fecha
                const info = crearElemento("div", "", li);
                crearElemento("strong", "Cita #" + cita.id_cita + ", " + cita.marca + " " + cita.modelo, info);
                crearElemento("span", cita.nombre + " " + cita.apellidos + ", " + formatearFecha(cita.fecha), info).className = "secundario";

                // Botón para generar la factura de esta cita
                const generar = crearElemento("button", "Generar factura", li);
                generar.type = "button";
                generar.className = "btn btn-principal btn-pequeno";

                generar.addEventListener("click", function(){
                    llamarApi("previsualizar_facturas", {id_cita: cita.id_cita}, token, URL_OFICINA)
                        .then(function(respuesta){
                            if(respuesta.success === false){
                                avisoFacturas.textContent = respuesta.msg;
                                return;
                            }
                            citaFacturando = cita.id_cita;
                            pintarPrevisualizacionFactura(respuesta.data);
                            modalFactura.style.display = "flex";
                        })
                        
                });
            })

        });
}

// Rellena el modal con el desglose de la factura antes de emitirla
function pintarPrevisualizacionFactura(datos){
    document.getElementById("titulo-factura").textContent = "Factura de la cita #" + datos.id_cita;
    document.getElementById("factura-horas").textContent = Number(datos.horas) + " h trabajadas";

    // Tabla de piezas
    const tablaPiezas = document.getElementById("factura-piezas");
    tablaPiezas.innerHTML = "";

    if(datos.piezas.length === 0){
        const tr = crearElemento("tr", "", tablaPiezas);
        const celda = crearElemento("td", "Sin piezas", tr);
        celda.colSpan = 3;
    } else {
        datos.piezas.forEach(pieza => {
            const importe = Number(pieza.cantidad) * Number(pieza.precio_unitario);
            const tr = crearElemento("tr", "", tablaPiezas);
            crearElemento("td", pieza.nombre, tr);
            crearElemento("td", pieza.cantidad, tr).className = "numero";
            crearElemento("td", importe.toFixed(2).replace(".", ",") + " €", tr).className = "numero";
        });
    }

    // Importes
    document.getElementById("factura-mano-obra").textContent = Number(datos.mano_obra).toFixed(2).replace(".", ",") + " €";
    document.getElementById("factura-subtotal").textContent = Number(datos.subtotal).toFixed(2).replace(".", ",") + " €";
    document.getElementById("factura-iva").textContent = Number(datos.iva).toFixed(2).replace(".", ",") + " €";
    document.getElementById("factura-total").textContent = Number(datos.total).toFixed(2).replace(".", ",") + " €";

    document.getElementById("mensaje-factura").textContent = "";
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


// Cerrar el modal de la factura sin emitirla (X y botón Cancelar)
document.getElementById("cerrar-modal-factura").addEventListener("click", function(){
    modalFactura.style.display = "none";
});

document.getElementById("btn-cancelar-factura").addEventListener("click", function(){
    modalFactura.style.display = "none";
});

// Emitir la factura de la cita que se está previsualizando
document.getElementById("btn-emitir-factura").addEventListener("click", function(){
    const mensajeFactura = document.getElementById("mensaje-factura");

    llamarApi("generar_factura", {id_cita: citaFacturando}, token, URL_OFICINA)
        .then(function(respuesta){
            if(respuesta.success === false){
                mensajeFactura.textContent = respuesta.msg;
                return;
            }
            modalFactura.style.display = "none";
            citaFacturando = null;
            cargarCitas();
            cargarResumenFacturas();
        });
});


// 2. Carga una página de facturas emitidas, filtradas por DNI o matrícula
function cargarFacturas(){
    const texto = document.getElementById("buscar-factura").value.trim();

    const mensajeFacturas = document.getElementById("mensaje-facturas");
    mensajeFacturas.textContent = "";

    llamarApi("listar_facturas", {pagina: paginaFacturas, texto: texto}, token, URL_OFICINA)
        .then(function(respuesta){
            if(respuesta.success === false){
                mensajeFacturas.textContent = respuesta.msg;
                return;
            }

            const tablaFacturas = document.getElementById("tabla-facturas");
            tablaFacturas.innerHTML = "";

            if(respuesta.data.facturas.length === 0){
                mensajeFacturas.textContent = "No hay facturas que coincidan con la búsqueda.";
            }

            respuesta.data.facturas.forEach(factura => {
                const tr = crearElemento("tr", "", tablaFacturas);

                // La fecha de la factura llega como "2026-12-05" (sin hora)
                const partes = factura.fecha.split("-");
                crearElemento("td", factura.numero_factura, tr);
                crearElemento("td", partes[2] + "/" + partes[1] + "/" + partes[0], tr);
                crearElemento("td", factura.marca + " " + factura.modelo + " · " + factura.vehiculo_matricula, tr);
                crearElemento("td", factura.nombre + " " + factura.apellidos, tr).className = "col-extra";
                crearElemento("td", formatearDinero(factura.total), tr).className = "numero";

                // Celda para el botón "Ver" (lo añadimos después)
                const acciones = crearElemento("td", "", tr);
                const ver = crearElemento("button", "Ver", acciones);
                ver.type = "button";
                ver.className = "btn-texto";
                ver.addEventListener("click", function(){
                    imprimirFactura(factura);
                });
            });

            pintarPaginadorFacturas(respuesta.data.total, respuesta.data.tamano);
        });
}

// 3. Botones Anterior / 1, 2... / Siguiente de las facturas
function pintarPaginadorFacturas(total, tamano){
    const paginador = document.getElementById("paginador-facturas");
    paginador.innerHTML = "";
    const totalPaginas = Math.ceil(total / tamano);

    const anterior = crearElemento("button", "Anterior", paginador);
    anterior.type = "button";
    if(paginaFacturas === 1){
        anterior.disabled = true;
    }
    anterior.addEventListener("click", function(){
        paginaFacturas--;
        cargarFacturas();
    });

    for(let i = 1; i <= totalPaginas; i++){
        const botonPagina = crearElemento("button", i, paginador);
        botonPagina.type = "button";
        if(i === paginaFacturas){
            botonPagina.className = "activo";
        }
        botonPagina.addEventListener("click", function(){
            paginaFacturas = i;
            cargarFacturas();
        });
    }

    const siguiente = crearElemento("button", "Siguiente", paginador);
    siguiente.type = "button";
    if(paginaFacturas >= totalPaginas){
        siguiente.disabled = true;
    }
    siguiente.addEventListener("click", function(){
        paginaFacturas++;
        cargarFacturas();
    });
}

// 4. Abrir el modal desde "Ver todas" y cerrarlo con la X
document.getElementById("btn-ver-facturas").addEventListener("click", function(evento){
    evento.preventDefault();
    paginaFacturas = 1;
    cargarFacturas();
    modalFacturas.style.display = "flex";
});

document.getElementById("cerrar-modal-facturas").addEventListener("click", function(){
    modalFacturas.style.display = "none";
});

// 5. Buscador: filtra mientras se escribe y vuelve a la página 1
document.getElementById("buscar-factura").addEventListener("input", function(){
    paginaFacturas = 1;
    cargarFacturas();
});

// Abre la factura en una pestaña nueva para imprimirla o guardarla en PDF (copiada de cliente.js)
function imprimirFactura(factura){
    const ventana = window.open("", "_blank");
    const partes = factura.fecha.split("-");
    const fecha = partes[2] + "/" + partes[1] + "/" + partes[0];
    const repuestos = Number(factura.subtotal) - Number(factura.mano_obra);

    ventana.document.write(`
        <html>
        <head>
            <title>Factura ${factura.numero_factura}</title>
            <style>
                body { font-family: Arial, Helvetica, sans-serif; color: #222; max-width: 700px; margin: 40px auto; padding: 0 20px; }
                h1 { margin-bottom: 4px; color: #2e7d32; }
                h2 { margin-top: 0; font-weight: normal; border-bottom: 2px solid #2e7d32; padding-bottom: 10px; }
                .datos p { margin: 6px 0; }
                table { width: 100%; border-collapse: collapse; margin-top: 24px; }
                th, td { padding: 10px; border-bottom: 1px solid #ddd; text-align: left; }
                .numero { text-align: right; }
                .total td { font-weight: bold; font-size: 18px; border-top: 2px solid #2e7d32; border-bottom: none; }
                @media print { body { margin: 0; max-width: none; } }
            </style>
        </head>
        <body>
            <h1>Monkey Garage</h1>
            <h2>Factura nº ${factura.numero_factura}</h2>
            <div class="datos">
                <p><strong>Fecha:</strong> ${fecha}</p>
                <p><strong>Cliente:</strong> ${factura.nombre} ${factura.apellidos}</p>
                <p><strong>Vehículo:</strong> ${factura.marca} ${factura.modelo} (${factura.vehiculo_matricula})</p>
                <p><strong>Cita:</strong> #${factura.id_cita}</p>
            </div>
            <table>
                <tr><td>Mano de obra</td><td class="numero">${formatearDinero(factura.mano_obra)}</td></tr>
                <tr><td>Repuestos</td><td class="numero">${formatearDinero(repuestos)}</td></tr>
                <tr><td>Subtotal</td><td class="numero">${formatearDinero(factura.subtotal)}</td></tr>
                <tr><td>IVA (21 %)</td><td class="numero">${formatearDinero(factura.iva)}</td></tr>
                <tr class="total"><td>Total</td><td class="numero">${formatearDinero(factura.total)}</td></tr>
            </table>
        </body>
        </html>
    `);
    ventana.document.close();
    ventana.print();
}

// Pinta la tarjeta "Facturado este mes"
function cargarResumenFacturas() {
    llamarApi("resumen_facturas", {}, token, URL_OFICINA)
        .then(respuesta => {
            if (!respuesta.success) {
                return;
            }
            document.getElementById("resumen-facturado").textContent = formatearDinero(respuesta.data.total);
            document.getElementById("resumen-facturas-mes").textContent = respuesta.data.cantidad + " facturas emitidas";
        });
}


