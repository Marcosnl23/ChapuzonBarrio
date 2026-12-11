package es.chapuzonbarrio.controller;

import es.chapuzonbarrio.model.ActualizarAforoRequest;
import es.chapuzonbarrio.model.ActualizarEstadoRequest;
import es.chapuzonbarrio.model.CrearJornadaRequest;
import es.chapuzonbarrio.model.CrearJornadasLoteRequest;
import es.chapuzonbarrio.model.JornadaResponse;
import es.chapuzonbarrio.model.JornadasLoteResponse;
import es.chapuzonbarrio.service.JornadaService;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class JornadaController {

    private final JornadaService jornadaService;

    public JornadaController(JornadaService jornadaService) {
        this.jornadaService = jornadaService;
    }

    @GetMapping("/api/jornadas")
    public List<JornadaResponse> listar(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fecha,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fechaDesde,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fechaHasta) {
        if (fecha != null && fechaDesde == null && fechaHasta == null) {
            return jornadaService.listarPorFecha(fecha);
        }
        if (fecha == null && fechaDesde != null && fechaHasta != null) {
            return jornadaService.listarPorRango(fechaDesde, fechaHasta);
        }
        throw new IllegalArgumentException(
                "Indique fecha o el rango fechaDesde y fechaHasta");
    }

    @GetMapping("/api/jornadas/{id}")
    public JornadaResponse obtener(@PathVariable Long id) {
        return jornadaService.obtenerPorId(id);
    }

    @PostMapping("/api/taquillero/jornadas")
    public ResponseEntity<JornadaResponse> crear(@Valid @RequestBody CrearJornadaRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(jornadaService.crear(request));
    }

    @PostMapping("/api/taquillero/jornadas/lote")
    public JornadasLoteResponse crearLote(@Valid @RequestBody CrearJornadasLoteRequest request) {
        return jornadaService.crearLote(request);
    }

    @PatchMapping("/api/taquillero/jornadas/{id}/aforo")
    public JornadaResponse actualizarAforo(
            @PathVariable Long id,
            @Valid @RequestBody ActualizarAforoRequest request) {
        return jornadaService.actualizarAforo(id, request.aforoMaximo());
    }

    @PatchMapping("/api/taquillero/jornadas/{id}/estado")
    public JornadaResponse cambiarEstado(
            @PathVariable Long id,
            @Valid @RequestBody ActualizarEstadoRequest request) {
        return jornadaService.cambiarEstado(id, request.estado());
    }
}
