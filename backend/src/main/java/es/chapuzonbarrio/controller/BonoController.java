package es.chapuzonbarrio.controller;

import es.chapuzonbarrio.model.BonoResponse;
import es.chapuzonbarrio.model.ComprarBonoRequest;
import es.chapuzonbarrio.model.EmitirBonoTaquillaRequest;
import es.chapuzonbarrio.service.BonoService;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
public class BonoController {

    private final BonoService bonoService;

    public BonoController(BonoService bonoService) {
        this.bonoService = bonoService;
    }

    @PostMapping("/api/vecino/bonos")
    public ResponseEntity<BonoResponse> comprar(
            @Valid @RequestBody ComprarBonoRequest request,
            Authentication authentication) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(bonoService.comprar(authentication.getName(), request.tipo()));
    }

    @GetMapping("/api/vecino/bonos")
    public List<BonoResponse> listarPropios(Authentication authentication) {
        return bonoService.listarPropios(authentication.getName());
    }

    @PostMapping("/api/taquillero/bonos")
    public ResponseEntity<BonoResponse> emitir(
            @Valid @RequestBody EmitirBonoTaquillaRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(bonoService.emitirEnTaquilla(request.emailVecino(), request.tipo()));
    }

    @GetMapping("/api/taquillero/bonos")
    public List<BonoResponse> listarVecino(
            @RequestParam @NotBlank @Email String emailVecino) {
        return bonoService.listarVecino(emailVecino);
    }
}
