package es.chapuzonbarrio.controller;

import es.chapuzonbarrio.model.ActualizarAforoRequest;
import es.chapuzonbarrio.model.ActualizarEstadoRequest;
import es.chapuzonbarrio.model.CrearTurnoRequest;
import es.chapuzonbarrio.model.CrearTurnosLoteRequest;
import es.chapuzonbarrio.model.TurnoResponse;
import es.chapuzonbarrio.model.TurnosLoteResponse;
import es.chapuzonbarrio.service.TurnoService;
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
public class TurnoController {

    private final TurnoService turnoService;

    public TurnoController(TurnoService turnoService) {
        this.turnoService = turnoService;
    }

    @GetMapping("/api/turnos")
    public List<TurnoResponse> listar(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fecha) {
        return turnoService.listarPorFecha(fecha);
    }

    @GetMapping("/api/turnos/{id}")
    public TurnoResponse obtener(@PathVariable Long id) {
        return turnoService.obtenerPorId(id);
    }

    @PostMapping("/api/taquillero/turnos")
    public ResponseEntity<TurnoResponse> crear(@Valid @RequestBody CrearTurnoRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(turnoService.crear(request));
    }

    @PostMapping("/api/taquillero/turnos/lote")
    public TurnosLoteResponse crearLote(@Valid @RequestBody CrearTurnosLoteRequest request) {
        return turnoService.crearLote(request);
    }

    @PatchMapping("/api/taquillero/turnos/{id}/aforo")
    public TurnoResponse actualizarAforo(
            @PathVariable Long id,
            @Valid @RequestBody ActualizarAforoRequest request) {
        return turnoService.actualizarAforo(id, request.aforoMaximo());
    }

    @PatchMapping("/api/taquillero/turnos/{id}/estado")
    public TurnoResponse cambiarEstado(
            @PathVariable Long id,
            @Valid @RequestBody ActualizarEstadoRequest request) {
        return turnoService.cambiarEstado(id, request.estado());
    }
}
