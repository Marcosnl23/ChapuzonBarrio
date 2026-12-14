package es.chapuzonbarrio.controller;

import es.chapuzonbarrio.model.AsistentesCsvExport;
import es.chapuzonbarrio.model.AsistentesJornadaResponse;
import es.chapuzonbarrio.model.CancelacionReservaResponse;
import es.chapuzonbarrio.model.CrearReservaVecinoRequest;
import es.chapuzonbarrio.model.CrearVentaTaquillaRequest;
import es.chapuzonbarrio.model.ReservaResponse;
import es.chapuzonbarrio.model.ValidacionQrResponse;
import es.chapuzonbarrio.model.ValidarQrRequest;
import es.chapuzonbarrio.service.ReservaService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ReservaController {

    private final ReservaService reservaService;

    public ReservaController(ReservaService reservaService) {
        this.reservaService = reservaService;
    }

    @PostMapping("/api/vecino/reservas")
    public ResponseEntity<ReservaResponse> reservar(
            @Valid @RequestBody CrearReservaVecinoRequest request,
            Authentication authentication) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(reservaService.reservarVecino(authentication.getName(), request));
    }

    @GetMapping("/api/vecino/reservas")
    public List<ReservaResponse> listar(Authentication authentication) {
        return reservaService.listarVecino(authentication.getName());
    }

    @PostMapping("/api/vecino/reservas/{id}/cancelar")
    public CancelacionReservaResponse cancelar(
            @PathVariable Long id,
            Authentication authentication) {
        return reservaService.cancelarVecino(authentication.getName(), id);
    }

    @PostMapping("/api/taquillero/ventas")
    public ResponseEntity<ReservaResponse> vender(
            @Valid @RequestBody CrearVentaTaquillaRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(reservaService.venderTaquilla(request));
    }

    @PostMapping("/api/taquillero/accesos/validar")
    public ValidacionQrResponse validar(@Valid @RequestBody ValidarQrRequest request) {
        return reservaService.validarAcceso(request);
    }

    @GetMapping("/api/taquillero/jornadas/{id}/asistentes")
    public AsistentesJornadaResponse asistentes(@PathVariable Long id) {
        return reservaService.listarAsistentesJornada(id);
    }

    @GetMapping(value = "/api/taquillero/jornadas/{id}/asistentes.csv", produces = "text/csv; charset=UTF-8")
    public ResponseEntity<String> asistentesCsv(@PathVariable Long id) {
        AsistentesCsvExport export = reservaService.exportarAsistentesJornadaCsv(id);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType("text/csv; charset=UTF-8"));
        headers.setContentDisposition(ContentDisposition.attachment()
                .filename("asistentes-jornada-" + export.fecha() + ".csv")
                .build());
        return ResponseEntity.ok().headers(headers).body(export.contenido());
    }

    @PostMapping("/api/taquillero/reservas/{id}/validar-contingencia")
    public ValidacionQrResponse validarContingencia(@PathVariable Long id) {
        return reservaService.validarContingencia(id);
    }
}
