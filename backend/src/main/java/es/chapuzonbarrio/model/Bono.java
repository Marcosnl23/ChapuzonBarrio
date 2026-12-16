package es.chapuzonbarrio.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Enumerated;
import jakarta.persistence.EnumType;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "bonos")
public class Bono {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "usuario_id", nullable = false)
    private Usuario usuario;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private TipoBono tipo;

    @Column(name = "usos_totales", nullable = false)
    private int usosTotales;

    @Column(name = "usos_restantes", nullable = false)
    private int usosRestantes;

    @Column(name = "fecha_compra", nullable = false)
    private LocalDate fechaCompra;

    @Column(name = "fecha_caducidad", nullable = false)
    private LocalDate fechaCaducidad;

    @Column(name = "precio_centimos", nullable = false)
    private int precioCentimos;

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "creado_en", nullable = false, updatable = false)
    private Instant creadoEn;

    protected Bono() {
    }

    public Bono(Usuario usuario, TipoBono tipo, LocalDate fechaCompra, LocalDate fechaCaducidad, int precioCentimos) {
        this.usuario = usuario;
        this.tipo = tipo;
        this.usosTotales = tipo.getUsosTotales();
        this.usosRestantes = this.usosTotales;
        this.fechaCompra = fechaCompra;
        this.fechaCaducidad = fechaCaducidad;
        this.precioCentimos = precioCentimos;
        this.creadoEn = Instant.now();
    }

    public void consumir(int cantidad) {
        this.usosRestantes -= cantidad;
    }

    public void devolver(int cantidad) {
        this.usosRestantes += cantidad;
    }

    public Long getId() { return id; }
    public Usuario getUsuario() { return usuario; }
    public TipoBono getTipo() { return tipo; }
    public int getUsosTotales() { return usosTotales; }
    public int getUsosRestantes() { return usosRestantes; }
    public LocalDate getFechaCompra() { return fechaCompra; }
    public LocalDate getFechaCaducidad() { return fechaCaducidad; }
    public int getPrecioCentimos() { return precioCentimos; }
    public long getVersion() { return version; }
    public Instant getCreadoEn() { return creadoEn; }
}
