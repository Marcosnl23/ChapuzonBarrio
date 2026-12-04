create table usuarios (
    id bigint generated always as identity primary key,
    nombre varchar(120) not null check (length(btrim(nombre)) > 0),
    email varchar(255) not null unique,
    password_hash varchar(255) not null check (password_hash like '$2%'),
    rol varchar(32) not null check (rol in ('VECINO', 'TAQUILLERO')),
    creado_en timestamptz not null default now()
);

create unique index usuarios_email_lower_uidx on usuarios (lower(email));
