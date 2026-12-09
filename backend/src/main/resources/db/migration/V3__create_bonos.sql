create table bonos (
    id bigint generated always as identity primary key,
    usuario_id bigint not null references usuarios(id),
    tipo varchar(16) not null,
    usos_totales integer not null,
    usos_restantes integer not null,
    fecha_compra date not null,
    fecha_caducidad date not null,
    version bigint not null default 0,
    creado_en timestamptz not null default now(),
    constraint bonos_tipo_check check (tipo in ('DIEZ_BANOS', 'VEINTE_BANOS')),
    constraint bonos_usos_totales_check check (usos_totales in (10, 20)),
    constraint bonos_usos_restantes_check check (usos_restantes >= 0 and usos_restantes <= usos_totales),
    constraint bonos_fechas_check check (fecha_caducidad >= fecha_compra)
);

create index bonos_usuario_caducidad_idx on bonos (usuario_id, fecha_caducidad, id);

alter table bonos enable row level security;
