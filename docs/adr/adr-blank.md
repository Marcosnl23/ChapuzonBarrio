<!--
  QUÉ ES UN ADR

  ADR son las siglas de "Architecture Decision Record" (registro de
  decisión de arquitectura). Es un documento corto que explica UNA
  decisión técnica: qué se decidió, por qué, y qué alternativas se
  descartaron y por qué.

  No es documentación general del proyecto (para eso está el README) ni
  es la spec de una funcionalidad (para eso está spec-blank.md). Un ADR
  responde a una pregunta muy concreta: "¿por qué está esto hecho así y
  no de otra forma?".

  CUÁNDO ESCRIBIR UNO

  Escribe un ADR cuando tomes una decisión que:
  - Sea difícil o costosa de revertir más adelante.
  - Tenga alternativas razonables que alguien podría preguntar por qué
    descartaste.
  - Vaya a generar la misma pregunta más de una vez si no queda escrita
    ("¿por qué no usamos aquí un ORM?", "¿por qué esto es síncrono y no
    con colas?").

  NO escribas un ADR para decisiones triviales o reversibles sin coste
  (el nombre de una variable, el orden de dos parámetros). Un proyecto
  con 40 ADR de decisiones sin importancia es tan inútil como uno sin
  ninguno: el ruido esconde lo que sí importa.

  UNA VEZ ACEPTADO UN ADR, NO SE EDITA SU DECISIÓN

  Si la decisión cambia más adelante, no reescribas este archivo: crea
  un ADR nuevo que referencie al anterior y márcalo como "Reemplazado
  por ADR-00X" en el campo Estado del antiguo. El historial de por qué
  se decidió algo, y por qué se cambió después, es tan valioso como la
  decisión en sí.

  Numera los archivos de forma correlativa: 0001-titulo-corto.md,
  0002-titulo-corto.md...
-->

# ADR-XXXX: [título corto de la decisión, en forma de frase]

<!-- El título debe describir la decisión, no el problema.
     Mal:  "Problema de rendimiento en las consultas"
     Bien: "Usar caché en memoria para el catálogo de productos" -->

| Campo | Valor |
|---|---|
| Estado | Propuesta / Aceptada / Rechazada / Reemplazada por ADR-XXXX |
| Fecha | |
| Decisores | <!-- quién participó en tomar esta decisión --> |

## Contexto

<!-- Cuál es el problema o la fuerza que obliga a decidir algo. Describe
     la situación de forma neutral, sin adelantar todavía la decisión
     tomada. Alguien que lea solo esta sección debería poder proponer
     su propia solución antes de ver la que elegiste tú. -->

## Decisión

<!-- Qué se ha decidido, en una o dos frases directas. Sin rodeos:
     "Se usará X para Y" en vez de "Después de mucho pensarlo, creemos
     que quizá lo mejor sea considerar X". -->

## Alternativas consideradas

<!-- Como mínimo una alternativa real, con por qué se descartó. Esta
     sección es la que más valor tiene para quien lea el ADR después:
     demuestra que la decisión no fue la primera idea que se te ocurrió,
     sino una elegida frente a otras. -->

### Alternativa 1: [nombre]

- **Ventajas:**
- **Inconvenientes:**
- **Por qué se descartó:**

### Alternativa 2: [nombre]

- **Ventajas:**
- **Inconvenientes:**
- **Por qué se descartó:**

## Consecuencias

<!-- Qué implica esta decisión, incluyendo lo negativo. Un ADR honesto
     también dice qué se sacrifica. Si la respuesta a "¿qué
     consecuencias tiene?" es "ninguna mala", probablemente no has
     mirado bastante. -->

**Positivas:**

- 

**Negativas o riesgos asumidos:**

- 

## Cómo defender esta decisión en una entrevista

<!-- Este campo es específico de este repositorio: no es estándar en
     un ADR de empresa, pero es la razón por la que este documento vale
     tanto para tu portafolio. Si te preguntan "¿por qué elegiste esto y
     no lo otro?", esta es la respuesta que ya tienes preparada, con
     alternativas y trade-offs reales en vez de improvisada en el
     momento. -->
