package es.chapuzonbarrio.controller;

import es.chapuzonbarrio.model.PreciosResponse;
import es.chapuzonbarrio.security.PreciosProperties;
import es.chapuzonbarrio.service.PrecioService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class PrecioController {

    private final PrecioService precioService;

    public PrecioController(PrecioService precioService) {
        this.precioService = precioService;
    }

    @GetMapping("/api/precios")
    public PreciosResponse listar() {
        PreciosProperties p = precioService.getPrecios();
        return new PreciosResponse(
                p.getEntradaEntreSemanaCentimos(),
                p.getEntradaFinSemanaCentimos(),
                p.getBonoDiezCentimos(),
                p.getBonoVeinteCentimos());
    }
}
