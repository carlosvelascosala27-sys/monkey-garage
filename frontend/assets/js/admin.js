const token = localStorage.getItem("token");
const URL_ADMIN = "/monkey-garage/backend/admin_sw.php";
const modalUsuario = document.getElementById("modal-usuario");
let loginEditando = null; // Login del usuario que se está editando (null = crear uno nuevo)
let filtroActual = "todos"; // Filtro de la tabla: "todos", "personal" o "cliente"
let todosUsuarios = []; // Todos los usuarios que llegan del servidor
let paginaUsuarios = 1; // Página actual de la tabla
const TAMANO_PAGINA = 8; // Usuarios por página

// Texto de cada rol para la tabla
const nombresRol = {admin: "Admin", oficina: "Oficina", mecanico: "Mecánico", cliente: "Cliente"};

// Crea un elemento con texto y lo añade al padre (copiada de cliente.js)
function crearElemento(etiqueta, texto, padre){
    const elemento = document.createElement(etiqueta);
    elemento.textContent = texto;
    padre.appendChild(elemento);
    return elemento;
}

// Nombre, login e iniciales del admin en el sidebar y en el saludo
function cargarDatosUsuario(){
    llamarApi("mis_datos", {}, token, URL_ADMIN)
        .then(function(respuesta){
            // Si el token no vale (sesión caducada o no es admin), vuelta al login
            if(respuesta.success === false){
                window.location.href = "../personal/";
                return;
            }

            const nombre = respuesta.data.nombre;
            document.getElementById("usuario-nombre").textContent = nombre;
            document.getElementById("nombre-usuario").textContent = nombre;
            document.getElementById("usuario-login").textContent = respuesta.data.login;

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

// Pestañas del sidebar (igual que en oficina.js)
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

// Abre el modal en modo editar: nombre relleno, login bloqueado y rol (si no es admin)
function abrirEditar(usuario){
    loginEditando = usuario.login;
    document.getElementById("fu-login").value = usuario.login;
    document.getElementById("fu-login").readOnly = true;
    document.getElementById("fu-nombre").value = usuario.nombre;
    document.getElementById("campo-password").style.display = "none";

    // Al admin no se le cambia el rol, así que el select se oculta
    if(usuario.rol === "admin"){
        document.getElementById("campo-rol").style.display = "none";
    } else {
        document.getElementById("campo-rol").style.display = "flex";
        document.getElementById("fu-rol").value = usuario.rol;
    }

    document.getElementById("titulo-form-usuario").textContent = "Editar usuario";
    document.getElementById("mensaje-form-usuario").textContent = "";
    modalUsuario.style.display = "flex";
}

// Pide los usuarios al servidor, pinta las tarjetas y luego la tabla
function cargarUsuarios(){
    const mensaje = document.getElementById("mensaje-usuarios");
    mensaje.textContent = "";

    llamarApi("listar_usuarios", {}, token, URL_ADMIN)
        .then(function(respuesta){
            if(respuesta.success === false){
                mensaje.textContent = respuesta.msg;
                return;
            }

            todosUsuarios = respuesta.data;

            // Tarjetas: cuántos hay de cada rol
            document.getElementById("resumen-mecanicos").textContent = todosUsuarios.filter(u => u.rol === "mecanico").length;
            document.getElementById("resumen-oficina").textContent = todosUsuarios.filter(u => u.rol === "oficina").length;
            document.getElementById("resumen-admin").textContent = todosUsuarios.filter(u => u.rol === "admin").length;
            document.getElementById("resumen-clientes").textContent = todosUsuarios.filter(u => u.rol === "cliente").length;

            pintarTablaUsuarios();
        });
}

// Aplica filtro y buscador sobre todosUsuarios, y pinta solo la página actual
function pintarTablaUsuarios(){
    const mensaje = document.getElementById("mensaje-usuarios");
    mensaje.textContent = "";

    // 1. Filtro por tipo: personal = todo lo que no es cliente
    let usuariosFiltrados = todosUsuarios;
    if(filtroActual === "personal"){
        usuariosFiltrados = todosUsuarios.filter(u => u.rol !== "cliente");
    } else if(filtroActual === "cliente"){
        usuariosFiltrados = todosUsuarios.filter(u => u.rol === "cliente");
    }

    // 2. Buscador: el texto puede estar en el login (correo o código) o en el nombre
    const texto = document.getElementById("buscar-usuario").value.trim().toLowerCase();
    if(texto !== ""){
        usuariosFiltrados = usuariosFiltrados.filter(u =>
            u.login.toLowerCase().includes(texto) || u.nombre.toLowerCase().includes(texto)
        );
    }

    if(usuariosFiltrados.length === 0){
        mensaje.textContent = "No hay usuarios que coincidan con la búsqueda.";
    }

    // 3. Paginación: me quedo con los de la página actual (slice no incluye el final)
    const desplazamiento = (paginaUsuarios - 1) * TAMANO_PAGINA;
    const usuariosPagina = usuariosFiltrados.slice(desplazamiento, desplazamiento + TAMANO_PAGINA);

    const tabla = document.getElementById("tabla-usuarios");
    tabla.innerHTML = "";

    usuariosPagina.forEach(usuario => {
        const tr = crearElemento("tr", "", tabla);
        crearElemento("strong", usuario.login, crearElemento("td", "", tr));
        crearElemento("td", usuario.nombre, tr);
        crearElemento("span", nombresRol[usuario.rol], crearElemento("td", "", tr)).className = "rol";

        const acciones = crearElemento("td", "", tr);
        acciones.className = "numero";

        // Los clientes solo se ven: sus datos de verdad están en la tabla cliente
        if(usuario.rol !== "cliente"){
            const editar = crearElemento("button", "Editar", acciones);
            editar.type = "button";
            editar.className = "btn btn-secundario btn-pequeno";
            editar.addEventListener("click", function(){
                abrirEditar(usuario);
            });
        }
    });

    pintarPaginadorUsuarios(usuariosFiltrados.length);
}

// Botones Anterior / 1, 2... / Siguiente (igual que en vehículos)
function pintarPaginadorUsuarios(total){
    const paginador = document.getElementById("paginador-usuarios");
    paginador.innerHTML = "";
    const totalPaginas = Math.ceil(total / TAMANO_PAGINA);

    // Con una sola página no hace falta paginador
    if(totalPaginas <= 1){
        return;
    }

    const anterior = crearElemento("button", "Anterior", paginador);
    anterior.type = "button";
    if(paginaUsuarios === 1){
        anterior.disabled = true;
    }
    anterior.addEventListener("click", function(){
        paginaUsuarios--;
        pintarTablaUsuarios();
    });

    for(let i = 1; i <= totalPaginas; i++){
        const botonPagina = crearElemento("button", i, paginador);
        botonPagina.type = "button";
        if(i === paginaUsuarios){
            botonPagina.className = "activo";
        }
        botonPagina.addEventListener("click", function(){
            paginaUsuarios = i;
            pintarTablaUsuarios();
        });
    }

    const siguiente = crearElemento("button", "Siguiente", paginador);
    siguiente.type = "button";
    if(paginaUsuarios >= totalPaginas){
        siguiente.disabled = true;
    }
    siguiente.addEventListener("click", function(){
        paginaUsuarios++;
        pintarTablaUsuarios();
    });
}

// Buscador: filtra mientras se escribe y vuelve a la página 1
document.getElementById("buscar-usuario").addEventListener("input", function(){
    paginaUsuarios = 1;
    pintarTablaUsuarios();
});

// Botones del filtro: marcan el activo y vuelven a pintar la tabla
document.querySelectorAll("#filtros-rol a").forEach(enlace => {
    enlace.addEventListener("click", function(evento){
        evento.preventDefault();
        document.querySelectorAll("#filtros-rol a").forEach(e => e.classList.remove("activo"));
        enlace.classList.add("activo");
        filtroActual = enlace.dataset.filtro;
        paginaUsuarios = 1;
        pintarTablaUsuarios();
    });
});

// Abrir el modal de nuevo usuario con el formulario vacío
document.getElementById("btn-nuevo-usuario").addEventListener("click", function(){
    loginEditando = null;
    document.getElementById("form-usuario").reset();
    document.getElementById("fu-login").readOnly = false;
    document.getElementById("campo-password").style.display = "flex";
    document.getElementById("campo-rol").style.display = "flex";
    document.getElementById("titulo-form-usuario").textContent = "Nuevo usuario";
    document.getElementById("mensaje-form-usuario").textContent = "";
    modalUsuario.style.display = "flex";
});

document.getElementById("cerrar-modal-usuario").addEventListener("click", function(){
    modalUsuario.style.display = "none";
});

// Guardar el formulario: crea una cuenta nueva o edita nombre y rol, según loginEditando
document.getElementById("form-usuario").addEventListener("submit", function(e){
    e.preventDefault();

    let accion = "crear_personal";
    let datosUsuario = {
        login: document.getElementById("fu-login").value.trim(),
        nombre: document.getElementById("fu-nombre").value.trim(),
        password: document.getElementById("fu-password").value,
        rol: document.getElementById("fu-rol").value
    };

    if(loginEditando !== null){
        accion = "editar_personal";
        datosUsuario = {
            login: loginEditando,
            nombre: document.getElementById("fu-nombre").value.trim(),
            rol: document.getElementById("fu-rol").value
        };
    }

    llamarApi(accion, datosUsuario, token, URL_ADMIN)
        .then(function(respuesta){
            if(respuesta.success === false){
                document.getElementById("mensaje-form-usuario").textContent = respuesta.msg;
                return;
            }
            modalUsuario.style.display = "none";
            cargarUsuarios();
        });
});

cargarDatosUsuario();
iniciarPestanas();
cargarUsuarios();
