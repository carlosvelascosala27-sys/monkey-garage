<?php 
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/model/Usuario.php';



if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    echo json_encode([
        "success" => false,
        "msg" => "Método no permitido.",
        "data" => []
    ]);
    exit;
}

$datos = json_decode(file_get_contents('php://input'), true);
$accion = isset($datos['action']) ? $datos['action'] : null;

$rolesPermitidos = ['admin']; // Define los roles permitidos para acceder a este endpoint
require_once __DIR__ . '/auth.inc.php'; // Esto verificará el token y los roles permitidos

switch($accion){
    case 'mis_datos':
        echo json_encode([
            "success" => true,
            "msg" => "Datos del usuario obtenidos correctamente.",
            "data" => [
                "login" => $usuario->login,
                "nombre" => $usuario->nombre,
                "rol" => $usuario->rol
            ]
        ]);
    break;


    case 'listar_usuarios':
        $usuarios = Usuario::getArray();
        echo json_encode([
            "success" => true,
            "msg" => "Lista de usuarios obtenida correctamente.",
            "data" => $usuarios
        ]);
    break;

    case 'crear_personal':
        $login = trim($datos['login'] ?? '');
        $nombre = trim($datos['nombre'] ?? '');
        $password = $datos['password'] ?? null;
        $rol = $datos['rol'] ?? null;

        if(empty($login) || empty($nombre) || empty($password) || empty($rol)){
            echo json_encode([
                "success" => false,
                "msg" => "Todos los campos son obligatorios.",
                "data" => []
            ]);
            exit;
        }

        if(!in_array($rol, ['mecanico', 'oficina'])){
            echo json_encode([
                "success" => false,
                "msg" => "Rol no válido. Debe ser 'mecanico' o 'oficina'.",
                "data" => []
            ]);
            exit;
        
        }

        $usuarioLogin = Usuario::buscarPorLogin($login);
        if($usuarioLogin){
            echo json_encode([
                "success" => false,
                "msg" => "El login ya existe. Por favor, elige otro.",
                "data" => []
            ]);
            exit;
        }

        $nuevoUsuario = new Usuario($login, $password, $nombre, $rol);
        $nuevoUsuario->insert();

        echo json_encode([
            "success" => true,
            "msg" => "Usuario creado correctamente.",
            "data" => [
                "login" => $nuevoUsuario->login,
                "nombre" => $nuevoUsuario->nombre,
                "rol" => $nuevoUsuario->rol
            ]
        ]);


        break;


    case 'cambiar_rol':
        $login = trim($datos['login'] ?? '');
        $rol = $datos['rol'] ?? null;
        if(!in_array($rol, ['mecanico', 'oficina'])){
            echo json_encode([
                "success" => false,
                "msg" => "Rol no válido. Debe ser 'mecanico' o 'oficina'.",
                "data" => []
            ]);
            exit;
        
        }

        if($login === $usuario->login){
            echo json_encode([
                "success" => false,
                "msg" => "No puedes cambiar tu propio rol.",
                "data" => []
            ]);
            exit;
        }

        $usuarioCambiar = Usuario::buscarPorLogin($login);

        if(!$usuarioCambiar){
            echo json_encode([
                "success" => false,
                "msg" => "El usuario no existe. Por favor, elige otro.",
                "data" => []
            ]);
            exit;
        }

        if($usuarioCambiar->rol === 'cliente'){
            echo json_encode([
                "success" => false,
                "msg" => "No se puede cambiar el rol de un cliente.",
                "data" => []
            ]);
            exit;
        }

        $usuarioCambiar->rol = $rol;
        $usuarioCambiar->update();

        echo json_encode([
            "success" => true,
            "msg" => "Rol cambiado correctamente.",
            "data" => [
                "login" => $usuarioCambiar->login,
                "nombre" => $usuarioCambiar->nombre,
                "rol" => $usuarioCambiar->rol
            ]
        ]);








        break;

    case 'editar_personal':
        $login = trim($datos['login'] ?? '');
        $nombre = trim($datos['nombre'] ?? '');
        $rol = $datos['rol'] ?? null;

        if(empty($nombre)){
            echo json_encode([
                "success" => false,
                "msg" => "El nombre es obligatorio.",
                "data" => []
            ]);
            exit;
        }

        $usuarioEditar = Usuario::buscarPorLogin($login);

        if(!$usuarioEditar){
            echo json_encode([
                "success" => false,
                "msg" => "El usuario no existe.",
                "data" => []
            ]);
            exit;
        }

        if($usuarioEditar->rol === 'cliente'){
            echo json_encode([
                "success" => false,
                "msg" => "No se pueden editar los datos de un cliente.",
                "data" => []
            ]);
            exit;
        }

        // Al admin solo se le cambia el nombre; al resto también el rol
        if($usuarioEditar->rol !== 'admin'){
            if(!in_array($rol, ['mecanico', 'oficina'])){
                echo json_encode([
                    "success" => false,
                    "msg" => "Rol no válido. Debe ser 'mecanico' o 'oficina'.",
                    "data" => []
                ]);
                exit;
            }
            $usuarioEditar->rol = $rol;
        }

        $usuarioEditar->nombre = $nombre;
        $usuarioEditar->update();

        echo json_encode([
            "success" => true,
            "msg" => "Usuario editado correctamente.",
            "data" => [
                "login" => $usuarioEditar->login,
                "nombre" => $usuarioEditar->nombre,
                "rol" => $usuarioEditar->rol
            ]
        ]);
    break;


    default:
        echo json_encode([
            "success" => false,
            "msg" => "Acción no reconocida.",
            "data" => []
        ]);

}