<?php 
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/model/Usuario.php';
require_once __DIR__ . '/model/Cita.php';
require_once __DIR__ . '/model/Vehiculo.php';
require_once __DIR__ . '/model/Cliente.php';
require_once __DIR__ . '/model/Factura.php';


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

    case 'listar_vehiculos':
        $texto = $datos['texto'] ?? '';

        // Validar y establecer la página
        $pagina = (int) ($datos['pagina'] ?? 1);
        if ($pagina < 1){
            $pagina = 1;

        } 

        $tamano = 5;


        $vehiculos = Vehiculo::getPagina($texto, $pagina, $tamano);
        $total = Vehiculo::contarVehiculos($texto);
        echo json_encode([
            "success" => true,
            "msg" => "Vehículos obtenidos correctamente.",
            "data" => [
                "vehiculos" => $vehiculos,
                "total" => $total,
                "tamano" => $tamano
            ]
        ]);
    break;


    case 'borrar_vehiculos':
        $matricula = $datos['matricula'] ?? '';
        $vehiculo = Vehiculo::comprobarVehiculo($matricula);
        if ($vehiculo === false){
            echo json_encode([
            "success" => false,
            "msg" => "El vehiculo no existe",
            "data" => []
        ]);
        exit;
        }else{

            $datos_vehiculo = new Vehiculo ($vehiculo['matricula'], $vehiculo['cliente_dni'], $vehiculo['marca'], $vehiculo['modelo']);
            try{
                $borrar = $datos_vehiculo->delete();
            } catch (PDOException $e) {
                echo json_encode([
                    "success" => false,
                    "msg" => "No se puede borrar este vehículo porque tiene citas asociadas.",
                    "data" => []
                ]);
                exit;
            }
            if($borrar === true){
                echo json_encode([
                "success" => true,
                "msg" => "Los datos del vehiculo se han borrado",
                "data" => []
            ]);
            exit;

            }else{
                echo json_encode([
                "success" => false,
                "msg" => "El vehiculo no se ha podido borrar",
                "data" => []
            ]);
            exit;
            }
        }
        
        break;



    case 'crear_vehiculos':
        $matricula = strtoupper(trim($datos['matricula'] ?? ''));
        $cliente_dni = $datos['cliente_dni'] ?? '';
        $marca = $datos['marca'] ?? '';
        $modelo = $datos['modelo'] ?? '';
        $anio = $datos['anio'] ?? '';
        $color = $datos['color'] ?? '';
        $combustible = $datos['combustible'] ?? '';
        $transmision = $datos['transmision'] ?? '';
        $kilometros = $datos['kilometros'] ?? '';
        
        // Validar los datos obligatorios
        if(empty($matricula) || empty($cliente_dni) || empty($marca) || empty($modelo) || empty($anio) || empty($color) || empty($combustible) || empty($transmision) || $kilometros === ''){
            echo json_encode([
                "success" => false,
                "msg" => "Faltan datos obligatorios.",
                "data" => []
            ]);
            exit;
        }

        $cliente = Cliente::buscarPorDni($cliente_dni);

        if($cliente === false){
            echo json_encode([
                "success" => false,
                "msg" => "Cliente no encontrado.",
                "data" => []
            ]);
            exit;
        }

        $vehiculo = Vehiculo::comprobarVehiculo($matricula);

        if($vehiculo !== false){
            echo json_encode([
                "success" => false,
                "msg" => "El vehículo ya existe.",
                "data" => []
            ]);
            exit;
        }

        try{
            $nuevoVehiculo = new Vehiculo($matricula, $cliente_dni, $marca, $modelo, $anio, $color, $combustible, $transmision, $kilometros);

            $nuevoVehiculo->insert();
            echo json_encode([
                "success" => true,
                "msg" => "Vehículo creado correctamente.",
                "data" => []
            ]);

        }catch(Exception $e){
            echo json_encode([
                "success" => false,
                "msg" => "Error al crear el vehículo",
                "data" => []
            ]);
            exit;
        }


        break;


    case 'editar_vehiculos':
        $matricula = strtoupper(trim($datos['matricula'] ?? ''));
        $marca = $datos['marca'] ?? '';
        $modelo = $datos['modelo'] ?? '';
        $anio = $datos['anio'] ?? '';
        $color = $datos['color'] ?? '';
        $combustible = $datos['combustible'] ?? '';
        $transmision = $datos['transmision'] ?? '';
        $kilometros = $datos['kilometros'] ?? '';

        // Validar los datos obligatorios
        if(empty($matricula) || empty($marca) || empty($modelo) || empty($anio) || empty($color) || empty($combustible) || empty($transmision) || $kilometros === ''){
            echo json_encode([
                "success" => false,
                "msg" => "Faltan datos obligatorios.",
                "data" => []
            ]);
            exit;
        }

        $vehiculoExistente = Vehiculo::comprobarVehiculo($matricula);

        if($vehiculoExistente === false){
            echo json_encode([
                "success" => false,
                "msg" => "El vehículo no existe.",
                "data" => []
            ]);
            exit;
        }

        try{
            $vehiculo = new Vehiculo($matricula, $vehiculoExistente['cliente_dni'], $marca, $modelo, $anio, $color, $combustible, $transmision, $kilometros);
            if ($vehiculo->update()) {
                echo json_encode([
                    "success" => true,
                    "msg" => "Vehículo actualizado correctamente.",
                    "data" => []
                ]);
            } else {
                echo json_encode([
                    "success" => false,
                    "msg" => "No se pudo actualizar el vehículo.",
                    "data" => []
                ]);
            }
        }catch(Exception $e){
            echo json_encode([
                "success" => false,
                "msg" => "Error al actualizar el vehículo",
                "data" => []
            ]);
            exit;
        }

        break;


    case 'generar_factura':
        $id_cita = $datos['id_cita'] ?? 0;
        $cita = Cita::buscarPorId($id_cita);
        if($cita === null){
            echo json_encode([
                "success" => false,
                "msg" => "Cita no encontrada.",
                "data" => [],
                
            ]);
            exit;
        }

        $estadoCita = $cita->estado;
        if($estadoCita !== 'finalizada'){
            echo json_encode([
                "success" => false,
                "msg" => "La cita no está finalizada, no se puede generar la factura.",
                "data" => [],
            
            ]);
            exit;
        }

        $facturaCita = Factura::existeFacturaParaCita($id_cita);
        if($facturaCita === true){
            echo json_encode([
                "success" => false,
                "msg" => "Ya existe una factura para esta cita.",
                "data" => [],
                
            ]);
            exit;
        }

        $factura = Factura::generarDesdeCita($cita);
        if($factura->insert() === false){
            echo json_encode([
                "success" => false,
                "msg" => "Error al generar la factura.",
                "data" => []
            ]);
            exit;
        }

        echo json_encode([
            "success" => true,
            "msg" => "Factura generada correctamente.",
            "data" => [
                "numero_factura" => $factura->numero_factura,
                "id_cita" => $factura->id_cita,
                "fecha" => $factura->fecha,
                "mano_obra" => $factura->mano_obra,
                "subtotal" => $factura->subtotal,
                "iva" => $factura->iva,
                "total" => $factura->total
            ]
        ]);
        break;


    case 'previsualizar_facturas':
        $id_cita = $datos['id_cita'] ?? 0;
        $cita = Cita::buscarPorId($id_cita);
        if($cita === null){
            echo json_encode([
                "success" => false,
                "msg" => "Cita no encontrada.",
                "data" => [],
                
            ]);
            exit;
        }

        $estadoCita = $cita->estado;
        if($estadoCita !== 'finalizada'){
            echo json_encode([
                "success" => false,
                "msg" => "La cita no está finalizada, no se puede generar la factura.",
                "data" => [],
            
            ]);
            exit;
        }

        $facturaCita = Factura::existeFacturaParaCita($id_cita);
        if($facturaCita === true){
            echo json_encode([
                "success" => false,
                "msg" => "Ya existe una factura para esta cita.",
                "data" => [],
                
            ]);
            exit;
        }

        $factura = Factura::generarDesdeCita($cita);
        echo json_encode([
            "success" => true,
            "msg" => "Factura previsualizada correctamente.",
            "data" => [
                "id_cita" => $cita->id_cita,
                "horas" => $cita->horas_trabajadas ?? 0,
                "mano_obra" => $factura->mano_obra,
                "piezas" => $cita->listarPiezas(),
                "subtotal" => $factura->subtotal,
                "iva" => $factura->iva,
                "total" => $factura->total
            ]
        ]);

        break;


    case 'listar_facturas':
        $texto = $datos['texto'] ?? '';

        // Validar y establecer la página
        $pagina = (int) ($datos['pagina'] ?? 1);
        if ($pagina < 1){
            $pagina = 1;
        }

        $tamano = 5;

        $facturas = Factura::getPagina($texto, $pagina, $tamano);
        $total = Factura::contarFacturas($texto);
        echo json_encode([
            "success" => true,
            "msg" => "Facturas obtenidas correctamente.",
            "data" => [
                "facturas" => $facturas,
                "total" => $total,
                "tamano" => $tamano
            ]
        ]);
        break;

    case 'resumen_facturas':
        $resumen = Factura::resumenMes();
        echo json_encode([
            "success" => true,
            "msg" => "Resumen de facturas obtenido correctamente.",
            "data" => $resumen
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