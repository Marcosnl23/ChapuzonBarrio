create table reservas (
    id bigint generated always as identity primary key,
    turno_id bigint not null references turnos(id),
    usuario_id bigint references usuarios(id),
    bono_id bigint references bonos(id),
    origen varchar(16) not null,
    modalidad_pago varchar(24) not null,
    plazas integer not null,
    estado varchar(16) not null default 'ACTIVA',
    token_qr varchar(255) unique,
    validada_en timestamptz,
    cancelada_en timestamptz,
    version bigint not null default 0,
    creado_en timestamptz not null default now(),
    constraint reservas_origen_check check (origen in ('VECINO', 'TAQUILLA')),
    constraint reservas_modalidad_pago_check check (modalidad_pago in ('BONO', 'PAGADO_TAQUILLA')),
    constraint reservas_plazas_check check (plazas between 1 and 4),
    constraint reservas_estado_check check (estado in ('ACTIVA', 'VALIDADA', 'CANCELADA')),
    constraint reservas_origen_usuario_check check (
        (origen = 'VECINO' and usuario_id is not null)
        or (origen = 'TAQUILLA' and modalidad_pago = 'PAGADO_TAQUILLA')
    ),
    constraint reservas_pago_bono_check check (
        (modalidad_pago = 'BONO' and bono_id is not null)
        or (modalidad_pago = 'PAGADO_TAQUILLA' and bono_id is null)
    )
);

create unique index reservas_vecino_turno_activa_uidx
    on reservas (usuario_id, turno_id)
    where usuario_id is not null and estado = 'ACTIVA';

create index reservas_turno_id_idx on reservas (turno_id);

create index reservas_bono_id_idx on reservas (bono_id) where bono_id is not null;

create index reservas_usuario_creado_idx
    on reservas (usuario_id, creado_en desc, id desc)
    where usuario_id is not null;

alter table reservas enable row level security;
