<?php 
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/model/Usuario.php';
require_once __DIR__ . '/model/Cita.php';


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

$rolesPermitidos = ['oficina', 'admin']; // Define los roles permitidos para acceder a este endpoint
require_once __DIR__ . '/auth.inc.php'; // Esto verificará el token y los roles permitidos

switch($accion){
    case 'listar_citas':
        $citas = Cita::getTodasCitasConDatos();
        echo json_encode([
            "success" => true,
            "msg" => "Datos de las citas obtenidos correctamente.",
            "data" => $citas,
            
        ]);
        break;


    case 'cambiar_estado':
        $id_cita = $datos['id_cita'] ?? 0;
        $estado = $datos['estado'] ?? '';

        $cita = Cita::buscarPorId($id_cita);

        if($cita === null){
            echo json_encode([
                "success" => false,
                "msg" => "Cita no encontrada.",
                "data" => [],
                
            ]);
            exit;
        }
        if($cita->estado != 'pendiente' || !in_array($estado, ['confirmada', 'cancelada'])){
            echo json_encode([
                "success" => false,
                "msg" => "Cambio de estado no permitido.",
                "data" => [],
                
            ]);
            exit;
        }
        $cita->estado = $estado;
        if (!$cita->update()) {
            echo json_encode([
                "success" => false,
                "msg" => "No se pudo actualizar la cita.",
                "data" => []
            ]);
            exit;
        }
        echo json_encode([
            "success" => true,
            "msg" => "Estado actualizado.",
            "data" => ["estado" => $estado],
                
        ]);

    break;

    case 'asignar_mecanico':
        $id_cita = $datos['id_cita'] ?? null;
        $mecanico_login = $datos['mecanico_login'] ?? null;
        if ($id_cita === null || $mecanico_login === null) {
            echo json_encode([
                "success" => false,
                "msg" => "Faltan parámetros.",
                "data" => []
            ]);
            exit;
        }
        $cita = Cita::buscarPorId($id_cita);

        if($cita === null){
            echo json_encode([
                "success" => false,
                "msg" => "Cita no encontrada.",
                "data" => [],
                
            ]);
            exit;
        }


        if (!in_array($cita->estado, ['pendiente', 'confirmada'])) {
            echo json_encode([
                "success" => false,
                "msg" => "No se puede asignar un mecánico a una cita que no esté pendiente o confirmada.",
                "data" => []
            ]);
            exit;
        }

        try{
            $mecanico = Usuario::buscarPorLogin($mecanico_login);
            if ($mecanico === null || $mecanico->rol !== 'mecanico') {
                echo json_encode([
                    "success" => false,
                    "msg" => "Mecánico no encontrado o no válido.",
                    "data" => []
                ]);
                exit;
            }

            $cita->mecanico_login = $mecanico_login;
            if (!$cita->update()) {
                echo json_encode([
                    "success" => false,
                    "msg" => "No se pudo asignar el mecánico.",
                    "data" => []
                ]);
                exit;
            }

            echo json_encode([
                "success" => true,
                "msg" => "Mecánico asignado correctamente.",
                "data" => ["mecanico_login" => $mecanico_login],
                
            ]);

        }catch(Exception $e){
            echo json_encode([
                "success" => false,
                "msg" => "Error al asignar mecánico: " . $e->getMessage(),
                "data" => []
            ]);
            exit;
        }
    break;



    case 'listar_mecanicos':
        $mecanicos = Usuario::getMecanicos();
        echo json_encode([
            "success" => true,
            "msg" => "Datos de los mecánicos obtenidos correctamente.",
            "data" => $mecanicos,
            
        ]);
    break;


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


    default:
        echo json_encode([
            "success" => false,
            "msg" => "Acción no reconocida.",
            "data" => []
        ]);
        break;
}