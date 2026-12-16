package es.chapuzonbarrio.service;

import es.chapuzonbarrio.model.AsistenteReservaItem;
import es.chapuzonbarrio.model.AsistentesCsvExport;
import es.chapuzonbarrio.model.AsistentesJornadaResponse;
import es.chapuzonbarrio.model.Bono;
import es.chapuzonbarrio.model.CancelacionReservaResponse;
import es.chapuzonbarrio.model.CrearReservaVecinoRequest;
import es.chapuzonbarrio.model.CrearVentaTaquillaRequest;
import es.chapuzonbarrio.model.EstadoReserva;
import es.chapuzonbarrio.model.Jornada;
import es.chapuzonbarrio.model.ModalidadPago;
import es.chapuzonbarrio.model.OrigenReserva;
import es.chapuzonbarrio.model.QrPayload;
import es.chapuzonbarrio.model.Reserva;
import es.chapuzonbarrio.model.ReservaResponse;
import es.chapuzonbarrio.model.Rol;
import es.chapuzonbarrio.model.Usuario;
import es.chapuzonbarrio.model.ValidacionQrResponse;
import es.chapuzonbarrio.model.ValidarQrRequest;
import es.chapuzonbarrio.repository.BonoRepository;
import es.chapuzonbarrio.repository.JornadaRepository;
import es.chapuzonbarrio.repository.ReservaRepository;
import es.chapuzonbarrio.repository.UsuarioRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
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
    private final JornadaRepository jornadaRepository;
    private final BonoRepository bonoRepository;
    private final JornadaService jornadaService;
    private final BonoService bonoService;
    private final QrTokenService qrTokenService;
    private final ReintentoOptimistaExecutor reintentoOptimistaExecutor;
    private final PrecioService precioService;
    private final Clock clock;

    public ReservaService(
            ReservaRepository reservaRepository,
            UsuarioRepository usuarioRepository,
            JornadaRepository jornadaRepository,
            BonoRepository bonoRepository,
            JornadaService jornadaService,
            BonoService bonoService,
            QrTokenService qrTokenService,
            Clock clock) {
        this(
                reservaRepository,
                usuarioRepository,
                jornadaRepository,
                bonoRepository,
                jornadaService,
                bonoService,
                qrTokenService,
                ReintentoOptimistaExecutor.directo(),
                new PrecioService(new es.chapuzonbarrio.security.PreciosProperties()),
                clock);
    }

    @Autowired
    public ReservaService(
            ReservaRepository reservaRepository,
            UsuarioRepository usuarioRepository,
            JornadaRepository jornadaRepository,
            BonoRepository bonoRepository,
            JornadaService jornadaService,
            BonoService bonoService,
            QrTokenService qrTokenService,
            ReintentoOptimistaExecutor reintentoOptimistaExecutor,
            PrecioService precioService,
            Clock clock) {
        this.reservaRepository = reservaRepository;
        this.usuarioRepository = usuarioRepository;
        this.jornadaRepository = jornadaRepository;
        this.bonoRepository = bonoRepository;
        this.jornadaService = jornadaService;
        this.bonoService = bonoService;
        this.qrTokenService = qrTokenService;
        this.reintentoOptimistaExecutor = reintentoOptimistaExecutor;
        this.precioService = precioService;
        this.clock = clock;
    }

    public ReservaResponse reservarVecino(String emailVecino, CrearReservaVecinoRequest request) {
        return reintentoOptimistaExecutor.ejecutarConReintento(
                () -> reservarVecinoTransaccional(emailVecino, request));
    }

    private ReservaResponse reservarVecinoTransaccional(
            String emailVecino, CrearReservaVecinoRequest request) {
        Usuario vecino = buscarVecino(emailVecino);
        if (reservaRepository.existsByUsuarioIdAndJornadaIdAndEstado(
                vecino.getId(), request.jornadaId(), EstadoReserva.ACTIVA)) {
            throw new ConflictoReservaException(
                    "Ya tienes una reserva activa para esta jornada");
        }

        Jornada jornada = buscarJornada(request.jornadaId());
        validarJornadaVigente(jornada);
        jornadaService.ocuparPlazas(request.jornadaId(), request.plazas());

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

        int importeCentimos = modalidadPago == ModalidadPago.BONO
                ? 0
                : precioService.precioEntradaCentimos(jornada.getFecha()) * request.plazas();
        Reserva reserva = new Reserva(
                jornada, vecino, bono, OrigenReserva.VECINO, modalidadPago, request.plazas(), importeCentimos);
        reservaRepository.save(reserva);
        reserva.asignarTokenQr(qrTokenService.generar(
                reserva.getId(), jornada.getId(), jornada.getFecha(), reserva.getPlazas()));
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

        Jornada jornada = reserva.getJornada();
        LocalDateTime inicioJornada = LocalDateTime.of(
                jornada.getFecha(), jornada.getHoraInicio());
        LocalDateTime ahora = LocalDateTime.now(clock);

        boolean reembolsado = false;
        if (!ahora.isAfter(inicioJornada.minusHours(2))) {
            jornadaService.liberarPlazas(jornada.getId(), reserva.getPlazas());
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
        Jornada jornada = buscarJornada(request.jornadaId());
        validarJornadaVigente(jornada);
        jornadaService.ocuparPlazas(request.jornadaId(), request.plazas());

        int importeCentimos = precioService.precioEntradaCentimos(jornada.getFecha()) * request.plazas();
        Reserva reserva = new Reserva(
                jornada,
                null,
                null,
                OrigenReserva.TAQUILLA,
                ModalidadPago.PAGADO_TAQUILLA,
                request.plazas(),
                importeCentimos);
        reservaRepository.save(reserva);
        reserva.asignarTokenQr(qrTokenService.generar(
                reserva.getId(), jornada.getId(), jornada.getFecha(), reserva.getPlazas()));
        return ReservaResponse.desde(reserva);
    }

    @Transactional(readOnly = true)
    public AsistentesJornadaResponse listarAsistentesJornada(Long jornadaId) {
        Jornada jornada = buscarJornada(jornadaId);
        List<AsistenteReservaItem> items = new ArrayList<>();
        int plazasYaValidadas = 0;
        int plazasPendientesLlegar = 0;
        int plazasVentaTaquilla = 0;

        for (Reserva reserva : reservaRepository.findAsistentesPorJornadaId(jornadaId)) {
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

        return new AsistentesJornadaResponse(
                jornada.getId(),
                jornada.getAforoMaximo(),
                jornada.getPlazasOcupadas(),
                jornada.getPlazasLibres(),
                plazasYaValidadas,
                plazasPendientesLlegar,
                plazasVentaTaquilla,
                items);
    }

    @Transactional(readOnly = true)
    public AsistentesCsvExport exportarAsistentesJornadaCsv(Long jornadaId) {
        Jornada jornada = jornadaRepository.findById(jornadaId)
                .orElseThrow(() -> new JornadaNoEncontradaException(
                        "La jornada " + jornadaId + " no existe"));
        AsistentesJornadaResponse asistentes = listarAsistentesJornada(jornadaId);
        if (asistentes.reservas().isEmpty()) {
            throw new ConflictoReservaException(
                    "La jornada no tiene asistentes para exportar");
        }
        StringBuilder sb = new StringBuilder();
        sb.append("reserva_id,titular,email,plazas,estado,origen,modalidad_pago\r\n");
        for (AsistenteReservaItem item : asistentes.reservas()) {
            String titular = item.nombreVecino() != null && !item.nombreVecino().isBlank()
                    ? item.nombreVecino()
                    : "Venta en taquilla";
            sb.append(item.reservaId()).append(',')
                    .append(escaparCsv(titular)).append(',')
                    .append(escaparCsv(item.emailVecino())).append(',')
                    .append(item.plazas()).append(',')
                    .append(item.estado().name()).append(',')
                    .append(item.origen().name()).append(',')
                    .append(item.modalidadPago().name()).append("\r\n");
        }
        return new AsistentesCsvExport(jornada.getFecha(), sb.toString());
    }

    private String escaparCsv(String valor) {
        if (valor == null || valor.isEmpty()) {
            return "";
        }
        String saneado = valor;
        char primero = saneado.charAt(0);
        if (primero == '=' || primero == '+' || primero == '-' || primero == '@') {
            saneado = "'" + saneado;
        }
        boolean necesitaComillas = saneado.indexOf(',') >= 0
                || saneado.indexOf('"') >= 0
                || saneado.indexOf('\n') >= 0
                || saneado.indexOf('\r') >= 0;
        if (!necesitaComillas) {
            return saneado;
        }
        return "\"" + saneado.replace("\"", "\"\"") + "\"";
    }

    @Transactional
    public ValidacionQrResponse validarAcceso(ValidarQrRequest request) {
        QrPayload payload = qrTokenService.validar(request.tokenQr());
        Reserva reserva = buscarReserva(payload.reservaId());

        if (!request.tokenQr().equals(reserva.getTokenQr())
                || reserva.getJornada().getId() != payload.jornadaId()
                || reserva.getPlazas() != payload.plazas()) {
            throw new QrInvalidoException("El token QR no corresponde a la reserva");
        }
        if (reserva.getEstado() != EstadoReserva.ACTIVA) {
            throw new ConflictoReservaException("La reserva ya fue validada o cancelada");
        }
        validarJornadaDeHoy(reserva.getJornada());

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
        validarJornadaDeHoy(reserva.getJornada());
        reserva.marcarValidada(Instant.now(clock));
        reservaRepository.saveAndFlush(reserva);
        return ValidacionQrResponse.desde(reserva);
    }

    private void validarJornadaDeHoy(Jornada jornada) {
        LocalDate hoy = LocalDate.now(clock);
        if (jornada.getFecha().isBefore(hoy)) {
            throw new ConflictoReservaException(
                    "No se puede validar el acceso de una jornada pasada");
        }
        if (jornada.getFecha().isAfter(hoy)) {
            throw new ConflictoReservaException(
                    "No se puede validar el acceso de una jornada futura");
        }
    }

    private void validarJornadaVigente(Jornada jornada) {
        LocalDateTime finJornada = LocalDateTime.of(jornada.getFecha(), jornada.getHoraFin());
        if (!finJornada.isAfter(LocalDateTime.now(clock))) {
            throw new ConflictoAforoJornadaException("La jornada ya ha finalizado");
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

    private Jornada buscarJornada(Long jornadaId) {
        return jornadaRepository.findById(jornadaId)
                .orElseThrow(() -> new JornadaNoEncontradaException(
                        "La jornada " + jornadaId + " no existe"));
    }
}


