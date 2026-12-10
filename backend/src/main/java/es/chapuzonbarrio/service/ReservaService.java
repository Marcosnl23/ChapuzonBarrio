package es.chapuzonbarrio.service;

import es.chapuzonbarrio.model.AsistenteReservaItem;
import es.chapuzonbarrio.model.AsistentesTurnoResponse;
import es.chapuzonbarrio.model.Bono;
import es.chapuzonbarrio.model.CancelacionReservaResponse;
import es.chapuzonbarrio.model.CrearReservaVecinoRequest;
import es.chapuzonbarrio.model.CrearVentaTaquillaRequest;
import es.chapuzonbarrio.model.EstadoReserva;
import es.chapuzonbarrio.model.ModalidadPago;
import es.chapuzonbarrio.model.OrigenReserva;
import es.chapuzonbarrio.model.QrPayload;
import es.chapuzonbarrio.model.Reserva;
import es.chapuzonbarrio.model.ReservaResponse;
import es.chapuzonbarrio.model.Rol;
import es.chapuzonbarrio.model.Turno;
import es.chapuzonbarrio.model.Usuario;
import es.chapuzonbarrio.model.ValidacionQrResponse;
import es.chapuzonbarrio.model.ValidarQrRequest;
import es.chapuzonbarrio.repository.BonoRepository;
import es.chapuzonbarrio.repository.ReservaRepository;
import es.chapuzonbarrio.repository.TurnoRepository;
import es.chapuzonbarrio.repository.UsuarioRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReservaService {

    private final ReservaRepository reservaRepository;
    private final UsuarioRepository usuarioRepository;
    private final TurnoRepository turnoRepository;
    private final BonoRepository bonoRepository;
    private final TurnoService turnoService;
    private final BonoService bonoService;
    private final QrTokenService qrTokenService;
    private final ReintentoOptimistaExecutor reintentoOptimistaExecutor;
    private final Clock clock;

    public ReservaService(
            ReservaRepository reservaRepository,
            UsuarioRepository usuarioRepository,
            TurnoRepository turnoRepository,
            BonoRepository bonoRepository,
            TurnoService turnoService,
            BonoService bonoService,
            QrTokenService qrTokenService,
            Clock clock) {
        this(
                reservaRepository,
                usuarioRepository,
                turnoRepository,
                bonoRepository,
                turnoService,
                bonoService,
                qrTokenService,
                ReintentoOptimistaExecutor.directo(),
                clock);
    }

    @Autowired
    public ReservaService(
            ReservaRepository reservaRepository,
            UsuarioRepository usuarioRepository,
            TurnoRepository turnoRepository,
            BonoRepository bonoRepository,
            TurnoService turnoService,
            BonoService bonoService,
            QrTokenService qrTokenService,
            ReintentoOptimistaExecutor reintentoOptimistaExecutor,
            Clock clock) {
        this.reservaRepository = reservaRepository;
        this.usuarioRepository = usuarioRepository;
        this.turnoRepository = turnoRepository;
        this.bonoRepository = bonoRepository;
        this.turnoService = turnoService;
        this.bonoService = bonoService;
        this.qrTokenService = qrTokenService;
        this.reintentoOptimistaExecutor = reintentoOptimistaExecutor;
        this.clock = clock;
    }

    public ReservaResponse reservarVecino(String emailVecino, CrearReservaVecinoRequest request) {
        return reintentoOptimistaExecutor.ejecutarConReintento(
                () -> reservarVecinoTransaccional(emailVecino, request));
    }

    private ReservaResponse reservarVecinoTransaccional(
            String emailVecino, CrearReservaVecinoRequest request) {
        Usuario vecino = buscarVecino(emailVecino);
        if (reservaRepository.existsByUsuarioIdAndTurnoIdAndEstado(
                vecino.getId(), request.turnoId(), EstadoReserva.ACTIVA)) {
            throw new ConflictoReservaException("Ya tienes una reserva activa para este turno");
        }

        Turno turno = buscarTurno(request.turnoId());
        validarTurnoVigente(turno);
        turnoService.ocuparPlazas(request.turnoId(), request.plazas());

        Bono bono = null;
        ModalidadPago modalidadPago = ModalidadPago.PAGADO_TAQUILLA;
        if (request.bonoId() != null) {
            bonoService.consumirUsos(request.bonoId(), vecino.getId(), request.plazas());
            bono = bonoRepository.findById(request.bonoId())
                    .orElseThrow(() -> new BonoNoEncontradoException(
                            "El bono " + request.bonoId() + " no existe"));
            modalidadPago = ModalidadPago.BONO;
        } else if (Boolean.TRUE.equals(request.usarBonoAutomatico())) {
            bono = bonoService.consumirUsosAutomaticoFefo(vecino.getId(), request.plazas());
            modalidadPago = ModalidadPago.BONO;
        }

        Reserva reserva = new Reserva(
                turno, vecino, bono, OrigenReserva.VECINO, modalidadPago, request.plazas());
        reservaRepository.save(reserva);
        reserva.asignarTokenQr(qrTokenService.generar(
                reserva.getId(), turno.getId(), turno.getFecha(), reserva.getPlazas()));
        return ReservaResponse.desde(reserva);
    }

    @Transactional(readOnly = true)
    public List<ReservaResponse> listarVecino(String emailVecino) {
        Usuario vecino = buscarVecino(emailVecino);
        return reservaRepository.findConDetalleByUsuarioId(vecino.getId())
                .stream()
                .map(ReservaResponse::desde)
                .toList();
    }

    @Transactional
    public CancelacionReservaResponse cancelarVecino(String emailVecino, Long reservaId) {
        Usuario vecino = buscarVecino(emailVecino);
        Reserva reserva = buscarReserva(reservaId);
        if (reserva.getUsuario() == null
                || !reserva.getUsuario().getId().equals(vecino.getId())) {
            throw new ReservaNoPerteneceAlUsuarioException(
                    "La reserva no pertenece al usuario autenticado");
        }
        if (reserva.getEstado() != EstadoReserva.ACTIVA) {
            throw new ConflictoReservaException("La reserva no está activa");
        }

        Turno turno = reserva.getTurno();
        LocalDateTime inicioTurno = LocalDateTime.of(turno.getFecha(), turno.getHoraInicio());
        LocalDateTime ahora = LocalDateTime.now(clock);

        boolean reembolsado = false;
        if (!ahora.isAfter(inicioTurno.minusHours(2))) {
            turnoService.liberarPlazas(turno.getId(), reserva.getPlazas());
            if (reserva.getModalidadPago() == ModalidadPago.BONO && reserva.getBono() != null) {
                bonoService.devolverUsos(reserva.getBono().getId(), reserva.getPlazas());
            }
            reembolsado = true;
        }

        reserva.marcarCancelada(Instant.now(clock));
        reservaRepository.saveAndFlush(reserva);
        return new CancelacionReservaResponse(
                reserva.getId(), reserva.getEstado(), reembolsado);
    }

    public ReservaResponse venderTaquilla(CrearVentaTaquillaRequest request) {
        return reintentoOptimistaExecutor.ejecutarConReintento(
                () -> venderTaquillaTransaccional(request));
    }

    private ReservaResponse venderTaquillaTransaccional(CrearVentaTaquillaRequest request) {
        Turno turno = buscarTurno(request.turnoId());
        validarTurnoVigente(turno);
        turnoService.ocuparPlazas(request.turnoId(), request.plazas());

        Reserva reserva = new Reserva(
                turno,
                null,
                null,
                OrigenReserva.TAQUILLA,
                ModalidadPago.PAGADO_TAQUILLA,
                request.plazas());
        reservaRepository.save(reserva);
        reserva.asignarTokenQr(qrTokenService.generar(
                reserva.getId(), turno.getId(), turno.getFecha(), reserva.getPlazas()));
        return ReservaResponse.desde(reserva);
    }

    @Transactional(readOnly = true)
    public AsistentesTurnoResponse listarAsistentesTurno(Long turnoId) {
        Turno turno = buscarTurno(turnoId);
        List<AsistenteReservaItem> items = new ArrayList<>();
        int plazasYaValidadas = 0;
        int plazasPendientesLlegar = 0;
        int plazasVentaTaquilla = 0;

        for (Reserva reserva : reservaRepository.findAsistentesPorTurnoId(turnoId)) {
            if (reserva.getEstado() == EstadoReserva.VALIDADA) {
                plazasYaValidadas += reserva.getPlazas();
            }
            if (reserva.getEstado() == EstadoReserva.ACTIVA) {
                plazasPendientesLlegar += reserva.getPlazas();
            }
            if (reserva.getOrigen() == OrigenReserva.TAQUILLA
                    && reserva.getEstado() != EstadoReserva.CANCELADA) {
                plazasVentaTaquilla += reserva.getPlazas();
            }
            Usuario usuario = reserva.getUsuario();
            items.add(new AsistenteReservaItem(
                    reserva.getId(),
                    reserva.getOrigen(),
                    reserva.getModalidadPago(),
                    reserva.getPlazas(),
                    reserva.getEstado(),
                    usuario == null ? null : usuario.getEmail(),
                    usuario == null ? null : usuario.getNombre(),
                    reserva.getCreadoEn(),
                    reserva.getValidadaEn()));
        }

        return new AsistentesTurnoResponse(
                turno.getId(),
                turno.getAforoMaximo(),
                turno.getPlazasOcupadas(),
                turno.getPlazasLibres(),
                plazasYaValidadas,
                plazasPendientesLlegar,
                plazasVentaTaquilla,
                items);
    }

    @Transactional
    public ValidacionQrResponse validarAcceso(ValidarQrRequest request) {
        QrPayload payload = qrTokenService.validar(request.tokenQr());
        Reserva reserva = buscarReserva(payload.reservaId());

        if (!request.tokenQr().equals(reserva.getTokenQr())
                || reserva.getTurno().getId() != payload.turnoId()
                || reserva.getPlazas() != payload.plazas()) {
            throw new QrInvalidoException("El token QR no corresponde a la reserva");
        }
        if (reserva.getEstado() != EstadoReserva.ACTIVA) {
            throw new ConflictoReservaException("La reserva ya fue validada o cancelada");
        }

        reserva.marcarValidada(Instant.now(clock));
        reservaRepository.saveAndFlush(reserva);
        return ValidacionQrResponse.desde(reserva);
    }

    @Transactional
    public ValidacionQrResponse validarContingencia(Long reservaId) {
        Reserva reserva = buscarReserva(reservaId);
        if (reserva.getEstado() != EstadoReserva.ACTIVA) {
            throw new ConflictoReservaException("La reserva ya fue validada o cancelada");
        }
        reserva.marcarValidada(Instant.now(clock));
        reservaRepository.saveAndFlush(reserva);
        return ValidacionQrResponse.desde(reserva);
    }

    private void validarTurnoVigente(Turno turno) {
        LocalDateTime finTurno = LocalDateTime.of(turno.getFecha(), turno.getHoraFin());
        if (!finTurno.isAfter(LocalDateTime.now(clock))) {
            throw new ConflictoAforoTurnoException("El turno ya ha finalizado");
        }
    }

    private Usuario buscarVecino(String email) {
        Usuario usuario = usuarioRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ReservaNoEncontradaException(
                        "El usuario " + email + " no existe"));
        if (usuario.getRol() != Rol.VECINO) {
            throw new ReservaNoPerteneceAlUsuarioException("El usuario no es un vecino");
        }
        return usuario;
    }

    private Reserva buscarReserva(Long reservaId) {
        return reservaRepository.findById(reservaId)
                .orElseThrow(() -> new ReservaNoEncontradaException(
                        "La reserva " + reservaId + " no existe"));
    }

    private Turno buscarTurno(Long turnoId) {
        return turnoRepository.findById(turnoId)
                .orElseThrow(() -> new TurnoNoEncontradoException(
                        "El turno " + turnoId + " no existe"));
    }
}
