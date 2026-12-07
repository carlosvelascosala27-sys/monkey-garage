<?php
require_once __DIR__ . "/Conexion.php";
class Factura{
    private $numero_factura;
    private $id_cita;
    private $fecha;
    private $mano_obra;
    private $subtotal;
    private $iva;
    private $total;

    public function __construct($id_cita, $fecha, $mano_obra, $subtotal, $iva, $total, $numero_factura = null){
        $this->id_cita = $id_cita;
        $this->fecha = $fecha;
        $this->mano_obra = $mano_obra;
        $this->subtotal = $subtotal;
        $this->iva = $iva;
        $this->total = $total;
        $this->numero_factura = $numero_factura;
    }

    public function __get($property){
        $get = ['numero_factura', 'id_cita', 'fecha', 'mano_obra', 'subtotal', 'iva', 'total'];
        if (in_array($property, $get, true)){
            return $this->$property;
        } else{
            throw new Exception("El atributo $property no se puede leer", 1);
        }
    }

    public function __set($property, $valor){
        $set = ['fecha', 'mano_obra', 'subtotal', 'iva', 'total'];
        if(in_array($property, $set, true)){
            $this->$property = $valor;
        } else{
            throw new Exception("El atributo $property no se puede escribir", 1);
        }
    }


        public function insert() {
        $conexion = Conexion::getInstance();
        $pdo = $conexion->getConnection();
        $sql = "INSERT INTO factura (id_cita, fecha, mano_obra, subtotal, iva, total) VALUES (:id_cita, :fecha, :mano_obra, :subtotal, :iva, :total)";
        $stmt = $pdo->prepare($sql);
        $stmt->bindParam(':id_cita', $this->id_cita, PDO::PARAM_INT);
        $stmt->bindParam(':fecha', $this->fecha, PDO::PARAM_STR);
        $stmt->bindParam(':mano_obra', $this->mano_obra, PDO::PARAM_STR);
        $stmt->bindParam(':subtotal', $this->subtotal, PDO::PARAM_STR);
        $stmt->bindParam(':iva', $this->iva, PDO::PARAM_STR);
        $stmt->bindParam(':total', $this->total, PDO::PARAM_STR);
        $resultado = $stmt->execute();

        if ($resultado) {
            $this->numero_factura = $pdo->lastInsertId();
        }
        return $resultado;
    }

    public function delete() {
        $conexion = Conexion::getInstance();
        $pdo = $conexion->getConnection();
        $sql = "DELETE FROM factura WHERE numero_factura = :numero_factura";
        $stmt = $pdo->prepare($sql);
        $stmt->bindParam(':numero_factura', $this->numero_factura, PDO::PARAM_INT);
        return $stmt->execute();
    }


    public static function getArray() {
        $conexion = Conexion::getInstance();
        $pdo = $conexion->getConnection();
        $sql = "SELECT * FROM factura";
        $stmt = $pdo->prepare($sql);
        $stmt->execute();
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public static function getFacturasPorCliente($dni) {
        $conexion = Conexion::getInstance();
        $pdo = $conexion->getConnection();
        $sql = "SELECT f.*, v.* FROM factura f JOIN cita c ON f.id_cita = c.id_cita JOIN vehiculo v ON c.vehiculo_matricula = v.matricula WHERE v.cliente_dni = :dni ORDER BY f.fecha DESC" ;
        $stmt = $pdo->prepare($sql);
        $stmt->bindParam(':dni', $dni, PDO::PARAM_STR);
        $stmt->execute();
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public static function generarDesdeCita($cita){
        $config = require __DIR__ . '/../../config.php';
        $tarifa_hora = $config['tarifa_hora'];
        $iva = $config['iva'];

        $horas_trabajadas = $cita->horas_trabajadas ?? 0;
        $piezas = $cita->listarPiezas();

        $mano_obra = $horas_trabajadas * $tarifa_hora;
        $importe_piezas = 0;

        foreach ($piezas as $pieza) {
            $importe_piezas += $pieza['precio_unitario'] * $pieza['cantidad'];
            
        }
        $subtotal = $mano_obra + $importe_piezas;
        $importe_iva = round($subtotal * $iva, 2);
        $total = round($subtotal + $importe_iva, 2);


        $nueva_Factura = new Factura($cita->id_cita, date('Y-m-d'), $mano_obra, $subtotal, $importe_iva, $total);
        return $nueva_Factura;

    }

    public static function existeFacturaParaCita($id_cita) {
        $conexion = Conexion::getInstance();
        $pdo = $conexion->getConnection();
        $sql = "SELECT numero_factura FROM factura WHERE id_cita = :id_cita";
        $stmt = $pdo->prepare($sql);
        $stmt->bindParam(':id_cita', $id_cita, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetch() !== false;
    }

    /**
     * Página de facturas con los datos del vehículo y del cliente,
     * filtradas por DNI del cliente o matrícula. La más reciente primero.
     */
    public static function getPagina($texto, $pagina, $tamano){
        $conexion = Conexion::getInstance();
        $pdo = $conexion->getConnection();
        $sql = "SELECT f.*, c.vehiculo_matricula, v.marca, v.modelo, cl.nombre, cl.apellidos
                FROM factura f
                JOIN cita c ON f.id_cita = c.id_cita
                JOIN vehiculo v ON c.vehiculo_matricula = v.matricula
                JOIN cliente cl ON v.cliente_dni = cl.dni
                WHERE v.cliente_dni LIKE :dni OR v.matricula LIKE :matricula
                ORDER BY f.numero_factura DESC
                LIMIT :limite OFFSET :desplazamiento";
        $busqueda = '%' . $texto . '%';
        $desplazamiento = ($pagina - 1) * $tamano;
        $stmt = $pdo->prepare($sql);
        $stmt->bindParam(':dni', $busqueda, PDO::PARAM_STR);
        $stmt->bindParam(':matricula', $busqueda, PDO::PARAM_STR);
        $stmt->bindParam(':limite', $tamano, PDO::PARAM_INT);
        $stmt->bindParam(':desplazamiento', $desplazamiento, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * Cuántas facturas cumplen el filtro (para el paginador).
     */
    public static function contarFacturas($texto){
        $conexion = Conexion::getInstance();
        $pdo = $conexion->getConnection();
        $sql = "SELECT COUNT(*) AS total
                FROM factura f
                JOIN cita c ON f.id_cita = c.id_cita
                JOIN vehiculo v ON c.vehiculo_matricula = v.matricula
                WHERE v.cliente_dni LIKE :dni OR v.matricula LIKE :matricula";
        $busqueda = '%' . $texto . '%';
        $stmt = $pdo->prepare($sql);
        $stmt->bindParam(':dni', $busqueda, PDO::PARAM_STR);
        $stmt->bindParam(':matricula', $busqueda, PDO::PARAM_STR);
        $stmt->execute();
        return (int) $stmt->fetch(PDO::FETCH_ASSOC)['total'];
    }

    // Devuelve cuántas facturas se han emitido este mes y la suma de sus totales
    public static function resumenMes(){
        $conexion = Conexion::getInstance();
        $pdo = $conexion->getConnection();
        $sql = "SELECT COUNT(*) AS cantidad, COALESCE(SUM(total), 0) AS total
                FROM factura
                WHERE YEAR(fecha) = YEAR(CURDATE()) AND MONTH(fecha) = MONTH(CURDATE())";
        $stmt = $pdo->prepare($sql);
        $stmt->execute();
        return $stmt->fetch(PDO::FETCH_ASSOC);
    }
}